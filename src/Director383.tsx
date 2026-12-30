import {Skyfire} from "./Skyfire384";
import React,{useEffect,useRef,useState} from "react";
import {roster} from "./hex";
import {mapDef} from "./mapFeatures";
import {allCenters as cells} from "./battleMapMath";
import {TerrainArt,ObjectArt,atlasHero,facing} from "./pixelArt325";
import {tileVariant} from "./environment329";
import {spriteFrame,themeColor} from "./animation328";
import "./director383.css";

const tiles=mapDef("arena5").tiles;
const at=(q:number,r:number)=>tiles.findIndex(t=>t.q===q&&t.r===r);
const ids=roster.map((_,i)=>i).filter(i=>i!==8);
const ground=<g pointerEvents="none">{tiles.map((t,k)=><g key={k} transform={`translate(${cells[k].x} ${cells[k].y})`}>
 <TerrainArt terrain={t.terrain} theme="frontier" variant={tileVariant(t.q,t.r)}/>
 <path d="M0 -32L32 -18V18L0 32L-32 18V-18Z" fill={t.zone?"#ffc24845":"none"} stroke={t.zone?"#ffdb89":"#16261e44"}/>
 {t.q===0&&t.r===0&&<ObjectArt kind="altarCore"/>}</g>)}</g>;
type Cast=Record<number,number>;
type Act=[number,number,string,number,number?]; // start, hero, action, destination, defeated hero
const shots:{name:string,start:Cast,acts:Act[]}[]=[
 {name:"残血反杀",start:{0:at(-1,0),5:at(1,0)},acts:[[400,5,"移动",at(0,0)],[1100,5,"攻击",at(-1,0)],[2200,0,"攻击",at(0,0),5]]},
 {name:"祭坛争夺",start:{0:at(-3,0),2:at(-3,1),5:at(3,0),11:at(3,-1)},acts:[[250,0,"移动",at(-1,0)],[350,5,"移动",at(1,0)],[1200,11,"施法",at(-1,0)],[1650,2,"攻击",at(1,0)],[2250,0,"移动",at(0,0)],[3100,0,"攻击",at(1,0)]]},
 {name:"团战爆发",start:{0:at(-1,0),2:at(-2,1),3:at(-1,-1),5:at(1,0),7:at(2,-1),11:at(1,1)},acts:[[200,5,"移动",at(0,0)],[950,5,"攻击",at(-1,0)],[1150,11,"施法",at(-2,1)],[1500,2,"攻击",at(0,0)],[1950,7,"施法",at(-1,0)],[2500,3,"施法",at(0,0),5],[2800,0,"攻击",at(1,1)]]}
];
shots.push({name:"天火降临",start:{11:at(-2,0)},acts:[[550,11,"施法",at(0,0)]]});
const clamp=(x:number,l=0,h=1)=>Math.max(l,Math.min(h,x));
export default function Director(){
 const [shot,S]=useState(0),[start,B]=useState(shots[0].start),[acts,A]=useState<Act[]>(shots[0].acts);
 const [id,I]=useState(0),[tool,T]=useState("摆放"),[clean,H]=useState(false),[follow,F]=useState(false);
 const [zoom,Z]=useState(1.25),[pan,P]=useState({x:0,y:0}),[rate,R]=useState(1),[playing,G]=useState(false),[ms,M]=useState(0);
 const drag=useRef<{x:number;y:number;px:number;py:number}|null>(null);
 const end=Math.max(1200,...acts.map(a=>a[0]+(a[1]===11&&a[2]==="施法"?1550:1100)));
 function play(){if(ms>=end)M(0);G(!playing)}
 useEffect(()=>{if(!playing)return;let last=performance.now(),raf=0;
 function tick(now:number){const dt=now-last;last=now;M(t=>Math.min(end,t+dt*rate));raf=requestAnimationFrame(tick)}
 raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf)},[playing,rate,end]);
 useEffect(()=>{if(ms>=end)G(false)},[ms,end]);
 useEffect(()=>{function key(e:KeyboardEvent){if(e.repeat)return;
 if(e.key==="Escape")H(false);if(e.code==="KeyH")H(v=>!v);
 if(e.code==="Space"){e.preventDefault();play()}
 if(e.code==="KeyR"){M(0);G(true)}}
 window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)});
 const units=ids.filter(i=>start[i]!=null).map(i=>{
 let {x,y}=cells[start[i]],dir=x>0?2:6,pose:any="idle",age=ms+i*95,dead=false,life=shot===0&&i===0?.07:1;
 for(const [t,j,kind,k,v] of acts){
 const a=ms-t,impact=j===11&&kind==="施法"?590:210;if(a<0)continue;
 const p=cells[k],dx=p.x-x,dy=p.y-y;
 if(i===j){dir=facing(dx,dy,dir);
 if(kind==="移动"){x+=dx*clamp(a/650);y+=dy*clamp(a/650);if(a<650){pose="walk";age=a}}
 else if(a<480){pose=kind==="攻击"?"attack":"cast";age=a;
 if(kind==="攻击"){const d=Math.sin(Math.PI*clamp(a/330))*12/(Math.hypot(dx,dy)||1);x+=dx*d;y+=dy*d}}}
 else if(kind!=="移动"&&a>=impact&&Math.hypot(dx,dy)<(impact===590?65:1)){
 if(v===i){dead=true;pose="death";age=a-impact;life=0}
 else if(a<impact+360){pose="hurt";age=a-impact}}
 }
 return {i,x,y,dir,dead,life,age,frame:spriteFrame(pose,age)}
 }).sort((a,b)=>a.y-b.y);
 const tracking=follow&&units.find(u=>u.i===id),cx=tracking?tracking.x:pan.x,cy=tracking?tracking.y-18:pan.y;
 function reset(n:number){S(n);B({...shots[n].start});A(shots[n].acts);M(0);G(false);I(n===3?11:0);T("摆放");F(false);P({x:0,y:0});Z(1.25)}
 function place(k:number){
 if(clean)return;
 const pos:Cast={...start};for(const [,i,kind,to,v] of (tool==="摆放"?[]:acts))if(kind==="移动")pos[i]=to;else if(v!==undefined)delete pos[v];
 if(tool==="摆放"){
 for(const i of ids)if(pos[i]===k)delete pos[i];pos[id]=k;
 B(pos);A([]);S(-1);M(0);G(false);return}
 if(pos[id]==null||pos[id]===k||tool==="移动"&&Object.values(pos).includes(k))return;
 const t=acts.length?end-200:100;A([...acts,[t,id,tool,k]]);M(t);G(true)
 }
 return <div className="dir383" onDoubleClick={()=>clean&&H(false)}>
 <svg width="100%" height="100%" viewBox={`${cx-320/zoom} ${cy-180/zoom} ${640/zoom} ${360/zoom}`} preserveAspectRatio="xMidYMid slice"
 onWheel={e=>Z(z=>clamp(z*Math.exp(-e.deltaY*.001),.5,3))}
 onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,px:cx,py:cy}}}
 onPointerCancel={()=>drag.current=null}
 onPointerMove={e=>{const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)<5)return;
 const scale=e.currentTarget.getScreenCTM()!.a;F(false);P({x:clamp(d.px-dx/scale,-480,480),y:clamp(d.py-dy/scale,-400,400)})}}
 onPointerUp={e=>{const d=drag.current;drag.current=null;if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
 const k=cells.findIndex(c=>Math.hypot(p.x-c.x,p.y-c.y)<31);if(k>=0)place(k)}}>
 {ground}
 {units.map(u=><g key={u.i} data-unit={u.i} transform={`translate(${u.x} ${u.y})`} opacity={u.dead?clamp(2-u.age/450):1}>
 <ellipse cy="9" rx="20" ry="7" fill="#101a1ab0" stroke={!clean&&u.i===id?"gold":"none"}/>
 <svg x="-36" y="-55" width="72" height="72" overflow="hidden" viewBox={`${u.frame*40} ${u.dir*40} 40 40`}><image href={atlasHero(u.i)} width="600" height="320" style={{imageRendering:"pixelated"}}/></svg>
 {!clean&&<g><rect x="-18" y="-53" width="36" height="3" fill="#182326"/><rect x="-18" y="-53" width={36*u.life} height="3" fill={u.life<.2?"#fa6548":"#95e6bc"}/></g>}</g>)}
 {acts.map(([t,i,kind,k],n)=>{
 const a=ms-t;if(i===11&&kind==="施法")return <Skyfire key={n} k={k} age={a}/>;if(a<0||a>720||kind==="移动")return null;
 const from=units.find(u=>u.i===i)!,to=cells[k],c=themeColor(i),v=clamp(a/210),f=clamp((a-210)/510);
 return <g key={n} transform={`translate(${from.x+(to.x-from.x)*v} ${from.y+(to.y-from.y)*v-12})`} opacity={1-f} fill={c}>
 {a<210?<circle r={kind==="施法"?7:3}/>:<><circle r={8+f*(kind==="施法"?80:34)} fill="none" stroke={c} strokeWidth={5*(1-f)}/>
 {Array.from({length:14},(_,j)=><rect key={j} transform={`rotate(${j*137})`} y={6+f*(28+j*3)} width="3" height={j%2?9:4} fill={j%3?c:"#fff4d0"}/>)}</>}</g>})}
 </svg>
 {!clean&&<><div className="dtop"><a href="/">返回大厅</a><b>导演模式</b>{shots.map((s,n)=><button key={n} aria-pressed={shot===n} onClick={()=>reset(n)}>{s.name}</button>)}
 <button onClick={()=>{B({});A([]);S(-1);M(0);G(false);T("摆放")}}>清场</button>
 <button onClick={()=>H(true)}>隐藏 H</button></div>
 <div className="dbottom"><div>
 <select aria-label="英雄" value={id} onChange={e=>I(+e.target.value)}>{ids.map(i=><option key={i} value={i}>{roster[i].name}</option>)}</select>
 {["摆放","移动","攻击","施法"].map(k=><button key={k} aria-pressed={tool===k} onClick={()=>T(k)}>{k}</button>)}
 <button aria-pressed={follow} onClick={()=>F(!follow)}>跟拍</button>
 <input aria-label="缩放" type="range" min=".5" max="3" step=".05" value={zoom} onChange={e=>Z(+e.target.value)}/>
 <button onClick={()=>{P({x:0,y:0});Z(1.25);F(false)}}>镜头归位</button></div>
 <div><button onClick={()=>{M(0);G(true)}}>重拍 R</button><button onClick={play}>{playing?"暂停":"播放"}</button>
 <select aria-label="速度" value={rate} onChange={e=>R(+e.target.value)}>{[.25,.5,1].map(r=><option key={r} value={r}>{r}×</option>)}</select>
 <input aria-label="时间轴" style={{flex:1}} type="range" min="0" max={end} value={ms} onChange={e=>{G(false);M(+e.target.value)}}/>
 {(ms/1000).toFixed(2)} s</div>
 <small>本地演示 · {tool==="摆放"?"点格摆放会重置动作并替换占位英雄":start[id]==null?"先摆放所选英雄":"点目标格追加动作"} · 拖动平移 · 空格暂停 · H 或双击恢复界面</small></div></>}
 </div>
}
