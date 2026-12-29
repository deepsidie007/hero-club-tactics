// Private tactical planning only. No mutations to recruitment, gear, wallets or battle.
import {unitStats,roster} from "./hex.js";
import {gearSummary,slots,isMagic,validLoadout,type Gear,type Loadout} from "./equipment.js";
import {validBuild,type HeroBuild} from "./growth.js";
import type {Format} from "./season.js";
export type TacticalHero={id:number;build:HeroBuild};
export type TacticDraft={format:Format;starters:number[];bench:number[]};
export type GearSnapshot={id:number;level:number;route:HeroBuild["route"];points:HeroBuild["points"];wolf?:HeroBuild["wolf"];gear:Partial<Record<typeof slots[number],Gear>>;medkit:boolean};
export type TacticPlan=TacticDraft&{id:string;name:string;createdAt:number;updatedAt:number;snapshot:GearSnapshot[]};
export type PlanBook={version:number;plans:TacticPlan[]};
export const emptyBook=():PlanBook=>({version:0,plans:[]});
export const PLAN_LIMIT=12;
export const validFormat=(v:unknown):v is Format=>v===1||v===3||v===5;
const fail=(s:string):never=>{throw Error(s)};
const name=(id:number)=>roster[id]?.name??"英雄 "+id;
export const validPlanId=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
export function snapshot(h:TacticalHero):GearSnapshot{
 const b=h.build,g=b.equipment;
 return {id:h.id,level:b.level,route:b.route,points:{...b.points},...(b.wolf?{wolf:{...b.wolf}}:{}),gear:Object.fromEntries(slots.flatMap(s=>{const v=g?.items[s];return v?[[s,{name:v.name,level:v.level,unlocked:v.unlocked,...(v.mod?{mod:v.mod}:{})}]]:[]})),medkit:!!g?.medkit};
}
// Use fixed fields and slot order, never JSON property insertion order from database.
const stamp=(s:GearSnapshot)=>JSON.stringify([s.level,s.route,["hp","atk","matk","def","mdef"].map(k=>s.points[k as keyof typeof s.points]),s.wolf?["hp","atk","matk","def","mdef"].map(k=>s.wolf![k as keyof typeof s.points]):null,slots.map(k=>{const g=s.gear[k];return g?[g.name,g.level,g.unlocked,g.mod??null]:null}),s.medkit]);
export function selectionIssues(d:TacticDraft,own:TacticalHero[]){
 const problems:string[]=[];
 if(!validFormat(d.format)||!Array.isArray(d.starters)||!Array.isArray(d.bench))return ["赛制或阵容格式无效"];
 const ids=[...d.starters,...d.bench];
 if(d.starters.length!==d.format)problems.push("首发需要 "+d.format+" 名英雄");
 if(d.bench.length>(d.format===1?0:2))problems.push("替补人数超限");
 if(new Set(ids).size!==ids.length)problems.push("首发与替补不能重复");
 for(const id of new Set(ids)){const h=own.find(h=>h.id===id);if(!Number.isInteger(id)||!h||id===8)problems.push(name(id)+" 不再属于本队");else if(!validBuild(id,h.build))problems.push(name(id)+" 当前培养或装备不合法");}
 return problems;
}
export function inspectPlan(p:TacticPlan,own:TacticalHero[]){
 const issues=selectionIssues(p,own),changed=p.snapshot.filter(s=>{const h=own.find(h=>h.id===s.id);return h&&stamp(snapshot(h))!==stamp(s)}).map(s=>s.id);
 return {issues,changed};
}
export function gearConflicts(d:TacticDraft,own:TacticalHero[]){
 const names=new Map<string,number[]>();for(const id of new Set([...d.starters,...d.bench])){const h=own.find(h=>h.id===id);for(const g of Object.values(h?.build.equipment?.items??{}))if(g){const list=names.get(g.name)??[];list.push(id);names.set(g.name,list);}}
 return [...names].filter(([,ids])=>ids.length>1).map(([name,heroes])=>({name,heroes}));
}
export function editBook(original:PlanBook,body:unknown,own:TacticalHero[],now:number,newId:()=>string):PlanBook{
 if(!body||typeof body!=="object"||Array.isArray(body))return fail("请求无效");const b=body as Record<string,unknown>;
 if(b.version!==original.version)return fail("战术方案已更新，请刷新后重试");
 const state=structuredClone(original);
 if(b.action==="delete"){
  if(Object.keys(b).some(k=>!["action","version","id"].includes(k))||!validPlanId(b.id))return fail("方案编号无效");const idx=state.plans.findIndex(p=>p.id===b.id);if(idx<0)return fail("方案不存在");state.plans.splice(idx,1);
 }else if(b.action==="save"){
  if(Object.keys(b).some(k=>!["action","version","id","name","format","starters","bench"].includes(k)))return fail("方案只接受阵容，不接受客户端装备或属性");
  if(!validFormat(b.format)||!Array.isArray(b.starters)||!Array.isArray(b.bench)||typeof b.name!=="string")return fail("方案格式无效");
  const name=b.name.trim();if(!name||name.length>30||/[\x00-\x1f\x7f]/.test(name))return fail("名称须为1–30字符");
  const draft:TacticDraft={format:b.format,starters:b.starters,bench:b.bench};const problems=selectionIssues(draft,own);if(problems.length)return fail(problems.join("；"));
  if(b.id!==undefined&&!validPlanId(b.id))return fail("方案编号无效");
  const idx=b.id===undefined?-1:state.plans.findIndex(p=>p.id===b.id);if(b.id!==undefined&&idx<0)return fail("方案不存在");
  if(state.plans.some((p,i)=>i!==idx&&p.format===draft.format&&p.name===name))return fail("同赛制已存在同名方案");
  if(idx<0&&state.plans.length>=PLAN_LIMIT)return fail("最多保存 "+PLAN_LIMIT+" 套方案");
  const plan:TacticPlan={...draft,starters:[...draft.starters],bench:[...draft.bench],name,id:idx<0?newId():state.plans[idx].id,createdAt:idx<0?now:state.plans[idx].createdAt,updatedAt:now,snapshot:[...draft.starters,...draft.bench].map(id=>snapshot(own.find(h=>h.id===id)!))};
  if(idx<0)state.plans.push(plan);else state.plans[idx]=plan;
 }else return fail("无效操作");
 state.version++;return state;
}
export const roles:Record<number,string>={0:"前排控制",1:"召唤压制",2:"远程游击",3:"位移控制",4:"近战突袭",5:"持续输出",6:"治疗前排",7:"控制治疗",9:"魔法防护",10:"突进刺客",11:"范围法术",12:"阵地工程"};
const front=[0,5,6,9],heal=[6,7],control=[0,3,7,12];
export function analyzeTactics(d:TacticDraft,own:TacticalHero[]){
 const selected=d.starters.flatMap(id=>{const h=own.find(x=>x.id===id);return h?[h]:[]});
 const stats=selected.map(h=>({...h,stats:unitStats(h),score:gearSummary(h.id,h.build.equipment).score}));
 const total=(field:"hp"|"ap"|"mov"|"spd")=>stats.reduce((n,h)=>n+h.stats[field],0);
 const melee=stats.filter(h=>h.stats.rng===1).length,magic=stats.filter(h=>isMagic(h.id)).length;
 const coverage={front:stats.filter(h=>front.includes(h.id)).length,heal:stats.filter(h=>heal.includes(h.id)).length,control:stats.filter(h=>control.includes(h.id)).length,melee,ranged:stats.length-melee,magic,physical:stats.length-magic};
 const tips:string[]=[];
 if(d.format!==1&&stats.length){if(!coverage.front)tips.push("没有典型前排，优先考虑祭坛承压和撤离路线。");if(!coverage.heal)tips.push("未选典型治疗英雄，注意持续减员风险。");if(!coverage.control)tips.push("缺少典型控制位，争夺祭坛时注意敌方位移。");}
 if(stats.length&&coverage.ranged===0)tips.push("首发均为近战，面对远程牵制时注意地形与接敌路线。");
 if(stats.length&&coverage.magic===0)tips.push("首发主要使用物理普攻，遇高物防时留意法术或穿透手段。");
 if(stats.length&&coverage.physical===0)tips.push("首发主要使用法术普攻，遇魔法防护时注意输出方式。");
 if(stats.some(h=>h.id===1))tips.push("闻骨可召唤骸骨狼；伙伴不占首发名额，未计入下方基础数值合计。");
 if(stats.some(h=>h.id===9))tips.push("御魔镜盾适合观察对手法术威胁；不能据职业推定稳赢。");
 const speed=stats.slice().sort((a,b)=>b.stats.spd-a.stats.spd||a.id-b.id);
 return {stats,speed,total:{hp:total("hp"),ap:total("ap"),mov:total("mov"),gear:stats.reduce((n,h)=>n+h.score,0)},coverage,tips,conflicts:gearConflicts(d,own)};
}
export type WarehouseItem={id:string;name:string;unlocked:number;mod?:Gear["mod"];listing?:string|null;deal_locked?:boolean;equipped_hero?:number|null};
export function suggestWarehouse(h:TacticalHero,items:WarehouseItem[]){
 const base=h.build.equipment??{items:{}},st=unitStats(h),result:{name:string;slot:string;score:number;main:number;hp:number;mov:number;spd:number;level:number}[]=[];
 for(const slot of slots)for(const i of items){
  if(i.listing||i.deal_locked||i.equipped_hero!=null||base.items[slot]?.name===i.name)continue;
  const l:Loadout={...base,items:{...base.items,[slot]:{name:i.name,unlocked:i.unlocked,level:i.unlocked,...(i.mod?{mod:i.mod}:{})}}};
  if(!validLoadout(h.id,l))continue;
  const next=unitStats({id:h.id,build:{...h.build,equipment:l}}),main=(isMagic(h.id)?next.matk-st.matk:next.atk-st.atk);
  const delta={name:i.name,slot,score:gearSummary(h.id,l).score,main,hp:next.hp-st.hp,mov:next.mov-st.mov,spd:next.spd-st.spd,level:i.unlocked};
  if(delta.main>0||delta.hp>0||delta.mov>0||delta.spd>0)result.push(delta);
 }
 // No composite strength score or win prediction: shortlist by positive core attack, then HP/MOV/SPD.
 return result.sort((a,b)=>b.main-a.main||b.hp-a.hp||b.mov-a.mov||b.spd-a.spd||a.name.localeCompare(b.name)).slice(0,5);
}
export type Threat="ranged"|"magic"|"physical"|"sustain"|"altar";
export const threatLabels:Record<Threat,string>={ranged:"远程牵制",magic:"法术爆发",physical:"近战物理",sustain:"持续治疗",altar:"祭坛阵地"};
const threatRules:Record<Threat,{text:string;relevant:number[]}>={
 ranged:{text:"优先考虑有位移、潜地或远程压制能力的英雄，避免连续消耗 AP 追击。",relevant:[2,3,4,10,12]},
 magic:{text:"注意法术伤害与控制；可利用御魔镜盾、治疗和高法防前排缓解压力。",relevant:[9,6,7,0]},
 physical:{text:"考虑铁城控制、荆棘防护与工事阻断，避免近战队员被集中攻击。",relevant:[0,6,12,3]},
 sustain:{text:"选择具备重伤、受疗削弱或高爆发的路线时，先确认英雄已解锁对应技能。",relevant:[2,5,10,11]},
 altar:{text:"利用前排、控制、位移及路障在祭坛争夺位置，保留撤离和替补选择。",relevant:[0,3,6,7,12]}
};
export function threatAdvice(threat:Threat,d:TacticDraft,own:TacticalHero[]){
 const rule=threatRules[threat];if(!rule)return {text:"",inLine:[],available:[]};
 return {text:rule.text,inLine:rule.relevant.filter(id=>d.starters.includes(id)&&own.some(h=>h.id===id)),available:rule.relevant.filter(id=>!d.starters.includes(id)&&own.some(h=>h.id===id))};
}
