import React,{useEffect,useState} from "react";
import {routeSample,routeDuration,visualStatus,type Point} from "./combatVisual332";
import {themeColor} from "./animation328";
import {skillTheme} from "./skillPresentation";
export function RouteMotion({points,anchor,speed,children}:{points:Point[];anchor:Point;speed:number;children:(direction:number)=>React.ReactNode}){
 const [ms,M]=useState(0);
 useEffect(()=>{const t=performance.now(),timer=setInterval(()=>{const elapsed=(performance.now()-t)*Math.max(1,speed);M(Math.min(routeDuration(points),elapsed));if(elapsed>=routeDuration(points))clearInterval(timer)},25);return()=>clearInterval(timer)},[speed,points.map(p=>p.x+","+p.y).join(";")]);
 const sample=routeSample(points,ms);
 return <g data-walk-segment={sample.segment} data-walk-dir={sample.direction} transform={`translate(${sample.x-anchor.x} ${sample.y-anchor.y})`} pointerEvents="none">{children(sample.direction)}</g>
}
const colors:Record<string,string>={bleed:"#f89291",burn:"#ffb456",stun:"#e9d0ff",root:"#a7e18b",shield:"#9ae7ff",slow:"#b4b7ff",heal:"#aeffba",rage:"#ff9b77"};
// Read only the visible unit's current public statuses, never the concealed units.
export function StatusAura({unit}:{unit:Parameters<typeof visualStatus>[0]}){
 const styles=visualStatus(unit);
 return <g className="status-aura332" pointerEvents="none" aria-hidden="true">{styles.slice(0,4).map((k,i)=><g key={k} data-status-aura={k} fill={colors[k]} stroke={colors[k]} strokeWidth="1.7">
 {k==="bleed"?<path d="M-23 -11h4v4h3v4h-3v4h-4v-4h-3v-4h3Z" className="status-drift332"/>:k==="burn"?<path d="M19 10V0h3v-7h3v5h3v12Z" className="status-flicker332"/>:k==="stun"?<g transform="translate(0 -39)" className="status-flicker332"><path d="M-17 0h8m-4-4v8M9 0h8m-4-4v8"/></g>:k==="root"?<path d="M-24 14l10-8 8 5 6-8 7 8 8-4 9 7" fill="none"/>:k==="shield"?<ellipse cy="11" rx="26" ry="11" strokeDasharray="4 4" fill="none" opacity=".8"/>:k==="slow"?<path d="M-22 12l6 5 6-5m20 0l6 5 6-5" fill="none"/>:k==="heal"?<path d="M20 -18h4v5h5v4h-5v5h-4v-5h-5v-4h5Z" className="status-drift332"/>:<ellipse cy="8" rx={24+i} ry="12" strokeDasharray="2 7" fill="none" className="status-flicker332"/>}
 </g>)}</g>
}
const motifs=["shield","bone","arrow","orbit","stone","claw","leaf","wave","claw","prism","shadow","flame","gear"];
export function HeroSkillAccent({id,level}:{id:number;level?:number}){
 const color=themeColor(id),motif=motifs[id]??"prism",count=level===8?12:8;
 return <g pointerEvents="none" data-skill-accent={skillTheme(id)} className="skill-accent332">
 {Array.from({length:count},(_,i)=>{const a=i*360/count;return <g key={i} transform={`rotate(${a}) translate(0 -${level===8?43:34})`} fill={color} stroke={color} strokeWidth="1.4">{motif==="shield"||motif==="prism"?<path d="M-4 -5H4V1L0 6 -4 1Z" fillOpacity=".7"/>:motif==="bone"?<path d="M-5 -3h3v2h4v-2h3v6H2V1h-4v2h-3Z"/>:motif==="arrow"||motif==="claw"||motif==="shadow"?<path d="M-5 6L0 -7 5 6 0 3Z"/>:motif==="orbit"?<circle r="3.5" fill="none"/>:motif==="stone"||motif==="gear"?<rect x="-4" y="-4" width="8" height="8" fillOpacity=".65"/>:motif==="leaf"?<path d="M0 -7L6 0 0 7 -6 0Z" fillOpacity=".75"/>:motif==="wave"?<path d="M-6 4L0 -4 6 4" fill="none"/>:<path d="M-4 6V-1H-1V-7H2V-2H5V6Z"/>}</g>})}
 {level===8&&<circle r="48" fill="none" stroke={color} strokeWidth="2" strokeDasharray="10 6" className="skill-ultimate332"/>}
 </g>
}
export function ImpactBurst({color,heavy=false}:{color:string;heavy?:boolean}){
 return <g className="impact-burst332" data-impact-burst={heavy?"heavy":"normal"} fill="none" stroke={color} pointerEvents="none"><circle r={heavy?35:24} strokeWidth={heavy?3:2} strokeDasharray="7 4"/><circle r={heavy?23:13} strokeWidth="2"/>{Array.from({length:heavy?12:6},(_,i)=><g key={i} transform={`rotate(${i*360/(heavy?12:6)})`}><rect x="-2" y={heavy?-40:-28} width="4" height={heavy?10:7} fill={color} stroke="none"/></g>)}</g>
}
