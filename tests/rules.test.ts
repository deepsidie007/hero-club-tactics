import {test} from "node:test";import assert from "node:assert/strict";import {damage} from "../src/rules.js";test("full strength while alive",()=>{assert.equal(damage(8,75,75,12),10);assert.equal(damage(8,37.5,75,12),10);assert.equal(damage(0,75,75,12),0);assert.equal(damage(8,75,75,12,0,0,0,1.3),13);assert.equal(damage(1,1,100,100),1);});

test("HP alone never scales damage, including opportunity and skill multipliers",()=>{
  for(const multiplier of [0.7,1,1.3,2.5]){
    const hit=(hp:number)=>damage(19,hp,90,8,0.2,2,1,multiplier);
    assert.ok(hit(90)>1);
    for(const hp of [1,30,45,89])assert.equal(hit(hp),hit(90));
    assert.equal(hit(0),0);
  }
});
