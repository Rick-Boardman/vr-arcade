import test from "node:test";
import assert from "node:assert/strict";
import { createCycleBlend } from "../src/cycle.js";

test("a saved position samples immediately across the wrapped seam", () => {
  const sample = createCycleBlend(4,{response:0});
  assert.deepEqual([...sample(4,0)],[.5,0,0,.5]);
  assert.deepEqual([...sample(-.5,0)],[0,0,0,1]);
  assert.deepEqual([...sample(2,0)],[0,.5,.5,0]);
  const before = sample(1.999999,0)[1];
  assert.ok(Math.abs(sample(2.000001,0)[1]-before)<.00001);
});
test("fast jumps stay normalized, allocation free and independent of frame subdivision", () => {
  const a=createCycleBlend(3), b=createCycleBlend(3);
  const result=a(.5,0);
  b(.5,0);
  assert.equal(a(2.5,0),result);
  assert.equal(result[0],1);
  a(2.5,.2);
  b(2.5,.1);
  assert.ok(Math.abs(b(2.5,.1)[0]-result[0])<1e-12);
  assert.ok(result[0]>0 && result[2]>0);
  assert.equal(result[0]+result[2],1);
});
test("invalid settings and clocks fail explicitly",()=>{
  assert.throws(()=>createCycleBlend(1), RangeError);
  assert.throws(()=>createCycleBlend(3,{transition:0}), RangeError);
  assert.throws(()=>createCycleBlend(3)(0,-1), RangeError);
});
