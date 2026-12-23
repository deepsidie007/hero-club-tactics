import {roster} from "./hex.js";
import {branchNodes} from "./growth.js";
import type {BattleEvent} from "./battleEvents.js";
export const themes=["iron","bone","wind","gravity","earth","blood","leaf","water","wolf","mirror","shadow","flame","engine"] as const;
export function skillTitle(e:Pick<BattleEvent,"actor"|"push"|"skillLevel"|"skillRoute">){
 if(e.actor===undefined)return "技能";
 if(e.push)return "斥力";
 if(e.skillLevel!==undefined&&e.skillRoute!==undefined)return branchNodes[e.actor]?.find(n=>n.level===e.skillLevel&&n.route===e.skillRoute)?.name??"路线技能";
 const hero=roster[e.actor];return hero&&"core" in hero?(e.actor===3?"引力":hero.core):"技能";
}
export function skillTheme(id?:number){return id===undefined?"neutral":themes[id]??"neutral"}
