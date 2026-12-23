import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const dim=(key:string)=>{const b=readFileSync("public/art/v330/"+key+".png");assert.equal(b.subarray(1,4).toString(),"PNG");return [b.readUInt32BE(16),b.readUInt32BE(20)]};
test("club lobby background, identity crests and original equipment/navigation icons exist",()=>{assert.deepEqual(dim("club-hall"),[400,180]);for(const k of ["crest-a","crest-b","crest-neutral"])assert.deepEqual(dim(k),[48,48]);for(const k of ["weapon","helmet","armor","boots","ring","charm","trophy","coin","book","market","flag","forge"])assert.deepEqual(dim(k),[32,32]);assert.notDeepEqual(readFileSync("public/art/v330/crest-a.png"),readFileSync("public/art/v330/crest-b.png"))});
