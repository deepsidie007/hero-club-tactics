import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {roster} from '../src/hex.ts';
import {pendingEffects} from '../src/equipment.ts';
const prefix=process.env.HCT_MECH_PREFIX??'/tmp/hct362-';
const groups={bone:['reference','shared','commanded','pool5','pool6','soulCommand'],wind:['reference','mark','markRetreat'],mechanic:['reference','fort'],team:['reference','shared','pool5','combined','soulCommand']};
const labels={reference:'现行机制（匹配战术）',shared:'本体与狼每轮共享1次主动攻击',commanded:'共享主动攻击＋狼取消机会攻击',pool5:'本体与狼共用5 AP',pool6:'本体与狼共用6 AP',soulCommand:'魂火弹授权狼下轮攻击＋取消狼机会攻击',mark:'标记目标普攻伤害×1.35',markRetreat:'标记伤害×1.35＋首个脱战免机会攻击',fort:'邻接自有有效石墙普攻伤害×1.4',combined:'共享攻击＋标记增伤＋邻墙增伤'};
const sha=v=>createHash('sha256').update(v).digest('hex');
const raw={},rows={};for(const [mode,vs] of Object.entries(groups))for(const v of vs){const key=mode+'-'+v;raw[key]=readFileSync(prefix+key+'.json','utf8');rows[key]=JSON.parse(raw[key]);assert.equal(rows[key].length,mode==='team'?24:44)}
const summary=a=>({games:a.length,settled:a.filter(c=>c.winner).length,unfinished:a.filter(c=>!c.winner).length});
const won=(c,id)=>!!c.winner&&(c.winner===1?[...c.a,...c.bench[0]]:[...c.b,...c.bench[1]]).includes(id);
const rates=(a,id)=>({...summary(a),wins:a.filter(c=>won(c,id)).length,losses:a.filter(c=>c.winner&&!won(c,id)).length});
const sum=(a,f)=>a.reduce((s,c)=>s+f(c),0);
const counts=a=>Object.fromEntries(['wolfActive','ownerActive','windMarked','fortActive','wallCasts','scanCasts'].map(k=>[k,sum(a,c=>c.counts[k])]));
const key=c=>[c.focus,c.opponent,c.scenario,c.format,c.lv,c.map,c.seed,c.swap].join('/');
const compare=(a,b)=>{const m=new Map(a.map(c=>[key(c),c]));let changed=0;for(const c of b){const x=m.get(key(c));assert.ok(x);assert.deepEqual(x.a,c.a);assert.deepEqual(x.b,c.b);assert.deepEqual(x.bench,c.bench);if(x.winner!==c.winner)changed++;}return changed};
const duels=Object.entries(groups).filter(([mode])=>mode!=='team').flatMap(([mode,vs])=>vs.map(v=>{
 const a=rows[mode+'-'+v],id=a[0].focus,ref=rows[mode+'-reference'];
 return {mode,id,hero:roster[id].name,variant:v,label:labels[v],...rates(a,id),levels:[2,8].map(lv=>({lv,...rates(a.filter(c=>c.lv===lv),id)})),changed:compare(ref,a),counts:counts(a),damage:sum(a,c=>c.metrics.find(m=>m[0]===id)?.[1]??0),wolfDamage:sum(a,c=>c.metrics.find(m=>m[0]===8)?.[1]??0)};
}));
const team=groups.team.flatMap(v=>[3,5].map(format=>{
 const a=rows['team-'+v].filter(c=>c.format===format),ref=rows['team-reference'].filter(c=>c.format===format);
 return {variant:v,label:labels[v],format,...summary(a),changed:compare(ref,a),counts:counts(a),benchAppearances:sum(a,c=>c.metrics.filter(m=>c.bench.flat().includes(m[0])&&m[5]>0).length),heroes:[1,2,12].map(id=>({id,...rates(a.filter(c=>[...c.a,...c.b,...c.bench.flat()].includes(id)),id)}))};
}));
const gear=[
 {effect:'冰滑',items:'踏雪之靴',status:'需基础冰面规则',contract:'仅自愿进入明确标记的冰面且沿原方向下一格合法时滑动1格；不能撞墙、越界或闯入敌方出生区。每轮首个有效滑动由靴子免疫，非法滑动不消耗次数。冰区减速不替代滑动。'},
 {effect:'聚能',items:'聚能之戒',status:'需独立资源定义',contract:'每场首次符合条件并且指定的非AP英雄资源未满时恢复1点；资源满、无独立资源或AP均不能触发，不消耗次数。需确认适用英雄、资源上限与触发条件。'},
 {effect:'救援',items:'急救徽章',status:'需倒地与救援机制',contract:'每场首次成功基础救援额外恢复目标最大HP的10%（向下取整，上限为最大HP）；失败、满血或常规阵亡复活不消耗次数。需确认倒地、救援、处决的基础规则。'},
 {effect:'韧性',items:'坚毅面甲、烛光冠、清心戒',status:'需控制抗性公式',contract:'候选：有效可抵抗控制每次按原持续轮数×韧性百分数累计抗性点；满100点减免1轮并扣100。余数保留，无随机。仅对确认可抵抗的硬控生效，现行减速、伤害、位移不自动纳入。'}
];
assert.deepEqual(gear.map(g=>g.effect),pendingEffects);
const result={version:'3.0.62',date:'2026-12-29',liveRulesChanged:false,formalEnabled:false,...summary(Object.values(rows).flat()),duels,team,gear,phases:Object.entries(rows).map(([id,a])=>({id,...summary(a),sha256:sha(raw[id])})),sources:Object.fromEntries(['hex','rules','catalog','growth','equipment','mapFeatures','tacticsAI','battleMapMath','movement','recruitment'].map(n=>[n,sha(readFileSync('src/'+n+'.ts'))])),limits:'逐组同种子同地图换边，Lv.2/Lv.8裸装，Lv.8路线按对手/场景奇偶. 每档22场；团队每赛制6组双换边且有替补。攻击决策仍使用原伤害估计，战术策略为标记/布墙/撤退定向策略，同组参考与候选一致。候选触发计数来自可见事件，不是全局因果归因。模拟上限只标未决。四件效果是独立契约示例，不是实际战斗实现。'};
writeFileSync('public/mechanism362.json',JSON.stringify(result));console.log(JSON.stringify({games:result.games,settled:result.settled,duels:duels.map(x=>[x.mode,x.variant,x.wins,x.levels.map(l=>l.wins),x.counts]),team:team.map(x=>[x.variant,x.format,x.heroes.map(h=>h.wins+'/'+h.games),x.changed])}));
