// Offline matched-pair simulation against the unmodified live battle engine.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {fresh} from "../src/hex.ts";
import {tacticalStep} from "../src/tacticsAI.ts";
import {initialBuild,recruitPool} from "../src/recruitment.ts";
import {cap,validBuild} from "../src/growth.ts";
import {templates,gearSummary,validLoadout,isMagic} from "../src/equipment.ts";
import {seasonMaps} from "../src/mapFeatures.ts";
if(process.env.DATABASE_URL||process.env.RAILWAY_ENVIRONMENT)throw Error("Offline only");
const ids=recruitPool(12),magic=ids.filter(isMagic),physical=ids.filter(i=>!isMagic(i)),rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const item=(t,level)=>({name:t[1],level,unlocked:level});
const load=(t,l)=>({items:{[t[0]]:item(t,l)}});
function build(id,route,equipment){const b=initialBuild(id);b.level=8;b.route=route;let left=7;for(const k of [isMagic(id)?"matk":"atk","hp","def","mdef"]){const n=Math.min(left,cap(id,k));b.points[k]=n;left-=n}if(equipment)b.equipment=equipment;assert.ok(validBuild(id,b));return b}
function simulate({a,b,bench,carrier,format,map,seed,route,gear,swap,...meta}){
 const all=[...a,...b,...bench.flat()],builds=Object.fromEntries(all.map(id=>[id,build(id,id===carrier?route:id%2,id===carrier?gear:undefined)]));
 assert.equal(new Set(all).size,all.length);const names=Object.values(builds).flatMap(b=>Object.values(b.equipment?.items??{}).map(x=>x.name));assert.equal(new Set(names).size,names.length);
 const sides=swap?[b,a]:[a,b],reserves=swap?[bench[1],bench[0]]:bench,old=Math.random;Math.random=rng(seed);
 try{let s=fresh(map,sides.map((starters,i)=>({starters,bench:reserves[i],builds:Object.fromEntries([...starters,...reserves[i]].map(id=>[id,builds[id]]))})),{mode:format});for(const id of all)assert.deepEqual(s.units[id].build,builds[id]);
 const cap=format===1?180:format===3?850:1050;let actions=0;
 while(!s.winner&&actions<cap&&s.round<=(format===1?24:42)){const n=tacticalStep(s,format===1?"pursuit":"objective");assert.equal(n.version,s.version+1);s=n;actions++}
 const m=s.metrics.heroes[carrier],side=swap?2:1,score=gearSummary(carrier,gear),u=s.units[carrier];
 return {...meta,format,map,seed,carrier,route,swap,a,b,bench,gear:gear??null,cost:score.cost,gearScore:score.score,sets:score.sets,win:s.winner===0?0:s.winner===side?1:-1,round:s.round,actions,points:s.score[side-1],foePoints:s.score[2-side],damage:m?.damage??0,taken:m?.taken??0,healing:m?.healing??0,acted:m?.acted??0,deaths:m?.deaths??0,scoring:m?.scoringRounds??0,gearUsed:u.gearUsed??{}};
 }finally{Math.random=old}
}
const mode=process.argv[2],shard=Number(process.argv[3]??0),shards=Number(process.argv[4]??8),rows=[];
if(mode==="duel"){
 for(let index=shard;index<templates.length;index+=shards){const t=templates[index];for(let c=0;c<2;c++){
 const carrier=(c?magic:physical)[(index+Math.floor(index/12))%(c?magic.length:physical.length)],opponent=ids.filter(id=>id!==carrier)[(index*5+c*3)%11];
 const map=seasonMaps[1][c],seed=365000+index*11+c,route=(index+c)%2;
 for(const swap of [false,true])for(const level of [-1,0,3]){const gear=level<0?undefined:load(t,level);assert.ok(!gear||validLoadout(carrier,gear));rows.push(simulate({index,level,carrier,format:1,map,seed,route,gear,swap,a:[carrier],b:[opponent],bench:[[],[]]}))}
 }console.log("duel",index,rows.length)}
}else if(mode==="team"){
 const sets=["铁壁","秘法","猎手","游侠"];
 // Select four distinct slots in the requested set, legal at +0, targeting current main attack where practical.
 function kit(id,set){const pool=templates.filter(t=>t[7]===set),choices=[];
 function walk(start,items){if(items.length===4){const l={items:Object.fromEntries(items.map(t=>[t[0],item(t,0)]))};if(validLoadout(id,l)){const g=gearSummary(id,l);const b=g.bonus;choices.push({l,rank:(isMagic(id)?b.matk:b.atk)*12+b.hp*1.6+b.mov*24+b.spd*2+b.def*8+b.mdef*8+b.vis*8+g.score*.01});}return}
 for(let i=start;i<pool.length;i++)if(!items.some(t=>t[0]===pool[i][0]))walk(i+1,[...items,pool[i]]);
 }walk(0,[]);choices.sort((a,b)=>b.rank-a.rank||JSON.stringify(a.l).localeCompare(JSON.stringify(b.l)));assert.ok(choices.length);return choices[0].l}
 const teamCases=[3,5].flatMap(format=>sets.map((set,i)=>({format,set,i})));
 for(let z=shard;z<teamCases.length;z+=shards){const {format,set,i}=teamCases[z];
 const carrier=[0,3,2,10][i],ordered=[carrier,...ids.filter(id=>id!==carrier)],shift=1+i*2,rest=ordered.slice(1),reordered=[carrier,...rest.slice(shift),...rest.slice(0,shift)];
 const a=reordered.slice(0,format),b=reordered.slice(6,6+format),n=format===3?2:1,bench=[reordered.slice(format,format+n),reordered.slice(6+format,6+format+n)],map=seasonMaps[format][i%seasonMaps[format].length],seed=366000+format*10+i,route=i%2;
 const full=kit(carrier,set),two={items:Object.fromEntries(Object.entries(full.items).slice(0,2))};assert.ok(validLoadout(carrier,two));
 for(const swap of [false,true])for(const [level,gear] of [[0,undefined],[2,two],[4,full]])rows.push(simulate({index:z,set,level,carrier,format,map,seed,route,gear,swap,a,b,bench}));console.log("team",z,rows.length);
 }
}else throw Error("Invalid study mode");
writeFileSync("/tmp/equipment365-"+mode+"-"+shard+".json",JSON.stringify(rows));console.log("FINISHED",mode,shard,rows.length);
