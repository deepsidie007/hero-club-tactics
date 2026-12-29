import test from "node:test";
import assert from "node:assert/strict";
import {clubTodos373,preparationStatus373,changeLineup373,deploymentChoice373,deploymentValid373} from "../src/operations373.js";
import {initialSeason,applySeason,seasonView} from "../src/season.js";
import {createRecruit,initialBuild,recruitPool} from "../src/recruitment.js";
import {mapDef,seasonMaps} from "../src/mapFeatures.js";
function filled(){const s=initialSeason();s.recruit=createRecruit(12,5,7,0,100);s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));s.recruit.phase="management";s.fixtures=[{id:1,format:3,extra:false}];return s;}
test("TODOs scoped to member and actual phase; formal gate does not expose secret official phase",()=>{
 let s=filled();s=applySeason(s,0,{action:"prepare"},100,n=>0);
 s=applySeason(s,0,{action:"ban",mapId:seasonMaps[3][0]},100,n=>0);
 const permanent=structuredClone(s);permanent.recruit!.signed[0].experience={earned:20,legacy:0,upgrades:[]};
 const d=clubTodos373({trial:s,permanent,side:0,players:2,formalEnabled:false,incoming:2,incomingDeadline:300,unbound:1});
 assert.equal(d.find(x=>x.id==="trial-next")?.status,"waiting");assert.equal(d.find(x=>x.id==="permanent-next")?.target,"permanent");assert.equal(d.find(x=>x.id==="permanent-next")?.status,"info");assert.equal(d.find(x=>x.id==="deals")?.deadline,300);assert.equal(d.find(x=>x.id==="xp")?.title,"1 名英雄经验达到升级要求");assert.equal(d.find(x=>x.id==="gear")?.target,"warehouse");
 const alt=clubTodos373({trial:s,side:1,players:2,formalEnabled:false});assert.equal(alt.find(x=>x.id==="trial-next")?.status,"action");assert.equal(alt.find(x=>x.id==="deals"),undefined);
 assert.equal(clubTodos373({side:0,players:1,formalEnabled:false})[0].id,"invite");assert.ok(!JSON.stringify(d).includes("lineups"));
});
test("secret phase status uses readiness flags only and distinguishes both actors",()=>{
 let s=filled();s=applySeason(s,0,{action:"prepare"},100,n=>0);
 s=applySeason(s,0,{action:"ban",mapId:seasonMaps[3][0]},100,n=>0);
 let a=preparationStatus373(seasonView(s,0)),b=preparationStatus373(seasonView(s,1));
 assert.equal(a?.local,"己方已确认");assert.equal(b?.remote,"对方已确认");
 s=applySeason(s,1,{action:"ban",mapId:seasonMaps[3][1]},100,n=>0);
 s=applySeason(s,0,{action:"lineup",starters:[0,1,2],bench:[]},100,n=>0);
 a=preparationStatus373(seasonView(s,0));b=preparationStatus373(seasonView(s,1));assert.equal(a?.label,"秘密阵容");assert.equal(a?.kind,"waiting");assert.equal(b?.kind,"action");assert.equal(seasonView(s,1).current?.revealed,null);
});
test("full lineup destination does not remove a hero from another slot; 1v1 rejects bench",()=>{
 assert.deepEqual(changeLineup373([0,1,2],[3],3,"starter",3),{starters:[0,1,2],bench:[3]});
 assert.deepEqual(changeLineup373([0,1],[3],3,"starter",3),{starters:[0,1,3],bench:[]});
 assert.deepEqual(changeLineup373([0],[3,4],0,"bench",3),{starters:[0],bench:[3,4]});
 assert.deepEqual(changeLineup373([0],[],0,"bench",1),{starters:[0],bench:[]});
});
test("deployment empty select clears slot, rejects enemy/blocked/duplicate cells and holes",()=>{
 const map=seasonMaps[3][0],tiles=mapDef(map).tiles,b=tiles.flatMap((t,k)=>t.ap&&t.spawn==="blue"?[k]:[]),r=tiles.findIndex(t=>t.ap&&t.spawn==="red");
 let p=deploymentChoice373([],0,String(b[0]),map,0,3);p=deploymentChoice373(p,1,String(b[1]),map,0,3);p=deploymentChoice373(p,2,String(b[2]),map,0,3);
 assert.equal(deploymentValid373(p,map,0,3),true);
 assert.deepEqual(deploymentChoice373(p,1,String(b[0]),map,0,3),p);assert.deepEqual(deploymentChoice373(p,1,String(r),map,0,3),p);
 p=deploymentChoice373(p,0,"",map,0,3);assert.equal(p[0],undefined);assert.equal(deploymentValid373(p,map,0,3),false);assert.equal(deploymentValid373(new Array(3),map,0,3),false);
});
