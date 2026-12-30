// Explicit local instance only. Exercises the real UI without changing an existing world.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const base=new URL(process.env.HCT_TEST_URL??"http://127.0.0.1:5199");
if(!["localhost","127.0.0.1","[::1]"].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=="1")throw Error("Disposable local server required");
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const name="qa374_"+randomUUID().slice(0,8),password="local-test-only-374";
let cookie="";
async function api(p,b){const r=await fetch(new URL("/api/"+p,base),{method:b?"POST":"GET",headers:{"Content-Type":"application/json",cookie},...(b?{body:JSON.stringify(b)}:{})});if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];assert.equal(r.status,200,p);return r.json();}
try{
 await api("auth/register",{username:name,password});
 const w=await api("worlds",{name:"Release QA",club:"QA"}),endpoint="worlds/"+w.id+"/release-audit";
 const before=await api(endpoint);assert.equal(before.backupVerification,"unverified");assert.equal(before.blocked,false);assert.equal(before.canOpen,false);
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport});const p=await ctx.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base.href);await p.getByLabel("账号").fill(name);await p.getByLabel("密码").fill(password);await p.getByRole("button",{name:"登录",exact:true}).click();await p.getByRole("button",{name:"进入俱乐部总部"}).click();
  await p.getByRole("button",{name:"检查存档与开赛条件"}).click();
  const panel=p.locator(".release374");await panel.getByText("独立备份：未核验").waitFor();await panel.getByText("存档检查通过，开赛条件待完成").waitFor();assert.equal(await panel.locator("li").count(),9);
  assert.equal(await panel.locator('span[data-status="waiting"]').count(),3);assert.equal(await p.getByRole("button",{name:"进入正式赛事",exact:true}).isEnabled(),false);
  await panel.getByRole("button",{name:"重新检查"}).click();await panel.getByText("存档检查通过，开赛条件待完成").waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));assert.deepEqual(errors,[]);
  await ctx.close();console.log("PASS 374 preflight UI",viewport);
 }
 assert.deepEqual((await api(endpoint)).checks,before.checks);
}finally{await browser.close()}
