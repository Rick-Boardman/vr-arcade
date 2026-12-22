import test from "node:test";
import assert from "node:assert/strict";
import {hazard} from "@rb/arcade/effects";

const config={checkSides:25,difficulty:3,defense:11,base:2,count:2,sides:6};
test("a tie avoids the hazard and protection skips all dice",()=>{
  const rolls=[8];
  assert.deepEqual(hazard(()=>rolls.shift(),config),{hit:false,damage:0});
  assert.deepEqual(hazard(()=>assert.fail(),{...config,immune:true}),{hit:false,damage:0});
});
test("a failed check rolls each die once and adds base damage",()=>{
  const rolls=[9,0,5];
  assert.deepEqual(hazard(()=>rolls.shift(),config),{hit:true,damage:9});
  assert.equal(rolls.length,0);
  assert.throws(()=>hazard(()=>25,config),RangeError);
  assert.throws(()=>hazard(()=>assert.fail(),{...config,sides:0}),RangeError);
});
