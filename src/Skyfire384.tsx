import React,{useEffect,useState} from "react";
import {allCenters} from "./battleMapMath";
import {mapDef,type MapId} from "./mapFeatures";
import {distance} from "./hex";

const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const glyph="M0 -32L32 -18V18L0 32L-32 18V-18Z";
// Hand-drawn layered pixel sprites. Local Y is the falling direction.
const comet=<g shapeRendering="crispEdges">
 <path fill="#b62717" d="M-14 2V-20H-10V-44H-7V-32H-4V-70H0V-92H3V-55H6V-36H10V-51H13V-17H16V5H11V11H5V15H-6V11H-11V6H-14Z"/>
 <path fill="#ff6915" d="M-12 4V-12H-9V-29H-6V-21H-3V-48H0V-72H2V-37H5V-20H9V-30H11V-9H14V3H10V9H5V12H-6V9H-10V4Z"/>
 <path fill="#ffd23d" d="M-9 3V-12H-5V-8H-3V-28H0V-42H2V-17H5V-7H8V-14H10V4H6V8H-5V5Z"/>
 <path fill="#fffad0" d="M-6 1V-6H-2V-17H1V-8H4V-3H7V3H3V6H-3V3Z"/>
</g>;
const wing=<g shapeRendering="crispEdges"><path fill="#dc3c17" d="M0 0H12V-10H24V-19H38V-25H54V-33H68V-40H84V-48H96V-34H88V-26H74V-17H83V-11H76V-5H58V2H67V8H56V14H30V20H13Z"/>
<path fill="#ff9515" d="M0 0H17V-7H26V-14H40V-21H57V-29H72V-35H85V-30H77V-24H65V-17H51V-11H70V-7H56V-2H38V4H49V9H20V13H8Z"/>
<path fill="#fff199" d="M0 0H21V-5H33V-11H48V-15H56V-11H42V-4H30V2H15V8H5Z"/></g>;
export function Skyfire({k,age,mapId="arena5",compact=false}:{k:number;age:number;mapId?:MapId;compact?:boolean}){
 const p=allCenters[k];if(!p||age<0||age>=1200)return null;
 const u=clamp((age-590)/610);
 return <g pointerEvents="none" data-skyfire="384" transform={`translate(${p.x} ${p.y})`}>
 {mapDef(mapId).tiles.map((_,j)=>{
 if(distance(k,j)>1)return null;
 const x=allCenters[j].x-p.x,y=allCenters[j].y-p.y,core=k===j;
 const t=age-(core?590:510+j%5*36),fall=clamp(1+t/350),f=clamp(t/480);
 return <g key={j} transform={`translate(${x} ${y})`}>
 <path d={glyph} fill={t<0?"#ff611a44":"#ff9a29aa"} stroke="#ffd467" strokeWidth={core?3:1.4} opacity={clamp(age/160)*(1-f)}/>
 {t<0&&fall>0&&(!compact||core)&&<g transform={`translate(${-116*(1-fall)} ${-244*(1-fall)}) rotate(-25) scale(${core?1.24:.68})`} opacity={clamp(fall*5)}>{comet}</g>}
 {t>=0&&f<1&&<g opacity={1-f}>
 <ellipse rx={8+26*f} ry={5+18*f} stroke="#ffdf7a" strokeWidth="3" fill="#f24c1955"/>
 <g transform={`scale(${.62-f*.35} ${.34+Math.sin(f*3)*.26})`}>{comet}</g>
 </g>}</g>})}
 {u>0&&<g opacity={clamp(1.6-1.6*u)}>
 <ellipse rx={26+105*u} ry={16+63*u} fill="none" stroke="#fff3af" strokeWidth={5*(1-u)}/>
 {!compact&&[-1,1].map(s=><g key={s} transform={`translate(0 ${-12-u*48}) scale(${s*clamp(u*6)} ${clamp(u*6)}) rotate(${12-u*42})`}>{wing}</g>)}
 {Array.from({length:compact?9:34},(_,i)=><rect key={i} fill={i%2?"#fff7b0":"#ff7a16"} x={Math.sin(i*13)*(20+u*(55+i*2))} y={-u*(40+i%7*24)+u*u*75} width="3" height={3+i%6}/>)}
 </g>}</g>
}
export function LiveSkyfire({k,speed,mapId,compact}:{k:number;speed:number;mapId:MapId;compact:boolean}){
 const [age,set]=useState(0);
 useEffect(()=>{const start=performance.now(),timer=setInterval(()=>set((performance.now()-start)*speed),32);return()=>clearInterval(timer)},[speed]);
 return <Skyfire k={k} age={age} mapId={mapId} compact={compact}/>;
}
