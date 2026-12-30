// Cosmetic sequencing of the already visibility-filtered journal. No new events are synthesized.
import {eventKey,type BattleEvent} from "./battleEvents.js";
import {playbackMs,eventFacing} from "./animation328.js";
import {extendedTiles} from "./mapFeatures.js";
export type Cue={event:BattleEvent;path?:number[]};
const tile=(k:number|undefined)=>k===undefined?undefined:extendedTiles[k];
function adjacent(a:number|undefined,b:number|undefined){
 const x=tile(a),y=tile(b);if(!x||!y)return false;
 const q=x.q-y.q,r=x.r-y.r;return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))===1;
}
export function cuesFor(events:readonly BattleEvent[]):Cue[]{
 const out:Cue[]=[];
 for(const e of events){
  const last=out.at(-1);
  // Require adjacent, contiguous and same revision + actor. Never bridge hidden movement,
  // a trap, counterattack, portal, forced nonadjacent displacement, or a different action.
  if(e.kind==="move"&&e.actor!==undefined&&adjacent(e.from,e.to)){
   const prev=last?.event;
   if(last?.path&&prev?.actor===e.actor&&prev.revision===e.revision&&prev.sequence+last.path.length-1===e.sequence&&last.path.at(-1)===e.from){
    last.path.push(e.to!);continue;
   }
   out.push({event:e,path:[e.from!,e.to!]});
  }else out.push({event:e});
 }
 return out;
}
export const cueKey=(c:Cue)=>eventKey(c.event);
export const routeStepMs=180;
export const routeDuration=(path:readonly number[])=>Math.max(1,path.length-1)*routeStepMs;
export function cueDuration(c:Cue,delay=0){return c.event.kind==="skill"&&c.event.skyfireCell!==undefined?1200:c.path?routeDuration(c.path):delay+(c.event.kind==="strike"&&c.event.strike==="opportunity"&&!c.event.lethal?155:playbackMs(c.event))}
export const impactDelay=(e:BattleEvent,ranged:boolean)=>e.kind!=="strike"||e.from===undefined||e.to===undefined||e.actor===undefined||e.from===e.to?0:ranged?220:145;
export function appendCues(old:readonly Cue[],incoming:readonly BattleEvent[],limit=24){
 const added=cuesFor(incoming);if(!old.length)return added.slice(-limit);
 // Keep the currently playing cue stable even when a burst fills the bounded queue.
 return [old[0],...(limit>1?[...old.slice(1),...added].slice(-(limit-1)):[])];
}
export type Point={x:number;y:number};
export function routeSample(points:readonly Point[],ms:number){
 const n=Math.max(0,points.length-1),t=Math.max(0,Math.min(n,ms/routeStepMs)),i=Math.max(0,Math.min(n-1,Math.floor(t)));
 const a=points[i]??{x:0,y:0},b=points[i+1]??a,f=n?t-i:0;
 return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,direction:eventFacing(a,b,0),segment:i};
}
export const effectDensity=(x:unknown):"full"|"compact"=>x==="compact"?"compact":"full";
export function visualStatus(u:{bleed?:number;burn?:number;stun?:number;root?:number;guard?:boolean;shield?:number;wards?:{amount:number}[];slow?:number;slows?:{amount:number}[];hot?:number;rage?:number}){
 return [u.bleed?"bleed":null,u.burn?"burn":null,u.stun?"stun":null,u.root?"root":null,((u.shield??0)+(u.wards??[]).reduce((a,w)=>a+w.amount,0)>0)?"shield":null,(u.slow??0)>0||(u.slows??[]).some(s=>s.amount>0)?"slow":null,u.hot?"heal":null,u.rage?"rage":null].filter((k):k is string=>!!k);
}
