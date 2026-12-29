import assert from 'node:assert/strict';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {fresh} from './src/hex.ts';
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
const base='http://127.0.0.1:5189/',key='hct.solo.314.candidate.v1';
try{
 for(const [width,height,map] of [[1440,900,'arena5'],[390,844,'classic']]){
  const state=fresh(map,map==='arena5'?[{starters:[0,1,2,3,4],bench:[9]},{starters:[5,6,7,10,11],bench:[12]}]:undefined,{mode:map==='arena5'?5:3});
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:state})]);
  await page.goto(base+'?solo=1');await page.locator('[data-renderer="webgl"]').waitFor({timeout:20000});
  const ground=page.locator('[data-webgl-layer="ground"]'),units=page.locator('[data-webgl-layer="units"]');
  const stats=()=>ground.evaluate(c=>({uploads:Number(c.dataset.terrainUploads),frames:Number(c.dataset.frames),vertices:Number(c.dataset.vertices)}));
  const a=await stats();await page.waitForTimeout(1200);const b=await stats();
  assert.ok(b.frames>a.frames);assert.equal(b.uploads,a.uploads);assert.ok(b.vertices>=1000);
  assert.ok(Number(await units.getAttribute('data-vertices'))>=12);
  await page.getByRole('button',{name:'地图工具'}).click();await page.getByRole('button',{name:'放大地图'}).click();
  await page.waitForFunction(old=>Number(document.querySelector('[data-webgl-layer="ground"]').dataset.terrainUploads)>old,b.uploads);
  await page.getByLabel('贴图引擎').selectOption('svg');await page.locator('[data-renderer="svg"]').waitFor();
  await page.getByLabel('贴图引擎').selectOption('auto');await page.locator('[data-renderer="webgl"]').waitFor({timeout:20000});
  assert.ok(await ground.evaluate(c=>{const ext=c.getContext('webgl').getExtension('WEBGL_lose_context');if(!ext)return false;window.restoreGPU=()=>ext.restoreContext();ext.loseContext();return true}));
  await page.locator('[data-renderer="svg"]').waitFor();await page.evaluate(()=>window.restoreGPU());await page.locator('[data-renderer="webgl"]').waitFor({timeout:20000});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,map,frames:b.frames-a.frames,staticUploads:b.uploads-a.uploads,vertices:b.vertices,zoom:true,fallback:true,restored:true}));await page.close();
 }
}finally{await browser.close()}
