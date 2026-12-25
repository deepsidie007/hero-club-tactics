import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {fresh,roster} from './src/hex.ts';
import {map} from './src/catalog.ts';
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key='hct.solo.314.candidate.v1';
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}])for(const id of [2,5]){
 const s=fresh('duel');for(const u of s.units){u.pos=-1;u.protection=false;}const a=s.units[id],foe=s.units[id===2?5:2];a.pos=pos(0,0);a.ap=roster[id].ap;a.moves=roster[id].mov;foe.pos=pos(1,0);s.order=[id,foe.id];s.history=[[],[]];
 const p=await b.newPage({viewport}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:a.side,battle:s})]);
 await p.goto('http://127.0.0.1:5176/?solo=1');await p.locator('.tactics-svg').waitFor();await p.keyboard.press('1');const dlg=p.getByRole('dialog',{name:'人物操作'});await dlg.waitFor();await dlg.locator('.ap-pips').waitFor();assert.equal(await dlg.locator('.ap-pips i').count(),roster[id].ap);assert.equal(await dlg.getByRole('button',{name:/防御/}).count(),0);assert.ok(await dlg.getByRole('button',{name:'结束行动'}).isVisible());assert.deepEqual(errors,[]);await p.close();
 }
 console.log('Desktop/mobile: 5/9 AP actor pips, no universal guard action, end turn retained.');
}finally{await b.close()}
