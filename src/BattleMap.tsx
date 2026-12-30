import {LiveSkyfire} from "./Skyfire384";
import {UnitAdornment378} from "./UnitAdornment378";
import {FeatureGlow346} from "./FeatureGlow346";
import WebGLBattleLayer,{type RendererStatus} from "./WebGLBattleLayer";
import {RouteMotion,StatusAura} from "./CombatVisual332";
import {effectDensity} from "./combatVisual332";
import "./combat332.css";
import React, {useState,useRef,useEffect,useId,useMemo} from "react";
import {map} from "./catalog";
import {movementRoutes,type MoveRoute} from "./movement";
import {totalShield} from "./status310";
import {roster,unitStats} from "./hex";
import {allCenters as centers,boundsFor,viewportBounds,zoomAt,clampCamera,moveHint,attackHint,damageHint,skillHint,skillDamageHint,visibleUnit,type BattleView} from "./battleMapMath";
import {BattleEffect,useBattlePlayback,useBattleSound,describeEvent} from "./BattleEffects";
import {eventKey} from "./battleEvents";
import {Sprite,TerrainArt,ObjectArt,facing} from "./pixelArt325";
import {themeColor} from "./animation328";
import {environmentTheme,tileVariant,shoreEdges,edgePath,wallArt} from "./environment329";
import {statusBadges,eventFocus,heavyImpact} from "./battleFeedback";
import {mapDef,onBoard,getFeature,featureInfo,wallAt} from "./mapFeatures";
export const team=["","#76cfee","#ff9084"];
const tileColor:Record<string,string>={"草丛":"#6b874b","平原":"#809452","森林":"#526f42","山地":"#8c8d72","桥梁":"#a88a59","深水":"#3f7892"};
const hex=" -32,-18 0,-32 32,-18 32,18 0,32 -32,18";
type Mode="art"|"tactical";
function TileRoute({from,route}:{from:number;route:MoveRoute}){
  const path=[from,...route.path].map(k=>centers[k]);if(path.some(p=>!p))return null;
  const points=path.map(p=>p.x+","+p.y).join(" "),b=path.at(-1)!;
  return <g pointerEvents="none" aria-label="移动路线预览" data-route-steps={route.steps}>
    <polyline points={points} fill="none" stroke="#102229" strokeWidth="8" strokeLinejoin="round"/>
    <polyline points={points} fill="none" stroke="#ffe7a0" strokeWidth="3.5" strokeDasharray="7 4" strokeLinejoin="round"/>
    {path.slice(1).map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r="8" fill="#17372e" stroke="#ffe7a0" strokeWidth="2"/><text x={p.x} y={p.y+3.5} fontSize="10" fill="#fff5d9" textAnchor="middle">{i+1}</text></g>)}
    <text x={b.x} y={b.y-13} className="map-unit-label" fill="#ffe7a0" fontSize="12" textAnchor="middle">{route.ap} AP</text>
  </g>;
}
export default function BattleMap({s,focus,pick,busy,showSkill,setShowSkill,previewCells=[],castTargets=[],rangeLevel=-1,quickMove,manual=false,manualRoute,nextSteps,toggleManual,canPlan,postAttacks=[],postSkills=[]}:{s:BattleView;focus:number;pick:(k:number,point?:{x:number;y:number})=>void;busy:boolean;showSkill:boolean;setShowSkill:React.Dispatch<React.SetStateAction<boolean>>;previewCells?:number[];castTargets?:number[];rangeLevel?:number;quickMove?:(k:number)=>void;manual?:boolean;manualRoute?:MoveRoute;nextSteps?:Map<number,MoveRoute>;toggleManual?:()=>void;canPlan?:boolean;postAttacks?:number[];postSkills?:number[]}){
  const board=mapDef(s.mapId),extent=boundsFor(s.mapId),theme=environmentTheme(s.mapId);
  const tileLookup=useMemo(()=>new Map(board.tiles.flatMap((t,k)=>onBoard(s.mapId,k)?[[t.q+","+t.r,t] as const]:[])),[s.mapId,board]);
  const [ambience,setAmbience]=useState(true),[speed,setSpeed]=useState(1),[cinematic,setCinematic]=useState(false),[density,setDensity]=useState<"full"|"compact">("full");
  const lastTap=useRef<{k:number;at:number;version:number}|null>(null),tapTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const cancelTap=()=>{if(tapTimer.current)clearTimeout(tapTimer.current);tapTimer.current=null;lastTap.current=null};
  useEffect(()=>()=>cancelTap(),[s.version,s.side,manual,busy]);
  const [ratio,setRatio]=useState(extent.w/extent.h),[toolsOpen,setToolsOpen]=useState(false),[miniOpen,setMiniOpen]=useState(true),[hoverPoint,setHoverPoint]=useState({x:0,y:0});
  const frame=useMemo(()=>viewportBounds(extent,ratio),[extent,ratio]);
  const [camera,setCamera]=useState(()=>zoomAt({...frame,zoom:1},window.innerWidth<=700?1.55:s.mapId==="frontier"?1.24:1,.5,.5,frame)),[mode,setMode]=useState<Mode>("art"),[hover,setHover]=useState(-1);
  const {event,cue,impacted,queued}=useBattlePlayback(s,speed),sound=useBattleSound(event?.kind==="strike"&&!impacted?undefined:event);
  const routePoints=useMemo(()=>cue?.path?.map(k=>centers[k]),[cue]);
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;
  const animated=speed>0&&!reduced,ambient=ambience&&speed>0;
  const svg=useRef<SVGSVGElement>(null),prefix=useId().replace(/:/g,"");
  const drag=useRef<{x:number;y:number;cx:number;cy:number;tile:number;moved:boolean;scale:number}|null>(null);
  const actor=s.units.find(u=>u.id===s.actor),selectedFeature=getFeature(s,focus);
  const previousFrame=useRef(frame);
  useEffect(()=>{
    const el=svg.current;if(!el)return;
    const resize=new ResizeObserver(()=>{const r=el.getBoundingClientRect();if(r.width&&r.height)setRatio(r.width/r.height)});
    resize.observe(el);return()=>resize.disconnect();
  },[]);
  useEffect(()=>{
    const old=previousFrame.current;previousFrame.current=frame;
    setCamera(c=>clampCamera({...c,x:c.x+(old.w-frame.w)/(2*c.zoom),y:c.y+(old.h-frame.h)/(2*c.zoom)},frame));
  },[frame]);
  useEffect(()=>{
    setCamera(zoomAt({...frame,zoom:1},window.innerWidth<=700?1.55:s.mapId==="frontier"?1.24:1,.5,.5,frame));
  },[s.mapId]);
  function recenter(x:number,y:number,z=camera.zoom){setCamera(clampCamera({x:x-frame.w/(2*z),y:y-frame.h/(2*z),zoom:z},frame))}

  const lastFocus=useRef("");
  useEffect(()=>{if(!event||!cinematic||drag.current||reduced)return;const k=eventFocus(event),key=eventKey(event);if(k===undefined||!centers[k]||lastFocus.current===key)return;lastFocus.current=key;const p=centers[k];recenter(p.x,p.y,Math.max(camera.zoom,1.35))},[event,cinematic]);
  function zoom(f:number,ax=.5,ay=.5){setCamera(c=>clampCamera(zoomAt(c,f,ax,ay,frame),frame))}
  function focusActor(){if(!actor||!centers[actor.pos])return;const p=centers[actor.pos];recenter(p.x,p.y,Math.max(camera.zoom,1.65))}
  const target=(el:EventTarget|null)=>{const val=(el as Element)?.closest?.("[data-cell]")?.getAttribute("data-cell");return val===undefined||val===null?-1:Number(val)};
  useEffect(()=>{
    const el=svg.current;if(!el)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();const matrix=el.getScreenCTM();const v=el.viewBox.baseVal;const pt=matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null;zoom(e.deltaY<0?1.12:1/1.12,pt?(pt.x-v.x)/v.width:.5,pt?(pt.y-v.y)/v.height:.5)};
    el.addEventListener("wheel",wheel,{passive:false});
    return()=>el.removeEventListener("wheel",wheel);
  },[frame]);
  const autoRoutes=useMemo(()=>movementRoutes(s),[s]);
  const routes=manual?(nextSteps??new Map<number,MoveRoute>()):autoRoutes;
  const routeTo=focus>=0&&routes.has(focus)?focus:hover>=0?hover:focus,legalMove=manual?manualRoute:routes.get(routeTo);
  const hoverTile=hover>=0?board.tiles[hover]:undefined;
  const hoverUnit=hover>=0?visibleUnit(s,hover):undefined,hoverFeature=hover>=0?getFeature(s,hover):undefined;
  const hoverDamage=hover>=0?damageHint(s,hover):null;
  const hoverSkill=rangeLevel>=0&&hover>=0?skillDamageHint(s,hover,rangeLevel):null;
  const [hoverReady,setHoverReady]=useState(false);
  const [renderChoice,setRenderChoice]=useState<"auto"|"svg">("auto"),[groundStatus,setGroundStatus]=useState<RendererStatus>("loading"),[unitStatus,setUnitStatus]=useState<RendererStatus>("loading");
  const gpuStatus:RendererStatus=groundStatus==="svg"||unitStatus==="svg"?"svg":groundStatus==="webgl"&&unitStatus==="webgl"?"webgl":"loading";
  const glowTiles=useMemo(()=>board.tiles.flatMap((t,k)=>onBoard(s.mapId,k)&&(t.terrain==="深水"||t.terrain==="草丛")?[{...centers[k],terrain:t.terrain}]:[]),[s.mapId,board]);
  const glowState={event,impacted,speed,ambient,reduced,compact:density==="compact",tiles:glowTiles};
  const gpuEnabled=mode==="art"&&renderChoice==="auto",renderer=gpuEnabled&&gpuStatus==="webgl"?"webgl":"svg";
  useEffect(()=>{setHoverReady(false);if(hover<0)return;const t=setTimeout(()=>setHoverReady(true),220);return()=>clearTimeout(t)},[hover]);

  return <div className={"battle-map "+(speed===2?"battle-speed-fast":"")+(speed===0?" battle-speed-off":"")+(density==="compact"?" battle-compact332":"")} data-map-id={s.mapId} data-renderer={renderer} data-renderer-status={gpuEnabled?gpuStatus:"svg"} data-fx-density={density} data-environment-theme={theme}>
    <div className="map-controls immersive-map-controls">
      <div className="camera-tools"><span className="map-count">{board.tiles.filter((_,k)=>onBoard(s.mapId,k)).length} 格</span><button aria-label="缩小地图" onClick={()=>zoom(1/1.2)}>−</button><span>{Math.round(camera.zoom*100)}%</span><button aria-label="放大地图" onClick={()=>zoom(1.2)}>＋</button><button onClick={focusActor} disabled={!actor}>定位</button><button onClick={()=>setCamera({...frame,zoom:1})}>全图</button><button aria-pressed={manual} disabled={!canPlan&&!manual} onClick={toggleManual}>{manual?"退出自选":"自选路线"}</button><button aria-expanded={toolsOpen} onClick={()=>setToolsOpen(v=>!v)}>地图工具</button></div>
      {toolsOpen&&<div className="map-modes map-tool-popup"><strong>地图设置</strong><label>贴图引擎 <select aria-label="贴图引擎" value={renderChoice} onChange={e=>setRenderChoice(e.target.value==="svg"?"svg":"auto")}><option value="auto">自动 · WebGL</option><option value="svg">兼容 · SVG</option></select></label><small data-renderer-label>{renderer==="webgl"?"WebGL GPU 已启用":gpuEnabled&&gpuStatus==="loading"?"正在加载 GPU 贴图 · SVG 备用":"SVG 兼容渲染"}</small>
      <div><button aria-pressed={mode==="art"} onClick={()=>setMode("art")}>像素地图</button><button aria-pressed={mode==="tactical"} onClick={()=>setMode("tactical")}>战术地图</button></div>
      <div><button aria-pressed={showSkill} onClick={()=>setShowSkill(v=>!v)} disabled={!actor||actor.id===8||s.side!==s.turn||!!s.winner}>技能范围</button>
      <button aria-pressed={sound.enabled} onClick={sound.toggle}>{sound.enabled?"音效开":"音效关"}</button><button aria-pressed={ambience} onClick={()=>setAmbience(v=>!v)}>{ambience?"氛围开":"氛围关"}</button><button aria-pressed={miniOpen} onClick={()=>setMiniOpen(v=>!v)}>缩略图</button></div>
      <small><b className="green-label">青边</b> 可达目的地　<b className="red-label">红边</b> 可攻击　<b className="gold-label">金格</b> 祭坛　<b className="skill-label">紫边</b> 施法候选 <b className="skill-label">亮紫</b> 影响格</small>
      <label>动画速度 <select aria-label="动画速度" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={1}>正常</option><option value={2}>2倍</option><option value={0}>关闭特效</option></select></label><label>特效表现 <select aria-label="特效表现" value={density} onChange={e=>setDensity(effectDensity(e.target.value))}><option value="full">完整</option><option value="compact">简洁</option></select></label><button aria-pressed={cinematic} onClick={()=>setCinematic(v=>!v)}>{cinematic?"镜头跟随开":"镜头跟随关"}</button><small>跟随仅聚焦可见战斗事件 · 滚轮缩放 · 双击绿格移动</small></div>}
    </div>
    <div className="map-canvas"><WebGLBattleLayer svg={svg} enabled={gpuEnabled} onStatus={setGroundStatus} layer="ground" fx={glowState}/>{event&&cinematic&&impacted&&!reduced&&heavyImpact(event)&&<div key={eventKey(event)} className="cinema-impact cinema-impact332" data-camera-impact="true" aria-hidden="true"/>}<svg ref={svg} aria-label={board.name+"六边形战场"} className="tactics-svg" viewBox={`${camera.x} ${camera.y} ${frame.w/camera.zoom} ${frame.h/camera.zoom}`} preserveAspectRatio="xMidYMid meet"
      onPointerDown={e=>{if(e.button!==0)return;drag.current={x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y,tile:target(e.target),moved:false,scale:1/(e.currentTarget.getScreenCTM()?.a||1)};e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{const d=drag.current;if(!d){const k=target(e.target);if(k!==hover){setHover(k);setHoverPoint({x:e.clientX,y:e.clientY})}return}if(Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y)>5)d.moved=true;if(d.moved){cancelTap();setHover(-1);setCamera(c=>clampCamera({...c,x:d.cx-(e.clientX-d.x)*d.scale,y:d.cy-(e.clientY-d.y)*d.scale},frame))}}}
      onPointerLeave={()=>setHover(-1)} onPointerCancel={()=>{drag.current=null;cancelTap();setHover(-1)}}
      onPointerUp={e=>{const d=drag.current;drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(d&&!d.moved){setHover(-1);const now=performance.now(),last=lastTap.current,point={x:e.clientX,y:e.clientY};cancelTap();if(quickMove&&!busy&&routes.has(d.tile)){if(last?.k===d.tile&&last.version===s.version&&now-last.at<320){quickMove(d.tile)}else{lastTap.current={k:d.tile,at:now,version:s.version};tapTimer.current=setTimeout(()=>{cancelTap();pick(d.tile,point)},320)}}else pick(d.tile,point)}}}
      onLostPointerCapture={()=>{drag.current=null}}>
      <defs><clipPath id={prefix+"hex"}><polygon points={hex}/></clipPath><pattern id={prefix+"bridge"} width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#b28f59"/><rect width="7" height="1" fill="#5b4434"/></pattern><pattern id={prefix+"grass-detail"} width="25" height="25" patternUnits="userSpaceOnUse"><path d="M3 4h2v4H3zm-2 2h2v2H1zm14 13h2v4h-2zm2-2h2v2h-2" fill="#d2de91" opacity=".22"/><rect x="20" y="6" width="2" height="2" fill="#1d3e34" opacity=".45"/></pattern><pattern id={prefix+"water-detail"} width="36" height="24" patternUnits="userSpaceOnUse"><path d="M3 7h12v2H3zm20 11h9v2h-9z" fill="#b2e6ed" opacity=".45"/></pattern></defs>
      {board.tiles.map((t,k)=>{
        if(!onBoard(s.mapId,k))return null;
        const p=centers[k],active=actor?.pos===k,selected=k===focus,move=routes.get(k),attack=attackHint(s,k),skill=rangeLevel>=0?castTargets.includes(k):showSkill&&skillHint(s,k),h=s.holes.find(z=>z.pos===k),u=visibleUnit(s,k);
        const coast=mode==="art"?shoreEdges(t,tileLookup):[],core=t.zone&&t.q===0&&t.r===0;
        const fill=tileColor[t.terrain]||"#48584b",f=getFeature(s,k),fname=f?(f.kind==="wall"&&!f.hp?"碎石":featureInfo[f.kind].name):"";
        return <g key={k} transform={`translate(${p.x} ${p.y})`} className="map-cell" data-cell={k}>
          <polygon points={hex} fill={fill} stroke={mode==="art"?"#293a2b":"#101d25"} strokeWidth={mode==="art"?1.3:2}/>
          {mode==="art"&&<g clipPath={`url(#${prefix}hex)`} pointerEvents="none">
            <TerrainArt terrain={t.terrain} variant={tileVariant(t.q,t.r)} theme={theme}/>
          
          </g>}
          {mode==="art"&&<g pointerEvents="none" clipPath={`url(#${prefix}hex)`}>
            {coast.map(i=><g key={i} data-shore-edge={i}><path d={edgePath(i,.96)} stroke="#353f36" strokeWidth="5" opacity=".65"/><path d={edgePath(i,.83)} stroke="#b0b998" strokeWidth="1.4" strokeDasharray="9 3 4 5" opacity=".78"/></g>)}
            {ambient&&t.terrain==="深水"&&<polygon points={hex} fill={`url(#${prefix}water-detail)`} className="water-shimmer env-water" opacity=".28"/>}
            {ambient&&t.terrain==="草丛"&&<g className="env-grass-sway" opacity=".55"><path d="M-18 13h2v-5h2v5h2v-3h2v7h-8zM14 -9h2v-5h2v5h2v-3h2v7h-8z" fill="#b7c384"/></g>}
          </g>}
          {t.zone&&<g pointerEvents="none" data-altar-cell={core?"core":"ring"}>
            <polygon points={hex} fill="#e4b751" fillOpacity=".12" stroke="#dabc72" strokeWidth="1.8"/>
            {mode==="art"&&<ObjectArt kind={core?"altarCore":"altar"} size={core?52:38} x={core?-26:-19} y={core?-30:-21}/>}
            {mode==="art"&&ambient&&!reduced&&core&&<FeatureGlow346 kind="altar"/>}
            {ambient&&<g className="altar-glow env-altar" style={{animationDelay:(tileVariant(t.q,t.r)*.17)+"s"}}><circle r={core?24:16} fill="none" stroke="#ffe5a4" strokeWidth={core?2:1.4} strokeDasharray="5 4"/>{core&&<><path d="M0 -30V-22M-24 0H-18M24 0H18M0 22V28" stroke="#fff0bd" strokeWidth="2"/><rect x="-2" y="-34" width="4" height="4" fill="#fff0bd" className="env-beacon"/></>}</g>}
          </g>}
          {s.zones?.filter(z=>z.cells.includes(k)).map(z=><polygon key={z.kind+z.side} points={hex} fill={z.kind==="fire"?"#df751f":z.kind==="wood"?"#74d783":z.kind==="ice"?"#8fe7ff":z.kind==="ball"?"#e175fc":"#ae89ed"} fillOpacity=".2" stroke={z.kind==="fire"?"#ffb14b":z.kind==="wood"?"#8be891":z.kind==="ice"?"#afeaff":z.kind==="ball"?"#f9abff":"#cba8fc"} strokeWidth="2" strokeDasharray="4 4"/>)}
          {previewCells.includes(k)&&<polygon data-ball-preview={k} points={hex} fill="#ce69f2" fillOpacity=".30" stroke="#f4c4ff" strokeWidth="3" strokeDasharray="7 4"/>}
          {s.scan?.includes(k)&&<polygon points={hex} fill="#72e5ff" fillOpacity=".25"/>}
          {t.spawn&&<polygon points={hex} fill={team[t.spawn==="blue"?1:2]} fillOpacity=".12" stroke={team[t.spawn==="blue"?1:2]} strokeWidth="2" strokeDasharray="5 3"/>}
          <g className="cell-hit" data-cell={k} role="button" tabIndex={0} aria-label={`${t.terrain} ${t.q},${t.r}${fname?" "+fname:""}${u?" "+roster[u.id].name:""}`} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();const b=e.currentTarget.getBoundingClientRect();pick(k,{x:b.x+b.width/2,y:b.y+b.height/2})}}}>
            <polygon points={hex} fill="transparent" pointerEvents="all"/>
            {move&&<polygon data-move-ap={move.ap} data-move-steps={move.steps} points={hex} transform={mode==="art"?"scale(.90)":undefined} fill="#99ffe2" fillOpacity={mode==="art"?".085":".16"} stroke={mode==="art"?"#9ad8c2":"#82efcc"} strokeWidth={mode==="art"?"1.45":"2"} strokeDasharray={mode==="art"?"5 3":undefined} pointerEvents="none"/>}
          </g>
          {attack&&<polygon points={hex} fill="#fd4c65" fillOpacity=".25" stroke="#ff8c80" strokeWidth="3"/>}
          {postAttacks.includes(k)&&<polygon data-post-attack={k} points={hex} fill="none" stroke="#ffb06b" strokeWidth="3" strokeDasharray="3 5"/>}{postSkills.includes(k)&&<polygon data-post-skill={k} points={hex} fill="#cb98ff" fillOpacity=".16" stroke="#e1bdff" strokeWidth="2" strokeDasharray="2 5"/>}{skill&&<polygon data-cast-target={k} points={hex} fill="#bf8dff" fillOpacity=".24" stroke="#dfb3ff" strokeWidth="2.8" strokeDasharray="5 3"/>}
          {f&&<g pointerEvents="none">
            <g opacity={f.kind==="spring"&&(f.readyRound??1)>s.round ? .65 : 1}><ObjectArt kind={f.kind==="wall"?wallArt(f.hp??0,f.maxHP??24):f.kind}/></g>
            {mode==="art"&&ambient&&!reduced&&(f.kind==="portal"||f.kind==="spring"&&(f.readyRound??1)<=s.round)&&<FeatureGlow346 kind={f.kind}/>}
            {f.kind==="portal"&&ambience&&<g className="portal-ready" data-feature-state="portal"><ellipse cy="10" rx="23" ry="12" fill="none" stroke="#a5fff1" strokeWidth="2" strokeDasharray="5 5"/><path d="M-8 -7V-20M8 -7V-20M0 -5V-25" stroke="#a5fff1" strokeWidth="1.5" strokeDasharray="3 5" className="env-portal-flow"/></g>}{f.kind==="trap"&&<g data-feature-state="trap"><path d="M-28 -21L-18 -21 -23 -11Z M18 -21H28L23 -11Z" fill="#ffb16e" stroke="#422a23" strokeWidth="1.2"/></g>}{f.kind==="spring"&&<g data-feature-state={(f.readyRound??1)>s.round?"cooldown":"ready"}>{ambience&&(f.readyRound??1)<=s.round&&<g className="env-spring"><path d="M-10 1L-5 -7M10 1L5 -7M0 -1V-11" stroke="#b1ffc8" strokeWidth="2" strokeDasharray="2 4"/></g>}<circle cx="21" cy="-20" r="8" fill={(f.readyRound??1)>s.round?"#526b6d":"#267f61"} stroke="#b1ffc8" strokeWidth="1.5"/><path d="M17 -20H25M21 -24V-16" stroke="#dcffe5" strokeWidth="2"/></g>}{f.kind==="wall"&&!!f.hp&&<><rect x="-17" y="18" width="34" height="5" fill="#172026"/><rect x="-16" y="19" width={32*Math.min(1,f.hp/(f.maxHP??24))} height="3" fill="#e0b57a"/><text y="-25" textAnchor="middle" fill="#fff3ca" className="map-tile-label" fontSize="11">{f.hp}</text></>}
            {f.kind==="spring"&&(f.readyRound??1)>s.round&&<text y="-25" textAnchor="middle" className="map-tile-label" fill="#a9dfdb" fontSize="12">{f.readyRound!-s.round}轮</text>}
            {mode==="tactical"&&!u&&<text y="29" textAnchor="middle" className="map-tile-label" fontSize="11" fill="#fff3ca">{fname}</text>}
          </g>}
          {selected||active?<polygon data-selection-ring={selected?"selected":"active"} points={hex} transform="scale(.93)" fill="none" stroke={selected?"#fff3c0":"#e5b74b"} strokeWidth="2.2" pointerEvents="none"/>:null}
          <polygon className="cell-keyboard-ring" points={hex} transform="scale(.88)" fill="none" stroke="#fff4c4" strokeWidth="2" strokeDasharray="4 3" pointerEvents="none"/>
          {!u&&!f&&<text className="map-tile-label" x="0" y="5" textAnchor="middle" fill="#f7ebd7" fontSize="16" fontWeight="bold">{h?h.done?"洞":"建":t.zone?(mode==="tactical"?"✦":""):t.spawn?"营":mode==="tactical"?t.terrain:""}</text>}
          {move&&!u&&!f&&<text className="map-tile-label" textAnchor="middle" y="23" fontSize="11" fill="#e4ffe8">{move.ap} AP</text>}
        </g>;
      })}
      {selectedFeature?.kind==="portal"&&selectedFeature.link!==undefined&&<g pointerEvents="none"><line x1={centers[focus].x} y1={centers[focus].y} x2={centers[selectedFeature.link].x} y2={centers[selectedFeature.link].y} stroke="#9fffee" strokeWidth="4" strokeDasharray="10 8" opacity=".85"/></g>}
      {legalMove&&<TileRoute from={actor!.pos} route={legalMove}/>}
      {s.units.filter(u=>!u.under&&centers[u.pos]).map(u=>{
        // The snapshot already contains the destination. Keep the visible target
        // at the departure hex until the following route animation takes over.
        const held=animated&&event?.kind==="strike"&&event.strike==="opportunity"&&!event.lethal&&event.target===u.id&&event.to!==undefined&&!!centers[event.to];
        const p=held?centers[event!.to!]:centers[u.pos],hero=unitStats(u),badges=statusBadges(u,board.tiles[u.pos].terrain);
        const cast=event?.kind==="skill"&&event.actor===u.id&&event.from===u.pos,
          hit=impacted&&event?.kind==="strike"&&event.target===u.id&&(held||event.to===u.pos),
          attack=event?.kind==="strike"&&event.actor===u.id&&event.from===u.pos,
          lunge=attack&&hero.rng<=1&&event?.to!==undefined&&!!centers[event.to],
          dest=event?.to===undefined?undefined:centers[event.to],source=event?.from===undefined?undefined:centers[event.from],
          moving=event?.kind==="move"&&event.actor===u.id&&!!source&&!!dest&&animated;
        const motionEvent=(s.events||[]).slice().reverse().find(e=>(!event||e.revision<event.revision||e.revision===event.revision&&e.sequence<=event.sequence)&&e.actor===u.id&&e.from!==undefined&&e.to!==undefined&&e.from!==e.to&&["move","strike","skill"].includes(e.kind)),motionFrom=motionEvent?.from===undefined?undefined:centers[motionEvent.from],motionTo=motionEvent?.to===undefined?undefined:centers[motionEvent.to];
        const fallback=motionFrom&&motionTo?facing(motionTo.x-motionFrom.x,motionTo.y-motionFrom.y):u.side===1?6:2;
        const direction=hit&&source?facing(source.x-p.x,source.y-p.y,fallback):(moving||attack||cast)&&source&&dest?facing(dest.x-source.x,dest.y-source.y,fallback):fallback;
        const pose=moving?"walk":hit?"hurt":attack?"attack":cast?"cast":ambient?"idle":"still";
        const color=themeColor(u.id);
        const renderHero=(dir:number)=><>
          {speed>0&&density==="full"&&<StatusAura unit={u}/>}
          <ellipse cy="11" rx="20" ry="8" fill="#111c26" stroke={team[u.side]} strokeWidth="3"/>
          {cast&&<g pointerEvents="none" className="hero-cast-aura" data-caster-aura={u.id}><ellipse cy="11" rx="23" ry="10" fill={color} fillOpacity=".22" stroke={color} strokeWidth="2" strokeDasharray="4 3"/><path d="M-18 8L0 -3 18 8 0 19Z" stroke={color} strokeWidth="1.6" fill="none"/></g>}
          <g className={hit?"map-hit":lunge?"hero-lunge":attack?"hero-recoil":cast?"hero-cast":ambient?"hero-idle":""} key={hit||attack||cast?eventKey(event!):moving?eventKey(event!):"idle"} style={dest&&attack?({"--hit-x":Math.max(-18,Math.min(18,(dest.x-p.x)*.27))+"px","--hit-y":Math.max(-13,Math.min(13,(dest.y-p.y)*.27))+"px"} as React.CSSProperties):undefined}><Sprite id={u.id} direction={dir} pose={pose} speed={speed} staggerIdle/></g>
          <UnitAdornment378 id={u.id} name={hero.name.split("·")[0]} hp={u.hp} maxHP={hero.hp} shield={totalShield(u)} side={u.side} color={team[u.side]} active={u.id===s.actor}/>
          {badges.length>0&&<g pointerEvents="none" aria-label={badges.map(b=>b.label).join(" · ")} data-status-badges={u.id}><title>{badges.map(b=>b.label).join(" · ")}</title>{badges.slice(0,4).map((b,i)=><g key={b.label} transform={`translate(${(i-(Math.min(4,badges.length)-1)/2)*14} -55)`}><rect x="-6.5" y="-6.5" width="13" height="13" rx="2" fill="#1c2630" stroke={b.color}/><text textAnchor="middle" y="3.2" fontSize="9" fontWeight="bold" fill={b.color}>{b.glyph}</text></g>)}{badges.length>4&&<text x="32" y="-52" fill="#fff5de" className="map-unit-label" fontSize="9">+{badges.length-4}</text>}</g>}
          {focus===u.pos&&<g data-target-lock={u.id} pointerEvents="none" stroke="#ffe9ae" strokeWidth="2.8" fill="none"><path d="M-29 -28V-36H-19M19 -36H29V-28M-29 16V24H-19M19 24H29V16"/></g>}
        </>;
        return <g key={u.id} data-cell={u.pos} data-hero={u.id} className="map-hero" style={{transform:`translate(${p.x}px,${p.y}px)`,transition:moving||held?"none":undefined,pointerEvents:moving||held?"none":undefined}}><g key={moving?eventKey(event!):"settled"} data-moving-unit={moving?u.id:undefined} style={moving?{pointerEvents:"none"}:undefined}>
        {moving&&routePoints&&routePoints.length>1?<RouteMotion points={routePoints} anchor={p} speed={speed}>{renderHero}</RouteMotion>:<>{moving&&source&&dest&&<animateTransform attributeName="transform" type="translate" from={`${source.x-p.x} ${source.y-p.y}`} to={`${dest.x-p.x} ${dest.y-p.y}`} dur={.26/Math.max(1,speed)+"s"} fill="freeze"/>}{renderHero(direction)}</>}
        </g></g>;
      })}
      {event?.kind==="skill"&&event.skyfireCell!==undefined&&animated?<LiveSkyfire key={eventKey(event)} k={event.skyfireCell} speed={speed} mapId={s.mapId} compact={density==="compact"}/>:event&&<BattleEffect key={eventKey(event)} e={event} animateMove={true} speed={speed} route={cue?.path} impacted={impacted} compact={density==="compact"} moveUnitRendered={event.kind==="move"&&s.units.some(u=>u.id===event.actor&&!u.under&&!!centers[u.pos])}/>}
    </svg>
    <WebGLBattleLayer svg={svg} enabled={gpuEnabled} onStatus={setUnitStatus} layer="units" fx={glowState}/>
    {miniOpen&&<div className="minimap-box"><div className="minimap-title">战场概览</div>
      <svg className="minimap" viewBox={`${extent.x} ${extent.y} ${extent.w} ${extent.h}`} role="img" aria-label="战场缩略图，点击定位" onPointerDown={e=>{
        const m=e.currentTarget.getScreenCTM();if(!m)return;
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());recenter(p.x,p.y);
      }}>
        {board.tiles.map((t,k)=>onBoard(s.mapId,k)&&<polygon key={k} transform={`translate(${centers[k].x} ${centers[k].y})`} points={hex} fill={t.zone?"#d0a950":tileColor[t.terrain]} stroke="#17232a" strokeWidth="3"/>)}
        {s.units.filter(u=>u.pos>=0&&!u.under).map(u=><circle key={u.id} cx={centers[u.pos].x} cy={centers[u.pos].y} r="17" fill={team[u.side]} stroke="#111c26" strokeWidth="4"/>)}
        <rect x={camera.x} y={camera.y} width={frame.w/camera.zoom} height={frame.h/camera.zoom} fill="none" stroke="#ffeab1" strokeWidth="6" pointerEvents="none"/>
      </svg></div>}
    </div>
    {hoverReady&&hoverTile&&<div className="map-hover-popup" role="tooltip" style={{left:Math.max(8,Math.min(hoverPoint.x+16,window.innerWidth-232)),top:Math.max(8,Math.min(hoverPoint.y+18,window.innerHeight-126))}}>
      <strong>{hoverUnit?roster[hoverUnit.id].name:hoverFeature?featureInfo[hoverFeature.kind].name:hoverTile.terrain}</strong>
      <small>{hoverTile.terrain} ({hoverTile.q}, {hoverTile.r}) · {hoverTile.ap?hoverTile.ap+" AP":"不可通行"}{hoverTile.zone?" · 祭坛":""}</small>
      {routes.has(hover)&&<small className="move-hint">{routes.get(hover)!.steps} 格 · 共 {routes.get(hover)!.ap} AP</small>}
      {hoverUnit&&<><small>HP {hoverUnit.hp}/{unitStats(hoverUnit).hp} · {hoverUnit.side===s.side?"己方":"敌方"}</small>{statusBadges(hoverUnit,hoverTile.terrain).length>0&&<small>{statusBadges(hoverUnit,hoverTile.terrain).map(b=>b.label).join(" · ")}</small>}</>}
      {hoverFeature&&<small>{featureInfo[hoverFeature.kind].description}</small>}{hoverFeature?.kind==="wall"&&<small>{hoverFeature.hp?hoverFeature.hp+" HP":"碎石 · 可通行"}</small>}
      {hoverSkill&&<small className="skill-estimate">技能直击预计 {hoverSkill.min}–{hoverSkill.max} HP</small>}
      {hoverDamage&&<small className="hover-damage">预计伤害 {hoverDamage.min}–{hoverDamage.max} HP</small>}
    </div>}
    {event&&<div className="map-event-line" aria-live="polite">{describeEvent(event)}{cue?.path&&cue.path.length>2&&<small> · {cue.path.length-1} 格</small>}{queued>0&&<small> · 后续 {queued} 项</small>}</div>}
    {busy&&<small className="sync-status">同步行动中…</small>}
  </div>
}
