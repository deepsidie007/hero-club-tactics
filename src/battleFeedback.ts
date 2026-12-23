import type {BattleEvent} from "./battleEvents.js";
import type {BattleView} from "./battleMapMath.js";
import {totalShield,strongestSlow} from "./status310.js";
import {conceal} from "./mapFeatures.js";
type Unit=BattleView["units"][number];
export type StatusBadge={label:string;glyph:string;color:string};
export function statusBadges(u:Unit,terrain:string):StatusBadge[]{
 const out:StatusBadge[]=[];
 const add=(condition:unknown,label:string,glyph:string,color:string)=>{if(condition)out.push({label,glyph,color})};
 add(u.stun>0,"眩晕","晕","#c3a3ff");add(u.root>0,"禁锢","缚","#a4e47e");add(u.taunt,"嘲讽","嘲","#ffbe83");
 const shield=totalShield(u);add(shield>0,"护盾 "+shield,"盾","#9ceaff");
 add(u.guard,"防御","防","#ffe6a0");add(u.bleed>0,"流血 "+u.bleed,"血","#ff8d91");add(u.burn>0,"灼烧","火","#ffac61");
 add(Math.max(u.slow,strongestSlow(u))>0,"减速","缓","#c6b3ff");add(u.rage>0,"血怒 "+u.rage,"怒","#ff9b87");
 add(u.hot>0,"持续治疗","愈","#a7ffb4");add(u.healCut||u.woundTurns>0,"重伤","伤","#ffa2bf");
 add(conceal(terrain)&&!u.exposed,"遮蔽地形","隐","#b5de9d");add(u.exposed,"暴露","显","#f4cf93");
 return out;
}
export function eventFocus(e?:BattleEvent):number|undefined{
 if(!e||!["skill","strike","wall","trap","portal","spring","score"].includes(e.kind))return;
 return e.kind==="score"?63:e.to??e.from;
}
export function heavyImpact(e?:BattleEvent){
 return !!e&&(e.kind==="strike"&&!!(e.critical||e.lethal)||e.kind==="wall"&&!!e.lethal||e.kind==="skill"&&e.skillLevel===8);
}
export function cycleTarget(cells:number[],focus:number){
 if(!cells.length)return -1;
 return cells[(cells.indexOf(focus)+1)%cells.length];
}
export function shortcutBlocked(e:Pick<KeyboardEvent,"altKey"|"ctrlKey"|"metaKey"|"repeat"|"defaultPrevented"|"target">){
 const t=e.target as HTMLElement|null;
 return e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.defaultPrevented||!!t?.closest?.("input,textarea,select,[contenteditable=true]");
}
