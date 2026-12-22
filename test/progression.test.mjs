import test from "node:test";
import assert from "node:assert/strict";
import {capacities,learnTiers,rollMaximum,careerRecord} from "@rb/arcade/progression";

const tiers=[["one","two"],["three"],["four","five"]];
test("delayed, capped training respects skills kept from prior roles",()=>{
  const policy={delay:2,interval:3,cap:5};
  assert.deepEqual(capacities([],tiers,{...policy,level:2}),[0,0,0]);
  assert.deepEqual(capacities([],tiers,{...policy,level:6}),[4,1,0]);
  assert.deepEqual(capacities([],tiers,{...policy,level:9}),[5,4,1]);
  assert.deepEqual(capacities(["one","five"],tiers,{...policy,level:0}),[1,0,1]);
});
test("first unlock is guaranteed, further skills depend on aptitude",()=>{
  const known=["three"],policy={score:3,sides:10};
  assert.deepEqual(learnTiers(known,tiers,[1,1,0],()=>3,policy),["one"]);
  assert.deepEqual(learnTiers(known,tiers,[1,1,1],()=>2,policy),["one","two","four","five"]);
  assert.deepEqual(known,["three"]);
  assert.throws(()=>learnTiers([],tiers,[1],()=>0,policy));
});
test("reroll totals guarantee growth even after changing roles",()=>{
  assert.equal(rollMaximum(37,()=>0,{count:3,sides:4,bonus:-2}),38);
  assert.equal(rollMaximum(5,()=>7,{count:3,sides:8,bonus:1}),27);
  assert.throws(()=>rollMaximum(1,()=>8,{count:2,sides:8}));
});
test("career records preserve separate stints and reject backward time",()=>{
  const first=careerRecord([],{role:"seer",level:6,age:20});
  const second=careerRecord(first,{role:"guard",level:2,age:25});
  assert.equal(careerRecord(second,{role:"seer",level:1,age:26}).length,3);
  assert.equal(first.length,1);
  assert.throws(()=>careerRecord(second,{role:"scout",level:1,age:24}));
});
