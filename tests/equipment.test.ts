import test from "node:test";
import assert from "node:assert/strict";
import {gearSummary,validLoadout,templates,gearState,penetration,stepCost,skillCost,type Loadout} from "../src/equipment.js";
import {fresh,play,view,unitStats,upgrade} from "../src/hex.js";
import {map} from "../src/catalog.js";
import {defaultBuild,validBuild} from "../src/growth.js";
import {createDraft,lockDraft,draftView,savedBuilds} from "../src/draft.js";
import {attackHint,moveHint,damageHint} from "../src/battleMapMath.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const item=(name:string,unlocked=0,level=unlocked)=>({name,unlocked,level});
const equip=(id:number,items:Loadout["items"],medkit=false)=>({...defaultBuild(id),equipment:{items,medkit}});
const example=(level:number,unlocked=level):Loadout=>({items:{武器:item("精钢长剑",unlocked,level),头盔:item("钢铁头盔"),胸甲:item("生命战甲"),鞋:item("疾风之靴"),戒指:item("力量之戒"),饰品:item("生命护符")}});
function board(id:number,items:Loadout["items"],targetId=5,medkit=false){
 const s=fresh("classic");for(const u of s.units)u.pos=-1;
 const a=s.units[id],t=s.units[targetId];a.build=equip(id,items,medkit);a.hp=unitStats(a).hp;a.pos=pos(0,0);a.ap=8;a.moves=unitStats(a).mov;a.protection=false;
 t.pos=pos(1,0);t.protection=false;t.counter=true;s.order=[id,targetId];return {s,a,t};
}
test("all 72 catalogue rows can be equipped in correct slot, with no invented templates",()=>{
 assert.equal(templates.length,72);
 for(const row of templates)for(const id of [0,1]){const l={items:{[row[0]]:item(row[1])}};assert.ok(validLoadout(id,l),row[1]);assert.equal(gearSummary(id,l).score,Number(row[5]));}
 assert.equal(gearSummary(0,{items:{武器:item("破甲战斧")}}).bonus.phys,1);
 assert.equal(gearSummary(1,{items:{武器:item("铁锋")}}).bonus.matk,1);
 assert.equal(gearSummary(0,{items:{戒指:item("透镜戒")}}).bonus.percent,5);
});
test("confirmed 84 / 100 / 112 score example, cost and lowering enabled level",()=>{
 assert.equal(gearSummary(0,example(0)).score,84);assert.equal(gearSummary(0,example(0)).cost,220);
 assert.equal(gearSummary(0,example(2)).score,100);assert.equal(gearSummary(0,example(2)).cost,280);
 assert.equal(gearSummary(0,example(3)).score,112);assert.equal(validLoadout(0,example(3)),false);
 assert.equal(gearSummary(0,example(2,3)).cost,340);assert.ok(validLoadout(0,example(2,3)));
});
test("invalid slots, fake stats, impossible upgrade and attack cap rejected",()=>{
 assert.ok(!validLoadout(0,{items:{头盔:item("精钢长剑")}}));
 assert.ok(!validLoadout(0,{items:{武器:{...item("精钢长剑"),atk:99}}}));
 assert.ok(!validLoadout(0,{items:{武器:item("精钢长剑",1,3)}}));
 assert.ok(!validLoadout(0,{items:{武器:item("断锋",3),戒指:item("力量之戒")}}));
 assert.ok(!validBuild(8,equip(0,{})));
});
test("mod replaces +3 and stops when downshifted; sell excludes mod fee",()=>{
 const g={...item("精钢长剑",3),mod:"mdef" as const},l={items:{武器:g}};
 const a=gearSummary(0,l);assert.equal(a.bonus.atk,1);assert.equal(a.bonus.mdef,1);assert.equal(a.cost,180);assert.equal(a.sell,60);
 assert.equal(gearSummary(0,{items:{武器:{...g,level:2}}}).bonus.mdef,0);
});
test("private draft stores gear and initial HP, no equipment inherited by wolf",()=>{
 const first={starters:[0,2,4],bench:[7,9],builds:{0:equip(0,{胸甲:item("生命战甲")})}};
 const d=lockDraft(createDraft(),1,first);if(!("phase" in d))throw Error();
 assert.equal(draftView(d,2).lineup,null);assert.equal(draftView(d,2).savedBuilds[0],undefined);
 const s=lockDraft(d,2,{starters:[1,3,5],bench:[6,11],builds:{1:equip(1,{胸甲:item("生命战甲")})}});if("phase" in s)throw Error();
 assert.equal(s.units[0].hp,85);assert.equal(s.units[1].hp,82);assert.equal(unitStats(s.units[8]).hp,unitStats({id:8}).hp);
 assert.equal(savedBuilds(s)?.[0][0].equipment?.items.胸甲?.name,"生命战甲");
});
test("medkit and shield act once, spend 2AP, do not spend attack quota",()=>{
 const {s,a}=board(0,{饰品:item("屏障核心")},5,true);a.hp=30;
 const x=play(s,1,"gearMedkit",a.pos);assert.equal(x.units[0].hp,38);assert.equal(x.units[0].ap,6);assert.equal(x.units[0].hit,false);
 assert.throws(()=>play(x,1,"gearMedkit",a.pos));
 const y=play(x,1,"gearShield",a.pos);assert.equal(y.units[0].wards.find(w=>w.source==="gearBarrier")?.amount,8);assert.equal(y.units[0].ap,4);
 assert.throws(()=>play(y,1,"gearShield",a.pos));
});
test("iron four-piece shield triggers once and absorbs damage, flags survive serialization",()=>{
 const {s,a,t}=board(2,{});t.build=equip(5,{武器:item("铁锋"),头盔:item("铁盔"),胸甲:item("衬甲"),鞋:item("布靴")});t.hp=unitStats(t).hp;
 const original=t.hp,after=play(s,1,"attack",t.pos);assert.equal(after.units[5].gearUsed["铁壁4"],1);
 assert.ok(after.units[5].hp>=original-15);assert.equal(upgrade(JSON.parse(JSON.stringify(after))).units[5].gearUsed["铁壁4"],1);
});
test("aim extends range before movement, then forbids movement",()=>{
 const {s,a,t}=board(2,{头盔:item("远望")});t.pos=pos(3,0);assert.ok(attackHint(view(s,1),t.pos));
 assert.ok(damageHint(view(s,1),t.pos));const x=play(s,1,"attack",t.pos);assert.equal(x.units[2].gearAim,true);
 assert.ok(!moveHint(view(x,1),pos(0,1)));assert.throws(()=>play(x,1,"move",pos(0,1)));
});
test("conditional effects share preview arithmetic and caps",()=>{
 const u={id:2,build:equip(2,{武器:item("破甲战斧")}),...gearState()};
 assert.deepEqual(penetration(u,false,true,2),{flat:1,percent:0});
 assert.equal(skillCost({...u,build:equip(2,{武器:item("秘法权杖"),头盔:item("秘银头冠"),胸甲:item("秘法长袍"),鞋:item("疾风之靴")})},3,true),2);
 assert.equal(stepCost({...u,gearFree:true},2,true,1),0);
});
test("old saves add empty gear state without changing existing hero HP",()=>{
 const {s,a}=board(0,{});a.hp=21;delete (a as any).gearUsed;delete (a as any).gearFree;
 assert.equal(upgrade(JSON.parse(JSON.stringify(s))).units[0].hp,21);
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))).units[0].gearUsed,{});
});
test("cleanse selects one ordinary negative status, not spatial lock",()=>{
 const {s,a}=board(0,{饰品:item("净化吊坠")});a.bleed=2;a.weak=2;a.root=1;
 assert.throws(()=>play(s,1,"gearCleanse:root",a.pos));
 const x=play(s,1,"gearCleanse:weak",a.pos);assert.equal(x.units[0].weak,0);assert.equal(x.units[0].bleed,2);assert.equal(x.units[0].root,1);assert.throws(()=>play(x,1,"gearCleanse:bleed",a.pos));
});
test("ranger set free step consumes MOV, no AP, still uses normal path validation",()=>{
 const {s,a,t}=board(2,{武器:item("疾风双刃"),头盔:item("鹰眼护目镜"),胸甲:item("生命战甲"),鞋:item("踏雪之靴")});
 a.ap=2;t.counter=true;const x=play(s,1,"attack",t.pos);assert.equal(x.order[0],2);assert.equal(x.units[2].ap,0);assert.equal(x.units[2].gearFree,true);
 const y=play(x,1,"move",pos(-1,0));assert.equal(y.units[2].moves,a.moves-1);assert.equal(y.units[2].gearFree,false);assert.equal(y.units[2].gearUsed["游侠4"],1);
});
test("mana set discounts only the first eligible spell",()=>{
 const {s,a,t}=board(7,{武器:item("秘法权杖"),头盔:item("秘银头冠"),胸甲:item("秘法长袍"),鞋:item("疾风之靴")});
 const x=play(s,a.side,"skill",a.pos);assert.equal(x.units[7].ap,7);assert.equal(x.units[7].gearUsed["秘法4"],1);
 assert.equal(skillCost(x.units[7],2,true),2);
});
test("recover AP only after HP damage, never on a reaction",()=>{
 const {s,a,t}=board(2,{头盔:item("回响")});const x=play(s,1,"attack",t.pos);assert.equal(x.units[2].ap,7);assert.equal(x.units[2].gearUsed["回能"],s.round);
});
