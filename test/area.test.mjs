import test from "node:test";
import assert from "node:assert/strict";
import {area,cast} from "../src/abilities.js";

test("preview and resolution preserve row identity and charge once",()=>{
  const a={hp:1},b={hp:2},c={hp:3};
  const rows=[[a,b],[c]];
  assert.deepEqual(area(rows,"single"),[a]);
  a.hp=0;
  assert.deepEqual(area(rows,"single"),[b]);
  assert.deepEqual(area(rows,"row",1),[c]);
  assert.deepEqual(cast(3,1,area(rows,"all"),{resists:t=>t===b}),
    {spent:true,points:2,resisted:[b],affected:[c]});
  b.hp=0;
  assert.equal(cast(3,1,area(rows,"row",0)).spent,false);
  assert.deepEqual(area(rows,"all"),[c]);
});

test("overlap, custom eligibility and invalid scope",()=>{
  const rows=[[1,2],[2,3]];
  assert.deepEqual(area(rows,"all",0,x=>x>1),[2,3]);
  assert.deepEqual(area(rows,"row",5),[]);
  assert.throws(()=>area(rows,"other"),RangeError);
  assert.throws(()=>area(rows,"single",-1),RangeError);
  assert.throws(()=>area([1],"all"),TypeError);
});
