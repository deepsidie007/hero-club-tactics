import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {seal,unseal,restoreUrl} from "../scripts/recovery379.mjs";
const pass="disposable-test-passphrase-only-379";
const data=['{"id":9223372036854775807,"private":"sample-secret-record"}'];
const archive={format:"hct379-v1",createdAt:"2026-12-30T00:00:00Z",schema:"sample-hash",tables:[{name:"users",rows:data,hash:createHash("sha256").update(JSON.stringify(data)).digest("hex")}],sequences:[{name:"ledger_seq",value:"9223372036854775807",called:false}]};
test("encrypted backup is randomized and preserves JSON bigint text exactly",()=>{
 const a=seal(archive,pass),b=seal(archive,pass);
 assert.ok(!a.includes(Buffer.from("sample-secret-record")));assert.notDeepEqual(a,b);
 assert.deepEqual(unseal(a,pass),archive);
});
test("incorrect password, modified ciphertext, truncation and digest mismatch fail",()=>{
 const a=seal(archive,pass),bad=Buffer.from(a);bad[bad.length-1]^=1;
 assert.throws(()=>unseal(a,pass+"wrong"),/authentication/);assert.throws(()=>unseal(bad,pass),/authentication/);
 assert.throws(()=>unseal(a.subarray(0,22),pass),/Invalid/);
 assert.throws(()=>unseal(seal({...archive,tables:[{...archive.tables[0],hash:"bad"}]},pass),pass),/digest/);
 assert.throws(()=>seal(archive,"short"),/passphrase/);
});
test("restore requires explicit disposable local name, disallows connection options",()=>{
 assert.equal(restoreUrl("postgresql://hctqa@127.0.0.1:5555/hct_restore_379","1"),"postgresql://hctqa@127.0.0.1:5555/hct_restore_379");
 for(const url of ["postgresql://db.railway.internal/hct_restore_379","postgresql://127.0.0.1/postgres","postgresql://127.0.0.1/hct_restore_379?host=remote","postgresql://localhost/hct_restore_379"])assert.throws(()=>restoreUrl(url,"1"));
 assert.throws(()=>restoreUrl("postgresql://127.0.0.1/hct_restore_379","0"));
});
