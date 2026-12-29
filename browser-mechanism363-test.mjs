import assert from "node:assert/strict";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const base=new URL(process.env.HCT_TEST_URL??"http://127.0.0.1:5191");assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname));
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??"/tmp/chromium",args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],headless:true});
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport}),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base.href);
 await page.getByRole("button",{name:"平衡报告"}).click();await page.getByRole("button",{name:"打开机制验证沙盘"}).click();const lab=page.getByRole("dialog",{name:"机制验证沙盘"});await lab.waitFor();
 await lab.getByLabel("沙盘测试英雄").selectOption("wind");await lab.getByLabel("沙盘行动目标").selectOption("76");await lab.getByRole("button",{name:"核心技能",exact:true}).click();
 await lab.getByLabel("沙盘行动目标").selectOption("76");await lab.getByRole("button",{name:"普通攻击",exact:true}).click();
 await lab.getByText("第 1 轮 · 行动 2").waitFor();await lab.getByLabel("沙盘行动目标").selectOption("62");await lab.getByRole("button",{name:/^移动 [0-9]+ AP$/}).click();await lab.getByText("第 1 轮 · 行动 3").waitFor();
 await lab.getByLabel("沙盘规则").selectOption("reference");await lab.getByText("第 1 轮 · 行动 0").waitFor();await lab.getByLabel("沙盘测试英雄").selectOption("mechanic");await lab.getByLabel("沙盘地图").selectOption("duelGrove");await lab.getByLabel("沙盘行动目标").selectOption("62");await lab.getByRole("button",{name:"核心技能",exact:true}).click();
 await lab.getByText("第 1 轮 · 行动 1").waitFor();await lab.getByRole("button",{name:"重开同一局"}).click();await lab.getByText("第 1 轮 · 行动 0").waitFor();await lab.getByRole("button",{name:"关闭沙盘"}).click();await page.getByRole("heading",{name:"V3.0.62 · 英雄机制专项"}).waitFor();assert.equal(errors.length,0,errors.join("; "));
 await page.close();console.log("PASS",viewport.width,viewport.height);
}}finally{await browser.close()}
