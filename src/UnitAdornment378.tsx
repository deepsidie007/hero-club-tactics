import React from "react";
import {healthPlate378} from "./artPolish378";
/** Visible unit only. SVG overlay stays identical for GPU and fallback renderers. */
export function UnitAdornment378({id,name,hp,maxHP,shield,side,color,active}:{id:number;name:string;hp:number;maxHP:number;shield:number;side:number;color:string;active:boolean}){
 const h=healthPlate378(hp,maxHP,shield);
 return <g data-unit-health={id} data-hp-band={h.band} className="unit-plate378" pointerEvents="none" aria-label={name+" "+hp+"/"+maxHP+" HP"+(shield>0?"，护盾 "+shield:"")}>
  {active&&<g data-active-marker378="true" className="turn-marker378" transform="translate(0 -43)"><path d="M-7 -5H7V-1L0 6 -7 -1Z" fill="#1b2423" stroke="#f5d68c" strokeWidth="1.5"/><path d="M-4 -3H4L0 2Z" fill="#ffe4a2"/></g>}
  <path d="M-26 16H26V30H23V33H-23V30H-26Z" fill="#141e20" fillOpacity=".92" stroke={active?"#e4c27e":"#788777"} strokeWidth=".9"/>
  <path d="M-24 18H24V24H-24Z" fill="#0d1517"/>
  <rect x="-22" y="19" width={h.width} height="4" fill={color}/>
  <rect x="-22" y="19" width={h.width} height="1" fill="#fff" opacity=".24"/>
  {[11,22,33].map(x=><rect key={x} x={-22+x} y="19" width=".75" height="4" fill="#111c26" opacity=".65"/>)}
  {h.ward>0&&<rect x="-22" y="15" width={h.wardWidth} height="2" fill="#a6efff"/>}
  {h.band==="critical"&&<path d="M-26 18h3v4h-3ZM23 18h3v4h-3Z" fill="#ffe0a1"/>}
  <path d={side===1?"M-22 26h4v4h-4Z":"M-20 25l3 3-3 3-3-3Z"} fill={color}/>
  <text x="2" y="30.2" textAnchor="middle" fontSize="9.6" fontWeight="bold" className="map-unit-label nameplate378" fill="#fff5df">{name} {hp}</text>
 </g>
}
