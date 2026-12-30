// For a stopped-source backup copied into a separate disposable Postgres instance.
// No production access; never emits row contents or credentials.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import pg from "pg";
const checkUrl=raw=>{
 const u=new URL(raw??"postgresql://invalid/missing");
 if(!["127.0.0.1","localhost","[::1]"].includes(u.hostname)||process.env.HCT_DISPOSABLE_DB!=="1")throw Error("Explicit disposable local DB required");
 return u.href;
};
const sources=[checkUrl(process.env.DATABASE_URL),checkUrl(process.env.HCT_RESTORED_DATABASE_URL)];
assert.notEqual(sources[0],sources[1],"Use a separate restored database");
async function fingerprint(url){
 const pool=new pg.Pool({connectionString:url}),c=await pool.connect();try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const tables=(await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(r=>r.tablename);
  const results={};
  for(const name of tables){
   assert.match(name,/^[a-z0-9_]+$/);
   const rows=(await c.query('SELECT to_jsonb(t)::text AS row FROM public."'+name+'" t ORDER BY to_jsonb(t)::text')).rows;
   results[name]={rows:rows.length,sha256:createHash("sha256").update(JSON.stringify(rows.map(x=>x.row))).digest("hex")};
  }
  const sequences=(await c.query("SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows;
  await c.query("ROLLBACK");return {results,sequences};
 }finally{c.release();await pool.end();}
}
const [original,restored]=await Promise.all(sources.map(fingerprint));
assert.deepEqual(restored,original,"restored tables or sequences differ");
console.log("PASS 374 backup restore: "+Object.keys(original.results).length+" tables, "+Object.values(original.results).reduce((n,t)=>n+t.rows,0)+" rows and "+original.sequences.length+" sequences; identical hashes");
