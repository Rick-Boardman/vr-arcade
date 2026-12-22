import test from "node:test";
import assert from "node:assert/strict";
import {chooseTactic,useTier} from "../src/encounters.js";

test("priority and independent rolls stop at the first success",()=>{
  const rolls=[75,74];
  const selected=chooseTactic(()=>rolls.shift(),[
    {available:false,chance:75},{chance:0},{chance:75},{id:"heal",chance:75},{chance:60}
  ]);
  assert.equal(selected.id,"heal");
  assert.equal(rolls.length,0);
  assert.equal(chooseTactic(()=>99,[{chance:99}]),null);
  assert.equal(chooseTactic(assert.fail,[{id:"wait"}]).id,"wait");
  assert.throws(()=>chooseTactic(()=>0,[{chance:101}]),RangeError);
});

test("temporary reductions and permanent depletion are independent",()=>{
  const rolls=[71,99,70,1],sizes=[];
  assert.deepEqual(useTier(n=>{sizes.push(n);return rolls.shift()},5,{stepDown:29,decaySides:6}),
    {tier:3,remaining:5});
  assert.deepEqual(sizes,[100,100,100,6]);
  assert.deepEqual(useTier(()=>0,1,{decaySides:3}),{tier:1,remaining:0});
  assert.throws(()=>useTier(()=>0,0,{decaySides:3}),RangeError);
});
