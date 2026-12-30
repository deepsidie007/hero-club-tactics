// Operator-only logical backup of the app's public schema, not a physical server backup.
// Never imported by the web server; no HTTP endpoints or credentials/row data in logs.
import pg from "pg";
import {createCipheriv,createDecipheriv,createHash,randomBytes,scryptSync} from "node:crypto";
import {gzipSync,gunzipSync} from "node:zlib";
import {mkdir,writeFile,readFile,stat,realpath} from "node:fs/promises";
import {resolve,dirname,basename,relative,isAbsolute} from "node:path";
import {fileURLToPath} from "node:url";
const MAGIC=Buffer.from("HCT379\0"), MAX=64*1024*1024;
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const insist=(ok,message)=>{if(!ok)throw new Error(message);};
const ident=x=>{insist(typeof x==="string"&&/^[a-z_][a-z0-9_]*$/.test(x),"Unsupported schema identifier");return '"'+x+'"';};
const table=x=>"public."+ident(x);
function key(pass,salt) {
 insist(typeof pass==="string"&&pass.length>=24,"Set HCT_BACKUP_PASSPHRASE to a strong private passphrase (24+ characters)");
 return scryptSync(pass,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024});
}
export function seal(snapshot,pass){
 const plain=Buffer.from(JSON.stringify(snapshot));insist(plain.length<=MAX,"Snapshot exceeds logical tool limit; use native pg_dump");
 const salt=randomBytes(16),iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key(pass,salt),iv);
 cipher.setAAD(MAGIC);
 const ciphertext=Buffer.concat([cipher.update(gzipSync(plain)),cipher.final()]);
 return Buffer.concat([MAGIC,salt,iv,cipher.getAuthTag(),ciphertext]);
}
export function unseal(buf,pass){
 insist(buf.length>51&&buf.length<=MAX+65536&&buf.subarray(0,MAGIC.length).equals(MAGIC),"Invalid or oversized HCT archive");
 let snapshot;
 try{
  const i=MAGIC.length,dec=createDecipheriv("aes-256-gcm",key(pass,buf.subarray(i,i+16)),buf.subarray(i+16,i+28));
  dec.setAAD(MAGIC);dec.setAuthTag(buf.subarray(i+28,i+44));
  snapshot=JSON.parse(gunzipSync(Buffer.concat([dec.update(buf.subarray(i+44)),dec.final()]),{maxOutputLength:MAX}).toString("utf8"));
 }catch{throw new Error("Archive authentication/decompression failed (wrong key or damaged archive)");}
 insist(snapshot?.format==="hct379-v1"&&Array.isArray(snapshot.tables)&&Array.isArray(snapshot.sequences)&&typeof snapshot.schema==="string","Unsupported archive format");
 for(const t of snapshot.tables){ident(t.name);insist(Array.isArray(t.rows)&&t.rows.every(r=>typeof r==="string")&&digest(t.rows)===t.hash,"Table digest mismatch");}
 insist(new Set(snapshot.tables.map(t=>t.name)).size===snapshot.tables.length,"Duplicate table");
 for(const s of snapshot.sequences){ident(s.name);insist(/^-?\d+$/.test(s.value)&&typeof s.called==="boolean","Invalid sequence");}
 return snapshot;
}
export function restoreUrl(raw,flag){
 insist(flag==="1","Explicit HCT_DISPOSABLE_DB=1 required");
 const u=new URL(raw);
 insist((u.protocol==="postgres:"||u.protocol==="postgresql:")&&["127.0.0.1","[::1]"].includes(u.hostname)&&/^\/hct_restore_[a-z0-9_]+$/.test(u.pathname)&&!u.search&&!u.hash,"Restore/compare requires dedicated local DB named hct_restore_* with no URL options");
 return u.href;
}
async function schema(c){
 const names=(await c.query("SELECT c.relname AS name,c.relkind,c.relispartition FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','f','m') ORDER BY c.relname")).rows;
 insist(names.length&&names.every(t=>t.relkind==="r"&&!t.relispartition),"Unsupported partition, foreign or materialized relation");
 const list=names.map(t=>t.name);list.forEach(ident);
 for(const required of ["users","sessions","worlds","clubs","wallets","formal_seasons_315","economy_items","formal_events_315","formal_heroes_315","economy_ledger","world_restore_votes_369"])
  insist(list.includes(required),"App schema is not fully initialized");
 const columns=(await c.query(`SELECT c.relname AS name,a.attname AS col,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull AS required,a.attgenerated AS generated,a.attidentity AS identity,pg_get_expr(d.adbin,d.adrelid) AS default
 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
 WHERE n.nspname='public' AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`)).rows;
 insist(columns.every(a=>!a.generated&&!a.identity),"Generated/identity columns require native pg_dump");
 const constraints=(await c.query(`SELECT c.relname AS name,k.conname AS constraint_name,pg_get_constraintdef(k.oid,true) AS definition,k.contype AS kind,p.relname AS parent,pn.nspname AS parent_schema
 FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_class p ON p.oid=k.confrelid LEFT JOIN pg_namespace pn ON pn.oid=p.relnamespace WHERE n.nspname='public' ORDER BY c.relname,k.conname`)).rows;
 const indexes=(await c.query("SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname")).rows;
 const seq=(await c.query(`SELECT sequencename AS name,data_type,start_value::text,min_value::text,max_value::text,increment_by::text,cycle,cache_size::text FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename`)).rows;
 insist(seq.every(s=>!s.cycle&&BigInt(s.increment_by)>0n&&s.cache_size==="1"),"Unsupported sequence; use native pg_dump");
 const triggers=(await c.query("SELECT c.relname AS name,t.tgname AS trigger,t.tgenabled AS enabled,pg_get_triggerdef(t.oid,true) AS definition,pg_get_functiondef(t.tgfoid) AS function FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal ORDER BY c.relname,t.tgname")).rows;
 // The existing uniqueness trigger prevents creation of new copies but permits legacy copies.
 // In a locked and verified empty disposable target only, suspend this exact trigger during import.
 insist(triggers.length===1&&triggers[0].name==="economy_items"&&triggers[0].trigger==="economy_unique_issue350"&&triggers[0].enabled==="O","Unknown application trigger state; use native pg_dump");
 const deps=new Map(list.map(n=>[n,new Set()]));
 for(const f of constraints.filter(k=>k.kind==="f")){insist(f.parent_schema==="public"&&deps.has(f.parent),"Unsupported cross-schema reference");if(f.parent===f.name){insist(f.name==="economy_deals_351"&&f.constraint_name==="economy_deals_351_parent_id_fkey","Unknown self reference");continue;}deps.get(f.name).add(f.parent);}
 const order=[];
 while(order.length<list.length){const next=list.find(n=>!order.includes(n)&&[...deps.get(n)].every(p=>order.includes(p)));insist(next,"Cyclic dependencies require native pg_dump");order.push(next);}
 return {hash:digest({columns,constraints,indexes,seq,triggers}),order,sequences:seq.map(s=>s.name)};
}
async function rows(c,name){return (await c.query("SELECT to_jsonb(t)::text AS data FROM "+table(name)+" t ORDER BY to_jsonb(t)::text COLLATE \"C\"")).rows.map(r=>r.data);}
async function readSequence(c,name){return {name,...(await c.query("SELECT last_value::text AS value,is_called AS called FROM "+table(name))).rows[0]};}
async function session(c,kind){
 await c.query(kind==="capture"?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN");
 await c.query("SET LOCAL row_security=off; SET LOCAL search_path=public,pg_catalog; SET LOCAL TIME ZONE 'UTC'; SET LOCAL statement_timeout='60s'; SET LOCAL lock_timeout='5s'");
}
export async function capture(c){
 await session(c,"capture");
 try{
  const s=await schema(c),tables=[],sequences=[];let bytes=0;
  for(const name of s.order){const data=await rows(c,name);bytes+=data.reduce((a,r)=>a+Buffer.byteLength(r),0);insist(bytes<=MAX,"Snapshot exceeds logical tool limit");tables.push({name,rows:data,hash:digest(data)});}
  // nextval is not MVCC: source writes may advance sequences; gaps are safe, exact data is snapshot-consistent.
  for(const name of s.sequences)sequences.push(await readSequence(c,name));
  await c.query("COMMIT");
  return {format:"hct379-v1",createdAt:new Date().toISOString(),schema:s.hash,tables,sequences};
 }catch(e){await c.query("ROLLBACK");throw e;}
}
async function verifySchema(c,snapshot){
 const s=await schema(c);
 insist(s.hash===snapshot.schema&&JSON.stringify(s.order)===JSON.stringify(snapshot.tables.map(t=>t.name))&&JSON.stringify(s.sequences)===JSON.stringify(snapshot.sequences.map(t=>t.name)),"Schema differs; initialize matching app version in a fresh local DB");
 return s;
}
async function compare(c,snapshot){
 await verifySchema(c,snapshot);
 for(const t of snapshot.tables)insist(digest(await rows(c,t.name))===t.hash,"Restored table differs: "+t.name);
 for(const seq of snapshot.sequences)insist(JSON.stringify(await readSequence(c,seq.name))===JSON.stringify(seq),"Restored sequence differs: "+seq.name);
}
export async function restoreEmpty(c,snapshot){
 await session(c,"restore");
 try{
  const s=await verifySchema(c,snapshot);
  // Prevent concurrent writes/DDL during the restore drill. Never TRUNCATE or DELETE.
  await c.query("LOCK TABLE "+s.order.map(table).join(", ")+" IN ACCESS EXCLUSIVE MODE");
  await verifySchema(c,snapshot);
  for(const t of snapshot.tables)insist(!(await c.query("SELECT EXISTS(SELECT 1 FROM "+table(t.name)+" LIMIT 1) AS nonempty")).rows[0].nonempty,"Target is not empty; refusing restore");
  await c.query("ALTER TABLE public.economy_items DISABLE TRIGGER economy_unique_issue350");
  for(const t of snapshot.tables)if(t.rows.length)
   await c.query("INSERT INTO "+table(t.name)+" SELECT * FROM jsonb_populate_recordset(NULL::"+table(t.name)+",$1::jsonb)",["["+t.rows.join(",")+"]"]);
  await c.query("ALTER TABLE public.economy_items ENABLE TRIGGER economy_unique_issue350");
  for(const t of snapshot.tables)insist(digest(await rows(c,t.name))===t.hash,"Restored table differs: "+t.name);
  for(const seq of snapshot.sequences)await c.query("SELECT setval($1::regclass,$2::bigint,$3)",[table(seq.name),seq.value,seq.called]);
  await compare(c,snapshot);
  await c.query("COMMIT");
 }catch(e){await c.query("ROLLBACK");throw e;}
}
async function withDB(url,fn){const c=new pg.Client({connectionString:url,connectionTimeoutMillis:8000});await c.connect();try{return await fn(c);}finally{await c.end();}}
const summary=s=>({createdAt:s.createdAt,tables:s.tables.length,rows:s.tables.reduce((a,t)=>a+t.rows.length,0),sequences:s.sequences.length});
async function main(){
 const [mode,file,...rest]=process.argv.slice(2);
 insist(["capture","verify","restore-empty-local","compare-local"].includes(mode)&&file&&!rest.length,"Usage: recovery379.mjs capture|verify|restore-empty-local|compare-local PRIVATE_ARCHIVE.hct");
 const pass=process.env.HCT_BACKUP_PASSPHRASE;
 if(mode==="capture"){
  insist(process.env.DATABASE_URL,"Set DATABASE_URL securely");
  key(pass,Buffer.alloc(16)); // fail before connecting
  const dest=resolve(file),parent=dirname(dest);await mkdir(parent,{recursive:true,mode:0o700});
  const actual=await realpath(parent),repo=resolve(dirname(fileURLToPath(import.meta.url)),".."),rel=relative(repo,actual);
  insist(rel.startsWith(".."+"/")||isAbsolute(rel),"Archive directory must be outside the game repository");
  insist(((await stat(actual)).mode&0o077)===0,"Archive directory must be private (0700)");
  const snapshot=await withDB(process.env.DATABASE_URL,capture);
  const encrypted=seal(snapshot,pass);unseal(encrypted,pass);
  await writeFile(resolve(actual,basename(dest)),encrypted,{mode:0o600,flag:"wx"});
  console.log("Encrypted archive created; restore drill still required",summary(snapshot));return;
 }
 insist((await stat(file)).size<=MAX+65536,"Archive exceeds supported size");
 const snapshot=unseal(await readFile(file),pass);
 if(mode==="verify"){console.log("Archive authenticated; restore drill still required",summary(snapshot));return;}
 const url=restoreUrl(process.env.HCT_RESTORED_DATABASE_URL,process.env.HCT_DISPOSABLE_DB);
 if(mode==="restore-empty-local")await withDB(url,c=>restoreEmpty(c,snapshot));
 // Reconnect and independently verify committed state.
 await withDB(url,async c=>{await session(c,"capture");try{await compare(c,snapshot);}finally{await c.query("ROLLBACK");}});
 console.log("Verified isolated local recovery",summary(snapshot));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{
 // Only our explicit errors, never PostgreSQL error/detail (may contain sensitive row values).
 console.error("Recovery failed:",e?.code?"Database/file operation rejected; check authorized environment privately":e instanceof Error?e.message:"Unknown error");process.exitCode=1;
});
