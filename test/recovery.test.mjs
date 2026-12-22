import test from "node:test";
import assert from "node:assert/strict";
import {revival,strand,rescue} from "@rb/arcade/recovery";

const rule={stages:["fallen","faded","gone"],healthy:"ready",chance:41,hp:1,cost:1,minimum:3};
const actor={status:"fallen",hp:0,hpMax:12,vitality:10};

test("revival uses the exact threshold and only charges a successful recovery",()=>{
  assert.deepEqual(revival(()=>40,actor,rule),{status:"ready",hp:1,vitality:9});
  assert.deepEqual(revival(()=>41,actor,rule),{status:"faded",hp:0,vitality:10});
  const faded={...actor,status:"faded"};
  assert.equal(revival(()=>41,faded,rule).status,"gone");
  assert.deepEqual(revival(()=>99,faded,{...rule,hp:12,cost:0,chance:100}),
    {status:"ready",hp:12,vitality:10});
  assert.equal(actor.hp,0);
  assert.equal(actor.vitality,10);
});

test("insufficient vitality ends a successful attempt, terminal and living actors never roll",()=>{
  const weak={...actor,vitality:3};
  assert.equal(revival(()=>0,weak,rule).status,"gone");
  assert.equal(revival(()=>99,weak,rule).status,"faded");
  assert.equal(revival(assert.fail,{...actor,status:"gone"},rule),null);
  assert.equal(revival(assert.fail,{...actor,hp:1},rule),null);
  assert.throws(()=>revival(assert.fail,actor,{...rule,hp:13}),RangeError);
  assert.throws(()=>revival(()=>100,actor,rule),RangeError);
});

test("partial searches preserve other floors and remaining actors across trips",()=>{
  const a={},b={},c={},guide={},lost={},point=[2,-3,0];
  const prior=new Map([[c,[1,-3,0]]]);
  const fallen=strand([a,b,lost],prior,point,h=>h!==lost);
  point[0]=3;
  assert.deepEqual(fallen.party,[]);
  assert.equal(prior.size,1);
  assert.equal(fallen.missing.size,3);
  const full=rescue([guide],fallen.missing,[2,-3,0],1);
  assert.equal(full.remaining,2);
  assert.equal(full.rescued.length,0);
  const first=rescue([guide],full.missing,[2,-3,0],2);
  assert.equal(first.party[1],a);
  assert.equal(first.remaining,1);
  assert.equal(full.missing.size,3);
  const second=rescue([guide],first.missing,[2,-3,0],2);
  assert.equal(second.rescued[0],b);
  assert.equal(second.remaining,0);
  assert.equal(second.missing.size,1);
  assert.ok(second.missing.has(c));
  assert.throws(()=>rescue([a],fallen.missing,[2,-3,0],2),/duplicate/);
  assert.throws(()=>strand([guide],prior,[NaN]),/location/);
});
