import {roster,help,costs,cds} from "./hex.js";
import {branchNodes,growthCosts,type HeroBuild,type Branch} from "./growth.js";
export const treeHeroIds=roster.flatMap((h,id)=>h.id==="wolf"?[]:[id]);
export type TreeProgress=Pick<HeroBuild,"level"|"route">;
export type TreeNode={key:string;level:number;name:string;desc:string;route?:0|1;ap?:number;cd?:number;range?:number;kind:"base"|"core"|"points"|"active"|"passive";companion?:boolean};
export function heroTree(id:number){
 if(!treeHeroIds.includes(id))throw Error("仅英雄拥有独立科技树");
 const h=roster[id];if(!("core" in h))throw Error("英雄数据无效");
 const trunk:TreeNode[]=[
 {key:"base",level:1,name:"普通攻击",desc:"使用英雄基础攻击与属性，遵循现有战斗规则。",ap:2,range:h.rng,kind:"base"},
 {key:"core",level:2,name:h.core,desc:help[id],ap:costs[id],cd:cds[id],kind:"core"},
 {key:"points",level:3,name:"自由属性强化",desc:"每升1级获得1自由属性点。Lv.3累计2点；既有属性上限及加点规则不变。",kind:"points"}];
 const routes=h.routes.map((r,i)=>({route:i as 0|1,name:r.name,nodes:[4,6,8].map(level=>{const n=branchNodes[id]?.find((b:Branch)=>b.route===i&&b.level===level);if(!n)throw Error("缺少天赋节点");return {key:"route"+i+"-"+level,level,name:n.name,desc:n.desc,route:i as 0|1,ap:n.ap,cd:n.cd,range:n.range,kind:n.ap?"active":"passive",companion:id===1&&i===1&&level===4} as TreeNode;})}));
 return {id,name:h.name,trunk,routes};
}
export function treeState(node:TreeNode,progress?:TreeProgress):"unlocked"|"locked"|"choice"|"other"|"preview"{
 if(!progress)return "preview";
 if(progress.level<node.level)return "locked";
 if(node.route===undefined)return "unlocked";
 if(progress.route===null)return "choice";
 return progress.route===node.route?"unlocked":"other";
}
export function growthSummary(level:number){return {level,points:level-1,cost:growthCosts[level-1]};}
