import {appendCues,cueDuration,cueKey,impactDelay,type Cue} from "./combatVisual332";
import {HeroSkillAccent,ImpactBurst,RouteMotion} from "./CombatVisual332";
import React,{useState,useEffect,useRef} from "react";
import {roster} from "./hex";
import {allCenters as centers,type BattleView} from "./battleMapMath";
import {skillTitle,skillTheme} from "./skillPresentation";
import {eventKey,type BattleEvent} from "./battleEvents";
import {pixelHero,Sprite,facing} from "./pixelArt325";
import {themeColor} from "./animation328";
const name=(id?:number)=>id===undefined?"不可见单位":roster[id]?.name||"单位";
export const heroImage=pixelHero;
export function describeEvent(e:BattleEvent){
  switch(e.kind){
    case "wall":return (e.actor!==undefined?name(e.actor)+" · ":"")+"石墙 −"+e.amount+" HP"+(e.lethal?" · 摧毁":"");
    case "trap":return name(e.target)+" · 陷阱 −"+e.amount+" HP"+(e.lethal?" · 阵亡":"");
    case "portal":return name(e.actor)+" · 传送";
    case "spring":return name(e.actor)+" · 使用圣泉";
    case "strike":{
      const action=e.strike==="counter"?"反击":e.strike==="opportunity"?"借机攻击":e.strike==="skill"?"技能命中":"普攻";
      const target=e.target!==undefined?name(e.target):e.to!==undefined?"洞口":"";
      return (e.actor!==undefined?name(e.actor)+" · "+action:action)+(target?" → "+target:"")+
        (e.amount!==undefined?(e.critical?" · 暴击":"")+" −"+e.amount+" HP":"")+(e.lethal?(e.target===undefined?" · 洞口摧毁":" · 阵亡"):"");
    }
    case "skill":return name(e.actor)+" · "+skillTitle(e);
    case "heal":return name(e.target)+" · 恢复 "+e.amount+" HP";
    case "shield":return name(e.target)+" · 护盾 +"+e.amount;
    case "control":return name(e.target)+" · "+e.status;
    case "guard":return name(e.actor)+" · 防御";
    case "revive":return name(e.actor)+" · 复活待命";
    case "score":return (e.side===1?"蓝方":"红方")+"控制祭坛 · "+e.amount+"/12 分";
    case "appear":return name(e.actor)+" · 进入可见区";
    case "vanish":return name(e.actor)+" · 离开可见区";
    case "moveStop":return name(e.actor)+" · 移动提前停止";
    case "move":return name(e.actor)+" · 移动";
  }
}
// History on initial entry is available in the log. Only new revisions are
// queued, so reconnecting never replays an old match or duplicates effects.
export function useBattlePlayback(s:BattleView,speed=1){
  const [queue,setQueue]=useState<Cue[]>([]);
  const cursor=useRef({side:s.side,revision:s.version});
  React.useLayoutEffect(()=>{
    const old=cursor.current;cursor.current={side:s.side,revision:s.version};
    if(old.side!==s.side||old.revision>s.version){setQueue([]);return}
    if(old.revision===s.version)return;
    const incoming=(s.events||[]).filter(e=>e.revision>old.revision&&e.revision<=s.version);
    if(speed===0){setQueue([]);return;}
    if(incoming.length)setQueue(q=>appendCues(q,incoming));
    else if(!(s.events||[]).length)setQueue([]);
  },[s.side,s.version,speed]);
  useEffect(()=>{if(speed===0)setQueue([])},[speed]);
  const cue=speed===0||cursor.current.side!==s.side||cursor.current.revision>s.version?undefined:queue[0],event=cue?.event,key=cue?s.side+":"+cueKey(cue):"";
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;
  const delay=event?impactDelay(event,event.actor!==undefined&&roster[event.actor]?.rng>1):0;
  const [impactKey,I]=useState("");
  useEffect(()=>{if(!event||!delay||reduced)return;const t=setTimeout(()=>I(key),delay/Math.max(1,speed));return()=>clearTimeout(t)},[key,speed,delay,reduced]);
  const impacted=!delay||reduced||impactKey===key;
  useEffect(()=>{
    if(!cue)return;
    const timer=setTimeout(()=>setQueue(q=>q[0]&&s.side+":"+cueKey(q[0])===key?q.slice(1):q),cueDuration(cue,delay)/Math.max(1,speed));
    return()=>clearTimeout(timer)
  },[key,speed]);
  return {event,cue,impacted,queued:Math.max(0,queue.length-1)}
}
function tile(k?:number){return k===undefined?undefined:centers[k]}
function sparks(c:string,n=8,r=28){
  return Array.from({length:n},(_,i)=>{
    const a=i*Math.PI*2/n,x=Math.cos(a)*r,y=Math.sin(a)*r;
    return <rect key={i} x={x-3} y={y-3} width="6" height="6" fill={c} opacity=".9" className="fx-spark" style={{animationDelay:(i%3)*35+"ms"}}/>
  })
}
function ring(c:string,r=26){
  return <g className="fx-ring"><circle r={r} fill={c} fillOpacity=".15" stroke={c} strokeWidth="3" strokeDasharray="6 4"/><circle r={r-7} fill="none" stroke={c} strokeOpacity=".7" strokeWidth="2"/></g>
}
function SkillShape({id,push,c}:{id:number;push?:boolean;c:string}){
  if(id===0)return <g className="fx-shield" fill="none" stroke={c} strokeWidth="3"><path d="M-21 -22H21V2L0 24 -21 2Z" fill={c} fillOpacity=".2"/><path d="M0 -16V14M-12 -1H12"/></g>
  if(id===1)return <g className="fx-ring" fill={c} stroke="#e8dcff" strokeWidth="1.5"><path d="M-13 -20H13V-16H20V1H13V15H7V7H-7V15H-13V1H-20V-16H-13Z"/><rect x="-12" y="-7" width="8" height="7" fill="#21183f"/><rect x="4" y="-7" width="8" height="7" fill="#21183f"/></g>
  if(id===2)return <g>{ring(c,34)}<path className="fx-ring" d="M-25 0L0 -22 25 0 0 22Z" fill="none" stroke={c} strokeWidth="3"/><path d="M-16 0H16M0 -16V16" stroke="#f5ffcf" strokeWidth="3"/></g>
  if(id===3)return <g>{ring(c,push?38:28)}<g className="fx-spin" fill="none" stroke={c} strokeWidth="3"><ellipse rx="36" ry="16"/><ellipse rx="16" ry="36"/><path d={push?"M-14 0H14M0 -14V14":"M-10 0H10M0 -10V10"} stroke="#fff0ce" strokeWidth="5"/></g></g>
  if(id===4)return <g>{ring(c,30)}<path className="fx-rock" fill="#57453a" stroke={c} strokeWidth="2.5" d="M-24 9L-17 -9 -7 -12 4 -23 14 -8 25 5 18 15H-16Z"/><path d="M-14 8L-6 0 0 4 11 -7" fill="none" stroke={c} strokeWidth="3"/></g>
  if(id===5)return <g>{ring(c,28)}<path className="fx-slash" d="M-25 21L-9 -24 -5 -19 -16 11 6 -26 10 -21 -4 14 19 -20 23 -12 7 26Z" fill={c} stroke="#ffdcaa" strokeWidth="1.5"/></g>
  if(id===6)return <g className="fx-ring"><path d="M0 28Q-39 8 -20 -17Q-4 -7 0 9Q4 -7 20 -17Q39 8 0 28Z" fill={c} opacity=".75"/><path d="M0 24V-17M-20 -3L0 13 20 -3" stroke="#e9ffad" strokeWidth="3" fill="none"/></g>
  if(id===8)return <g>{ring(c,27)}<path className="fx-slash" d="M-24 10L-10 -22 -4 -19 -14 12 6 -22 12 -19 2 16 22 -16 27 -10 12 25Z" fill={c}/></g>
  if(id===9)return <g>{ring(c,33)}<g className="fx-shield" fill={c} fillOpacity=".3" stroke={c} strokeWidth="3"><path d="M0 -29L21 -13 21 11 0 29 -21 11 -21 -13Z"/><path d="M0 -29V29M-21 -13L21 11M21 -13L-21 11"/></g>{sparks("#fff4b0",8,34)}</g>
  if(id===10)return <g>{ring(c,25)}<g className="fx-slash" fill={c}><path d="M-30 19L-12 -21 -5 -15 -18 12 22 -24 28 -18 5 19 -5 24Z"/><path d="M-30 -8H-16V-3H-30ZM13 13H29V18H13Z"/></g>{sparks(c,6,29)}</g>
  if(id===11)return <g>{ring("#ff9c44",34)}<g className="fx-flame" fill="#ff9c44"><path d="M-24 22V2H-17V-12H-10V-2H-3V-27H5V-15H12V-3H19V-13H25V22Z"/><path d="M-11 22V8H-4V-4H4V9H12V22Z" fill="#fff0a1"/></g>{sparks("#ffd763",10,36)}</g>
  if(id===12)return <g>{ring(c,32)}<g className="fx-rock" stroke={c} strokeWidth="2" fill="#544b36"><path d="M-26 16V-12H-14V-22H14V-12H26V16Z"/><path d="M-26 2H26M-14 -12V16M14 -12V16M0 -22V2" fill="none"/><rect x="-6" y="5" width="12" height="9" fill={c}/></g>{sparks(c,8,33)}</g>
  return <g>{ring(c,30)}<path className="fx-wave" d="M-32 7Q-22 -22 -7 -5T16 -5Q25 -16 32 -5V8Q22 22 7 8T-16 8Q-25 19 -32 8Z" fill={c} fillOpacity=".6" stroke="#ccffff" strokeWidth="2"/><path d="M-6 -18H6V-8H16V4H6V14H-6V4H-16V-8H-6Z" fill="#e9fff5"/></g>
}
function Projectile({id,color,angle}:{id:number;color:string;angle:number}){
 const theme=skillTheme(id);
 return <g data-projectile-theme={theme} transform={`rotate(${angle})`} fill={color} stroke="#fff4bd" strokeWidth="1.4">
 {theme==="wind"?<path d="M-14 -2H6V-6L15 0 6 6V2H-14Z"/>:theme==="flame"?<path d="M-15 0L-6 -5 -3 -2 4 -7 12 0 4 7 -3 2 -6 5Z"/>:theme==="engine"?<path d="M-12 -4H7L12 0 7 4H-12Z M-18 -2H-15V2H-18Z"/>:theme==="bone"?<path d="M-10 -4H-5V-1H7V-4H12V4H7V1H-5V4H-10Z"/>:theme==="gravity"||theme==="mirror"?<><path d="M0 -8L10 0 0 8 -10 0Z"/><path d="M-15 -5V5" opacity=".5"/></>:theme==="water"?<path d="M-14 0L-3 -6 7 -4 13 0 7 4 -3 6Z"/>:<path d="M-12 -3H4L12 0 4 3H-12Z"/>}
 </g>
}
export function BattleEffect({e,animateMove=true,speed=1,moveUnitRendered=false,route,impacted=true,compact=false}:{e:BattleEvent;animateMove?:boolean;speed?:number;moveUnitRendered?:boolean;route?:number[];impacted?:boolean;compact?:boolean}){
  const from=tile(e.from),to=tile(e.to),point=to||from;
  const color=themeColor(e.actor??e.target);
  const motion=!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const path=route?.map(k=>centers[k]).filter(Boolean);
  if(e.kind==="revive")return null;
  if(e.kind==="moveStop"&&point)return <g className="battle-fx" pointerEvents="none" transform={`translate(${point.x} ${point.y})`}><text y="-34" textAnchor="middle" fill="#ffe6ad" className="fx-word fx-small">移动中止</text></g>;
  if(e.kind==="score"){
    const p=centers[63];
    return <g pointerEvents="none" transform={`translate(${p.x} ${p.y})`} className="battle-fx">{ring(e.side===1?"#76cfee":"#ff9084",59)}{ring("#ffe3a0",84)}{sparks("#ffe5ac",18,65)}<text className="fx-word" textAnchor="middle" y="-30" fill="#fff3ad">祭坛 +1</text></g>;
  }
  if(!point)return null;
  if(e.kind==="appear")return <g className="battle-fx" pointerEvents="none" transform={`translate(${point.x} ${point.y})`} data-entry-effect="true">{ring(color,24)}{sparks(color,8,27)}<g className="fx-entry"><path d="M-17 16V-12M0 20V-30M17 16V-12" stroke={color} strokeWidth="3" strokeDasharray="6 5"/><ellipse cy="11" rx="23" ry="9" fill={color} fillOpacity=".18" stroke={color} strokeWidth="2"/></g></g>;
  if(e.kind==="vanish")return <g pointerEvents="none" className="battle-fx" transform={`translate(${point.x} ${point.y})`}>{sparks("#a5b4a4",5,15)}</g>;
  if(e.kind==="move"&&from&&to)return <g className="battle-fx" pointerEvents="none">
    <path data-move-trail={route?.length??2} className="fx-trail" d={path?.length?path.map((p,i)=>(i?"L":"M")+p.x+" "+p.y).join(" "):`M${from.x} ${from.y}L${to.x} ${to.y}`} stroke={color} strokeWidth="4" fill="none" strokeDasharray="8 7"/>
    <g transform={`translate(${path?.at(-1)?.x??to.x} ${path?.at(-1)?.y??to.y})`}>{ring(color,16)}{sparks("#b6a181",5,14)}</g>
    {motion&&animateMove&&!moveUnitRendered&&e.actor!==undefined&&path&&path.length>1?<RouteMotion points={path} anchor={{x:0,y:0}} speed={speed}>{direction=><Sprite id={e.actor!} direction={direction} pose="walk" speed={speed}/>}</RouteMotion>:motion&&animateMove&&!moveUnitRendered&&e.actor!==undefined&&<g transform={`translate(${from.x} ${from.y})`}><g><Sprite id={e.actor} direction={facing(to.x-from.x,to.y-from.y)} pose="walk" speed={speed}/><animateTransform attributeName="transform" type="translate" from="0 0" to={`${to.x-from.x} ${to.y-from.y}`} dur={.26/Math.max(1,speed)+"s"} fill="freeze"/></g></g>}
  </g>;
  if(e.kind==="wall"||e.kind==="trap")return <g pointerEvents="none" transform={`translate(${point.x} ${point.y})`} className="battle-fx">{ring(e.kind==="wall"?"#efce94":"#ff795f",27)}{!compact&&<ImpactBurst color={e.kind==="wall"?"#efce94":"#ff795f"} heavy={!!e.lethal}/>} {sparks("#ffb78a",7,24)}{e.kind==="wall"&&e.lethal&&<g data-wall-collapse="true">{Array.from({length:8},(_,i)=><rect key={i} className="fx-debris" x={-21+i*6} y={-12+(i%3)*7} width="8" height="7" fill={i%2?"#c0a17b":"#756a5c"} style={{"--dx":((i-3.5)*8)+"px","--dy":(-12+(i%3)*12)+"px"} as React.CSSProperties}/>)}</g>}{e.kind==="trap"&&e.lethal&&e.target!==undefined&&<g className="fx-death"><Sprite id={e.target} pose="death" speed={speed}/></g>}{e.kind==="trap"&&<path className="fx-spikes" d="M-25 12L-17 -18 -9 12 -1 -24 7 12 16 -18 25 12Z" fill="#dce1ca" stroke="#664941" strokeWidth="2"/>}<text y="-27" textAnchor="middle" className="fx-word" fill="#ffd09d">−{e.amount}{e.lethal?(e.kind==="trap"?" · 阵亡":" · 摧毁"):""}</text></g>;
  if(e.kind==="portal")return <g pointerEvents="none" className="battle-fx" data-feature-fx="portal">{from&&to&&from!==to&&<g transform={`translate(${from.x} ${from.y})`}>{ring("#a7dcd2",22)}{!compact&&sparks("#a7dcd2",6,19)}</g>}<g transform={`translate(${point.x} ${point.y})`}>{ring("#9fffee",29)}<g className="fx-portal-spin"><circle r="22" fill="none" stroke="#b8ffeb" strokeWidth="4" strokeDasharray="9 5"/><path d="M0 -25V25M-25 0H25" stroke="#d0fff0" strokeWidth="1.5"/></g>{!compact&&<ImpactBurst color="#9fffee"/>}<text y="-30" textAnchor="middle" className="fx-word" fill="#bdfff0">传送</text></g></g>;
  if(e.kind==="spring")return <g pointerEvents="none" className="battle-fx" data-feature-fx="spring" transform={`translate(${point.x} ${point.y})`}>{ring("#9bffc3",29)}<g className="fx-entry" fill="#c9ffcf"><rect x="-14" y="-10" width="4" height="13"/><rect x="-3" y="-22" width="6" height="22"/><rect x="10" y="-10" width="4" height="13"/><path d="M-13 -11H-7V-17H-13ZM7 -11H13V-17H7Z"/></g>{!compact&&sparks("#c4ffc6",8,29)}<text y="-30" textAnchor="middle" className="fx-word" fill="#c7ffc7">圣泉</text></g>;
  if(e.kind==="skill"&&from&&to&&from!==to&&motion&&e.actor!==undefined)return <g className="battle-fx" pointerEvents="none"><path className="fx-cast-trail" d={`M${from.x} ${from.y-8}L${to.x} ${to.y-8}`} stroke={color} strokeWidth="4" strokeDasharray="6 8" fill="none"/><g transform={`translate(${to.x} ${to.y})`} data-skill-theme={skillTheme(e.actor)}><SkillShape id={e.actor} push={e.push} c={color}/>{!compact&&<HeroSkillAccent id={e.actor} level={e.skillLevel}/>} {!compact&&sparks(color,12,37)}<text className="fx-word fx-small" textAnchor="middle" y="-35" fill={color}>{skillTitle(e)}</text></g></g>;
  if(e.kind==="strike"&&to===undefined)return null;
  if(e.kind==="strike")return <g className="battle-fx" pointerEvents="none">
    {!impacted&&from&&to&&motion&&e.actor!==undefined&&roster[e.actor].rng>1&&<g transform={`translate(${from.x} ${from.y-10})`}>
      <g><Projectile id={e.actor} color={color} angle={Math.atan2(to.y-from.y,to.x-from.x)*180/Math.PI}/>
      <animateTransform attributeName="transform" type="translate" from="0 0" to={`${to.x-from.x} ${to.y-from.y}`} dur={.22/Math.max(1,speed)+"s"} fill="freeze"/></g>
    </g>}
    {!impacted&&e.lethal&&e.target!==undefined&&to&&<g data-preimpact-target={e.target} transform={`translate(${to.x} ${to.y})`}><Sprite id={e.target} pose="still" speed={speed} direction={from?facing(from.x-to.x,from.y-to.y):0}/></g>}
    {impacted&&<g data-impact-ready="true" transform={`translate(${point.x} ${point.y})`}>
      {e.lethal&&e.target!==undefined&&<g className="fx-death"><Sprite id={e.target} pose="death" speed={speed} direction={from&&to?facing(from.x-to.x,from.y-to.y):0}/></g>}
      <g className="fx-impact" data-impact={skillTheme(e.actor)}>{!compact&&<ImpactBurst color={color} heavy={!!(e.critical||e.lethal)}/>}{e.strike==="skill"&&e.actor!==undefined&&<SkillShape id={e.actor} c={color}/>}<path d="M-20 10L-8 -6 -12 -13 13 -24 8 -8 25 -10 16 5 23 11 1 14 -4 24 -9 13Z" fill={color} fillOpacity=".8" stroke="#fff2c0" strokeWidth="2"/>{sparks(color,6,24)}</g>
      {e.amount!==undefined&&<text className={e.critical?"fx-word fx-critical":"fx-word"} data-critical={e.critical||undefined} x="0" y="-34" textAnchor="middle" fill={e.critical?"#ffe37b":"#ff9e83"}>{e.critical?"暴击 ":""}−{e.amount}{e.lethal&&e.target!==undefined?" 阵亡":""}</text>}
      {e.strike==="counter"||e.strike==="opportunity"?<text className="fx-word fx-small" y="-11" textAnchor="middle" fill="#ffdc83">{e.strike==="counter"?"反击":"借机"}</text>:null}
    </g>}
  </g>;
  return <g pointerEvents="none" className="battle-fx" transform={`translate(${point.x} ${point.y})`}>
    {e.kind==="skill"&&e.actor!==undefined?<><g data-skill-theme={skillTheme(e.actor)}><SkillShape id={e.actor} push={e.push} c={color}/>{!compact&&<HeroSkillAccent id={e.actor} level={e.skillLevel}/>} {!compact&&sparks(color,12,37)}{e.skillLevel!==undefined&&<g className="fx-ring"><circle r={e.skillLevel===8?46:39} fill="none" stroke={color} strokeWidth="3" strokeDasharray="4 6"/><rect x="-3" y="-43" width="6" height="6" fill="#fff4c1"/></g>}</g><text className="fx-word fx-small" textAnchor="middle" y="-35" fill={color}>{skillTitle(e)}</text></>:
     e.kind==="heal"?<>{ring("#89ffd2",26)}{sparks("#b0ffb9",10,31)}<path d="M-5 -18H5V-6H17V4H5V16H-5V4H-17V-6H-5Z" fill="#b0ffb9" className="fx-ring"/><text className="fx-word" textAnchor="middle" y="-31" fill="#a6ffba">+{e.amount}</text></>:
     e.kind==="shield"?<><SkillShape id={9} c="#8cdefc"/><text className="fx-word" textAnchor="middle" y="-35" fill="#a1eaff">护盾 +{e.amount}</text></>:
     e.kind==="control"?<>{ring("#e3aaff",32)}<path d="M-20 -15H20V15H-20Z M-10 -15V15 M0 -15V15 M10 -15V15" fill="none" stroke="#e3aaff" strokeWidth="3" className="fx-ring"/><text className="fx-word" textAnchor="middle" y="-35" fill="#e3aaff">{e.status}</text></>:
     e.kind==="guard"?<SkillShape id={0} c="#e7d58d"/>:ring(color,22)}
  </g>
}
export function BattleLog({events=[]}:{events?:BattleEvent[]}){
  const impactful=events.filter(e=>e.kind!=="move"&&e.kind!=="appear"&&e.kind!=="vanish").slice(-7).reverse();
  return <div className="battle-journal"><h3>战况记录</h3>
    {!impactful.length&&<small>等待第一次交锋</small>}
    {impactful.map(e=><div key={eventKey(e)} className={"journal-entry journal-"+e.kind}><small>R{e.round}</small><span>{describeEvent(e)}</span></div>)}
  </div>
}
export function useBattleSound(event:BattleEvent|undefined){
  const [enabled,setEnabled]=useState(false),ctx=useRef<AudioContext|null>(null);
  function toggle(){
    if(enabled){setEnabled(false);return}
    try{ctx.current??=new AudioContext();void ctx.current.resume();setEnabled(true)}catch{/* no audio support */}
  }
  useEffect(()=>{
    const a=ctx.current;if(!enabled||!event||!a||a.state!=="running")return;
    if(!["strike","skill","heal","score","guard","shield","control","wall","trap","portal","spring"].includes(event.kind))return;
    const o=a.createOscillator(),g=a.createGain(),now=a.currentTime;
    o.type=event.critical||event.kind==="wall"?"square":event.kind==="strike"||event.kind==="trap"?"triangle":"sine";
    const tones=[190,240,660,155,95,125,490,540,210,780,285,350,165];
    const f=event.kind==="strike"?(event.critical?230:145):event.kind==="heal"||event.kind==="spring"?580:event.kind==="score"?720:event.kind==="portal"?430:event.kind==="trap"?105:event.kind==="wall"?85:event.kind==="skill"?tones[event.actor??-1]??380:380;
    o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(event.kind==="strike"?65:f*1.35,now+.14);
    g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.045,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+.18);
    o.connect(g).connect(a.destination);o.start();o.stop(now+.2);
  },[enabled,event]);
  useEffect(()=>()=>{void ctx.current?.close().catch(()=>{})},[]);
  return {enabled,toggle}
}
