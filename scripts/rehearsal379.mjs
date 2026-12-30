// Run AFTER formal-season360-e2e.mjs in a dedicated local source database.
// The restore target must be a separately initialized, empty hct_restore_* database.
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {spawnSync} from "node:child_process";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import pg from "pg";
import {restoreUrl} from "./recovery379.mjs";
const source=new URL(process.env.DATABASE_URL);
assert.equal(process.env.HCT_DISPOSABLE_DB,"1");
assert.ok(["127.0.0.1","[::1]"].includes(source.hostname)&&/^\/hct_source_[a-z0-9_]+$/.test(source.pathname)&&!source.search&&!source.hash);
const target=restoreUrl(process.env.HCT_RESTORED_DATABASE_URL,"1");
assert.notEqual(source.pathname,new URL(target).pathname);
const dir=await mkdtemp(join(tmpdir(),"hct379-rehearsal-")),file=join(dir,"snapshot.hct");
const env={...process.env,HCT_BACKUP_PASSPHRASE:randomBytes(32).toString("hex")};
const run=(mode,path=file,patch={})=>spawnSync(process.execPath,["scripts/recovery379.mjs",mode,path],{env:{...env,...patch},encoding:"utf8"});
const good=(mode)=>{const r=run(mode);assert.equal(r.status,0,r.stderr);console.log(r.stdout.trim())};
const bad=(mode,path,patch,pattern)=>{const r=run(mode,path,patch);assert.notEqual(r.status,0);assert.match(r.stderr,pattern)};
try{
 let legacy=null;
 if(process.env.HCT_379_TEST_LEGACY==="1"){
  // Explicitly simulate a historical duplicate, ONLY in the disposable source.
  const c=new pg.Client({connectionString:source.href});await c.connect();
  try{
   const item=(await c.query("SELECT id,world_id,name FROM economy_items WHERE NOT relic AND state<>'destroyed' LIMIT 1")).rows[0];
   assert.ok(item);
   await c.query("BEGIN");
   await c.query("ALTER TABLE economy_items DISABLE TRIGGER economy_unique_issue350");
   await c.query("INSERT INTO economy_items(id,world_id,name,relic,state) VALUES($1,$2,$3,false,'system')",[randomUUID(),item.world_id,item.name]);
   await c.query("ALTER TABLE economy_items ENABLE TRIGGER economy_unique_issue350");
   await c.query("COMMIT");legacy=item;
  }catch(e){await c.query("ROLLBACK");throw e;}finally{await c.end();}
 }
 good("capture");good("verify");
 const a=await readFile(file);a[a.length-1]^=1;const damaged=join(dir,"damaged.hct");await writeFile(damaged,a,{mode:0o600});
 bad("verify",damaged,{},/authentication/);
 bad("verify",file,{HCT_BACKUP_PASSPHRASE:randomBytes(32).toString("hex")},/authentication/);
 bad("restore-empty-local",file,{HCT_RESTORED_DATABASE_URL:source.href},/dedicated local/);
 good("restore-empty-local");good("compare-local");
 bad("restore-empty-local",file,{},/not empty/);
 // Explicit second read confirms full-game data, not merely an empty-schema restore.
 const db=new pg.Client({connectionString:target});await db.connect();
 try{
  const result=(await db.query("SELECT (SELECT count(*) FROM formal_heroes_315)::int AS heroes,(SELECT count(*) FROM economy_items)::int AS items,(SELECT count(*) FROM formal_events_315)::int AS events,(SELECT count(*) FROM economy_ledger)::int AS ledger,(SELECT count(*) FROM formal_seasons_315 WHERE jsonb_array_length(state->'archive')>0)::int AS archived")).rows[0];
  assert.ok(result.heroes>=12&&result.items>0&&result.events>0&&result.ledger>0&&result.archived>0);
  if(legacy){
   const p=(await db.query("SELECT count(*)::int AS n FROM economy_items WHERE world_id=$1 AND name=$2 AND state<>'destroyed'",[legacy.world_id,legacy.name])).rows[0];
   assert.ok(p.n>=2);
   await assert.rejects(db.query("INSERT INTO economy_items(id,world_id,name,relic,state) VALUES($1,$2,$3,false,'system')",[randomUUID(),legacy.world_id,legacy.name]),e=>e.code==="23505");
   console.log("PASS 379 legacy copies preserved, new duplicate rejected after recovery");
  }
  console.log("PASS 379 real season, encrypted archive, row/sequence verification, tamper/wrong key, source and nonempty-target rejection",result);
 }finally{await db.end();}
}finally{await rm(dir,{recursive:true,force:true});}
