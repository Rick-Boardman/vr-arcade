import test from "node:test";
import assert from "node:assert/strict";
import {cast} from "@rb/arcade/abilities";

test("area cast pays once and checks resistance on surviving targets",()=>{
  const a={hp:1}, b={hp:0}, c={hp:3};
  const seen=[];
  const result=cast(4,2,[a,b,c],{resists:t=>{seen.push(t);return t===a;}});
  assert.deepEqual(seen,[a,c]);
  assert.deepEqual(result,{points:2,spent:true,affected:[c],resisted:[a]});
  assert.equal(c.hp,3);
  assert.equal(cast(2,2,[a],{resists:()=>true}).points,0);
});

test("no eligible target or insufficient resource avoids rolls and payment",()=>{
  const opts={resists:()=>assert.fail("unexpected roll")};
  assert.equal(cast(1,2,[{hp:1}],opts).spent,false);
  const fallen={hp:0};
  assert.equal(cast(3,1,[fallen],opts).points,3);
  assert.deepEqual(cast(3,1,[fallen],{eligible:t=>!t.hp}).affected,[fallen]);
  assert.throws(()=>cast(2,-1,[]),RangeError);
  assert.throws(()=>cast(2,1,[fallen,fallen]),TypeError);
});
