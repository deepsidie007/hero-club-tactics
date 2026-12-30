import {particle378} from "./artPolish378.js";
import type {BattleEvent} from "./battleEvents.js";
import {themeColor} from "./animation328.js";
export type Point={x:number;y:number};
export type Glow=Point&{size:number;color:[number,number,number];alpha:number;kind:0|1|2};
const hex=(s:string):[number,number,number]=>[parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255];
const palette={heal:"#8bffbd",shield:"#9adfff",portal:"#70ffe3",spring:"#baffc0",wall:"#e0b37d",trap:"#ff975b",score:"#ffe59b"};
export function eventGlows(e:BattleEvent|undefined,from:Point|undefined,to:Point|undefined,ms:number,impacted:boolean,compact:boolean):Glow[]{
 if(!e||!to||ms<0||ms>650||["move","revive","vanish","moveStop"].includes(e.kind))return [];
 if(e.kind==="strike"&&!impacted)return [];
 const t=Math.min(1,ms/650),fade=1-t;
 const color=hex(palette[e.kind as keyof typeof palette]??themeColor(e.actor??e.target));
 const center={x:to.x,y:to.y-10},heavy=e.critical||e.lethal||e.skillLevel===8;
 const out:Glow[]=[{...center,size:(heavy?108:78)*(0.65+t*.55),color,alpha:.36*fade,kind:0}];
 const n=compact?5:heavy?24:14;
 for(let i=0;i<n;i++){
  const offset=particle378(e.actor,i,n,t,e.sequence,e.kind==="skill"||e.kind==="strike"&&e.strike==="skill");
  out.push({x:center.x+offset.x,y:center.y+offset.y,size:(heavy?7:5)*(1-.4*t),color:i%3===0?[1,1,.82]:color,alpha:.85*fade,kind:1});
 }
 if(e.kind==="skill"&&from&&from!==to)out.push({x:from.x,y:from.y-10,size:54,color,alpha:.24*fade,kind:0});
 return out;
}
export function ambientGlows(tiles:(Point&{terrain:string})[],ms:number,compact:boolean):Glow[]{
 const out:Glow[]=[];for(let i=0;i<tiles.length;i++){
  const t=tiles[i];if(i%(compact?4:2))continue;
  const v=(Math.sin(ms/1200+i*1.4)+1)/2;
  if(t.terrain==="深水")out.push({x:t.x+Math.sin(ms/1600+i)*13,y:t.y+8*Math.cos(i),size:10,color:[.65,.9,1],alpha:.13+.17*v,kind:1});
  else if(t.terrain==="草丛")out.push({x:t.x+16*Math.sin(i),y:t.y-7+3*Math.sin(ms/900+i),size:5,color:[.8,.95,.42],alpha:.10+.15*v,kind:1});
  if(out.length>=72)break;
 }return out;
}
