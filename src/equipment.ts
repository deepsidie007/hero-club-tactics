import {equipment} from "./catalog.js";
export const slots=["武器","头盔","胸甲","鞋","戒指","饰品"] as const;
export type Gear={name:string;unlocked:number;level:number;mod?:"def"|"mdef"};
export type Loadout={items:Partial<Record<typeof slots[number],Gear>>;medkit?:boolean};
export const blankLoadout=():Loadout=>({items:{}});
export const templates=equipment.slice(1);
export const template=(name:string)=>templates.find(r=>r[1]===name);
export const isMagic=(id:number)=>[1,3,7,11].includes(id);
const zero=()=>({hp:0,atk:0,matk:0,def:0,mdef:0,spd:0,vis:0,mov:0,phys:0,magic:0,percent:0,crit:0,tenacity:0});
type Bonus=ReturnType<typeof zero>;
const statKeys:Record<string,keyof Bonus>={HP:"hp",ATK:"atk",MATK:"matk",DEF:"def",MDEF:"mdef",SPD:"spd",VIS:"vis",MOV:"mov",物穿:"phys",法穿:"magic",暴击率:"crit",百分穿透:"percent",韧性:"tenacity"};
const weights:Record<keyof Bonus,number>={hp:1.6,atk:12,matk:12,def:8,mdef:8,spd:2,vis:8,mov:24,phys:8,magic:8,percent:1.6,crit:1.6,tenacity:1};
function parse(s:string,id:number){
 const b=zero();
 for(const m of s.matchAll(/(百分穿透|固定物理穿透|暴击率|韧性|主攻|物穿|法穿|穿透|MATK|MDEF|ATK|DEF|SPD|VIS|MOV|HP)([+-]?\d+)%?/g)){
  const k=m[1]==="主攻"?(isMagic(id)?"matk":"atk"):m[1]==="穿透"?(isMagic(id)?"magic":"phys"):m[1]==="固定物理穿透"?"phys":statKeys[m[1]];
  b[k]+=Number(m[2]);
 }return b;
}
const add=(a:Bonus,b:Bonus)=>{for(const k of Object.keys(a) as (keyof Bonus)[])a[k]+=b[k]};
const points=(b:Bonus)=>Object.entries(b).reduce((sum,[k,n])=>sum+n*weights[k as keyof Bonus]*(n<0?.5:1),0);
export type GearSummary={bonus:Bonus;score:number;cost:number;sell:number;sets:Record<string,number>;effects:string[];issues:string[]};
const set2:Record<string,[keyof Bonus,number,number]>={铁壁:["def",1,8],猎手:["vis",1,8],秘法:["mdef",1,8],游侠:["spd",5,10]};
const set4:Record<string,[string,number]>={铁壁:["铁壁4",10],猎手:["猎手4",16],秘法:["秘法4",15],游侠:["游侠4",15]};
const baseEffects:Record<string,string[]>={嗜血之刃:["嗜血"],饮血:["汲取"],晨星:["首击破防"],远望:["瞄准"],回响:["回能"],荆棘战甲:["反伤"],余烬甲:["应急盾"],镇岳:["开场盾"],山地战靴:["上坡"],踏雪之靴:["冰滑"],稳固战靴:["稳固"],踏风:["脱战步"],聚能之戒:["聚能"],逆潮戒:["汲取"],净化吊坠:["净化"],急救徽章:["救援"],屏障核心:["屏障"],猎印:["追猎"],长明灯:["回能"]};
export const pendingEffects=["冰滑","聚能","救援","韧性"];
export const pendingEffectReason:Record<string,string>={"冰滑":"需冰面滑动规则","聚能":"需独立资源与触发条件","救援":"需倒地及基础救援规则","韧性":"需控制抗性公式"};
export const gearEffectLabel=(effect:string)=>pendingEffects.includes(effect)?effect+"（待接入："+pendingEffectReason[effect]+"）":effect;
export function gearSummary(id:number,l:Loadout|undefined):GearSummary{
 const b=zero(),sets:Record<string,number>={}, effects=new Set<string>(),issues:string[]=[];
 let score=0,cost=0,sell=0;
 for(const slot of slots){
  const g=l?.items?.[slot],r=g&&template(g.name);if(!g||!r||r[0]!==slot)continue;
  add(b,parse(r[3],id));score+=Number(r[5]);const price=Number(r[4]),upgrade=price*[0,.5,1.5,3][g.unlocked];
  cost+=price+upgrade+(g.mod?price*.5:0);sell+=price*.6+upgrade*.3;
  if(r[7]!=="散")sets[r[7]]=(sets[r[7]]??0)+1;
  for(const e of baseEffects[g.name]??[])effects.add(e);
  for(let i=1;i<=g.level;i++){const inc=i===3&&g.mod?parse(g.mod==="def"?"DEF+1":"MDEF+1",id):parse(r[7+i],id);add(b,inc);score+=points(inc);}
 }
 for(const [name,n] of Object.entries(sets)){
  if(n>=2){const [k,v,p]=set2[name];b[k]+=v;score+=p;}
  if(n>=4){effects.add(set4[name][0]);score+=set4[name][1];}
 }
 score=Math.ceil(score-1e-9);
 if(l?.medkit)cost+=20;
 const limits:Partial<Record<keyof Bonus,number>>={hp:25,atk:3,matk:3,def:4,mdef:4,spd:15,vis:2,mov:1,percent:15,crit:15,tenacity:20};
 const names:Partial<Record<keyof Bonus,string>>={hp:"生命",atk:"物攻",matk:"法攻",def:"物防",mdef:"法防",spd:"速度",vis:"视野",mov:"移动",percent:"百分穿透",crit:"暴击率",tenacity:"韧性"};
 for(const [k,max] of Object.entries(limits))if(b[k as keyof Bonus]>max)issues.push(names[k as keyof Bonus]+"超限("+max+")");
 // V3.0.58 confirmed: permanent combined flat penetration ≤3; conditional bonuses saturate during strike.
 if(b.phys+b.magic>3)issues.push("常驻固定穿透超过3");
 if(score>100)issues.push("装备评分超过100");
 return {bonus:b,score,cost,sell,sets,effects:[...effects],issues};
}
export function validLoadout(id:number,l:unknown):l is Loadout{
 if(!l||typeof l!=="object"||Array.isArray(l)||id<0||id===8||id>12)return false;
 const x=l as Loadout;if(Object.keys(x).some(k=>!["items","medkit"].includes(k))||!x.items||typeof x.items!=="object"||Array.isArray(x.items)||x.medkit!==undefined&&typeof x.medkit!=="boolean")return false;
 for(const [slot,g] of Object.entries(x.items)){
  if(!slots.includes(slot as any)||!g||typeof g!=="object"||Array.isArray(g)||Object.keys(g).some(k=>!["name","unlocked","level","mod"].includes(k))||typeof g.name!=="string"||template(g.name)?.[0]!==slot||!Number.isInteger(g.unlocked)||g.unlocked<0||g.unlocked>3||!Number.isInteger(g.level)||g.level<0||g.level>g.unlocked||g.mod!==undefined&&(g.unlocked!==3||!["def","mdef"].includes(g.mod)))return false;
 }
 return !gearSummary(id,x).issues.length;
}
export type GearState={gearUsed:Record<string,number>;gearAim:boolean;gearFree:boolean;gearEscape:boolean;gearLifesteal:number;gearLifestealRound:number;gearAP:number};
export const gearState=(baseAP=8):GearState=>({gearUsed:{},gearAim:false,gearFree:false,gearEscape:false,gearLifesteal:0,gearLifestealRound:0,gearAP:baseAP});
type Gu={id:number;build?:{equipment?:Loadout};gearUsed?:Record<string,number>;gearAim?:boolean;gearFree?:boolean;gearEscape?:boolean;moved?:boolean};
export const gearOf=(u:Gu)=>gearSummary(u.id,u.id===8?undefined:u.build?.equipment);
export const hasGear=(u:Gu,e:string)=>gearOf(u).effects.includes(e);
export const unused=(u:Gu,e:string,round?:number)=>round===undefined?!u.gearUsed?.[e]:u.gearUsed?.[e]!==round;
export const useGear=(u:GearState,e:string,round=1)=>{u.gearUsed[e]=round};
export const aimRange=(u:Gu,base:number)=>base+Number(base>=2&&!u.moved&&hasGear(u,"瞄准")&&!u.gearAim);
export function penetration(u:Gu,magic:boolean,basic=false,range=1,extra=0){
 const a=gearOf(u).bonus;
 return {percent:a.percent/100,flat:Math.min(3,(magic?a.magic:a.phys)+extra+(basic&&hasGear(u,"首击破防")&&unused(u,"首击破防")?3:0)+(basic&&range>=2&&hasGear(u,"猎手4")&&unused(u,"猎手4")?2:0))};
}
export const isSpell=(id:number)=>isMagic(id)||id===6;
export const skillCost=(u:Gu,base:number,spell:boolean)=>Math.max(1,base-Number(spell&&hasGear(u,"秘法4")&&unused(u,"秘法4")));
export function stepCost(u:Gu,base:number,uphill:boolean,round:number,extra=0){
 return (u.gearFree?0:Math.max(1,base-Number(uphill&&hasGear(u,"上坡")&&unused(u,"上坡",round))-Number(u.gearEscape)))+extra;
}
type GearActor=Gu&{ap:number;hp:number;pos:number;under:number;slow:number;mark:number;weak:number;healCut:number;bleed:number;root:number;slows:unknown[];extraMoveAP:number};
export const cleanseOptions=(u:GearActor)=>[["bleed","流血",u.bleed],["weak","攻击削弱",u.weak],["healCut","受疗削弱",u.healCut],["slow","速度降低",u.slow],["slows","普通移动减速",u.slows.length],["mark","标记",u.mark]] as const;
export function gearActions(u:GearActor,maxHP:number){
 if(u.id===8)return [];
 const ok=u.hp>0&&u.pos>=0&&!u.under&&u.ap>=2;
 const clean=cleanseOptions(u).filter(r=>r[2]);const available=clean.length?clean:[["none","没有可净化状态",0] as const];
 return [{action:"gearMedkit",name:"应急药包 · 2 AP",owned:!!u.build?.equipment?.medkit,used:!unused(u,"药包"),enabled:ok&&u.hp<maxHP&&unused(u,"药包")},{action:"gearShield",name:"屏障核心 · 2 AP",owned:hasGear(u,"屏障"),used:!unused(u,"屏障"),enabled:ok&&unused(u,"屏障")},...available.map(([key,name,value])=>({action:"gearCleanse:"+key,name:"净化："+name+" · 2 AP",owned:hasGear(u,"净化"),used:!unused(u,"净化"),enabled:ok&&unused(u,"净化")&&!!value}))].filter(x=>x.owned);
}
