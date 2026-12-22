import {fresh,roster,unitStats,view} from "../src/hex.js";
import {botStep} from "../src/solo.js";
import {defaultBuild} from "../src/growth.js";
import {mapChoices} from "../src/mapFeatures.js";
const ids=[0,1,2,3,4,5,6,7,9,10,11,12];
let seed=1;Math.random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
function match(a:number[],b:number[],level:number,route:0|1,mapId:typeof mapChoices[number]){
 const make=(ids:number[])=>({starters:ids,bench:[],builds:Object.fromEntries(ids.map(id=>[id,{...defaultBuild(id),level,route:level>=4?route:null}]))});
 let s=fresh(mapId,[make(a),make(b)]),steps=0;
 while(!s.winner&&steps<450){const n=botStep(s);if(n.version!==s.version+1)throw Error("stalled");s=n;steps++;
 for(const u of s.units){if(!Number.isFinite(u.hp)||u.hp<0||u.hp>unitStats(u).hp||u.ap<0||u.ap>(u.id===8?4:10))throw Error("invalid stats "+u.id);}
 }
 return {winner:s.winner,steps,score:s.score,round:s.round};
}
const duels:any[]=[];const teams:any[]=[];
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
 for(const reverse of [false,true]){
 const a=ids[reverse?j:i],b=ids[reverse?i:j];
 const result=match([a],[b],8,(i+j)%2 as 0|1,mapChoices[(i+j)%4]);duels.push({a,b,...result});
 }
}
const pairings=[[[9,10,11],[0,1,2]],[[12,3,11],[4,5,6]],[[9,0,7],[10,2,5]],[[9,11,12],[1,3,4]],[[10,11,12],[0,6,7]],[[9,10,12],[2,5,7]]];
for(const [a,b] of pairings)for(const route of [0,1] as const)for(const reverse of [false,true]){
 const x=reverse?b:a,y=reverse?a:b;teams.push({a:x,b:y,route,...match(x,y,8,route,mapChoices[route])});
}
const aggregate=ids.map(id=>{const games=duels.filter(g=>g.a===id||g.b===id);const wins=games.filter(g=>g.winner===(g.a===id?1:2)).length,draws=games.filter(g=>!g.winner).length;return {id,name:roster[id].name,games:games.length,wins,draws}});
console.log(JSON.stringify({aggregate,duels:duels.length,duelUnfinished:duels.filter(d=>!d.winner).length,teams:teams.length,teamUnfinished:teams.filter(d=>!d.winner).length,teamCases:teams},null,2));
