// Compare equal 8 AP against differentiated AP with universal guard disabled in both.
// Deterministic heuristic probes, not human win rates or official match outcomes.
import {fresh,roster} from '../src/hex.ts';
import {tacticalStep} from '../src/tacticsAI.ts';
import {writeFileSync} from 'node:fs';
const ids=roster.map((_,i)=>i).filter(i=>i!==8), base=roster.map(h=>h.ap);
const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function play(a,b,format,map,seed){
 const old=Math.random;Math.random=rng(seed);
 try{let s=fresh(map,[{starters:a,bench:[]},{starters:b,bench:[]}],{mode:format});let actions=0;while(!s.winner&&s.round<=30&&actions<600){s=tacticalStep(s,format===1?'pursuit':'objective');actions++}return {a,b,format,map,winner:s.winner,round:s.round,actions,score:s.score};}finally{Math.random=old}
}
const scenario=[];
for(let i=0;i<ids.length;i++)for(const offset of [1,5]){const a=ids[i],b=ids[(i+offset)%ids.length];scenario.push([[a],[b],1,'duel',349000+i*2+offset],[[b],[a],1,'duel',349000+i*2+offset]);}
for(let i=0;i<3;i++){const a=ids.slice(i*2,i*2+3),b=ids.slice(i*2+6,i*2+9);scenario.push([a,b,3,'river',349200+i],[b,a,3,'river',349200+i]);}
for(let i=0;i<2;i++){const pool=ids.slice(i).concat(ids.slice(0,i)),a=pool.slice(0,5),b=pool.slice(5,10);scenario.push([a,b,5,i?'arena5Grove':'arena5',349300+i],[b,a,5,i?'arena5Grove':'arena5',349300+i]);}
const runs=[];
for(const mode of ['equal','varied']){
 roster.forEach((h,i)=>h.ap=mode==='equal'&&i!==8?8:base[i]);const cases=[];
 for(const x of scenario){cases.push(play(...x));if(cases.length%12===0)console.log(mode,cases.length,'/',scenario.length);}
 runs.push({mode,cases,heroes:ids.map(id=>({id,name:roster[id].name,ap:roster[id].ap,wins:cases.filter(c=>c.format===1&&c.winner===(c.a.includes(id)?1:c.b.includes(id)?2:-1)).length,losses:cases.filter(c=>c.format===1&&c.winner===(c.a.includes(id)?2:c.b.includes(id)?1:-1)).length,unresolved:cases.filter(c=>c.format===1&&!c.winner&&(c.a.includes(id)||c.b.includes(id))).length})),formats:[1,3,5].map(f=>({format:f,total:cases.filter(c=>c.format===f).length,settled:cases.filter(c=>c.format===f&&c.winner).length}))});
}
roster.forEach((h,i)=>h.ap=base[i]);
writeFileSync('docs/v349-ap-probe.json',JSON.stringify({note:'Both configurations disable guard. 48 matched duels, 6 3v3 and 4 5v5 games each; cap at 30 rounds or 600 actions for diagnostics only; no automatic draw in game.',runs},null,2));
console.log(JSON.stringify(runs.map(({mode,heroes,formats})=>({mode,heroes,formats}))));
