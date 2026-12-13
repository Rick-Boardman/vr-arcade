import test from "node:test";
import assert from "node:assert/strict";
import { bipedSides, walkCycle, solveStride } from "../src/gait.js";

test("a toe crossing the center stays on its connected boot", () => {
  const x = [-.15,-.13,.02,.17,.13,.01];
  const g = {attributes:{position:{count:6,getX:i=>x[i],getY:()=>0,getZ:i=>i}}};
  assert.deepEqual([...bipedSides(g,.65)],[-1,-1,-1,1,1,1]);
});
test("alternate feet lift mid-step and settle smoothly", () => {
  const pose = walkCycle({},0.25,1,1);
  assert.ok(pose.swing>.99 && Math.abs(pose.lift)<1e-6);
  walkCycle(pose,.25,.1,1);
  assert.ok(pose.lift<-.99);
  walkCycle(pose,0,.02,1);
  assert.ok(pose.lift<-.5);
  walkCycle(pose,0,1,1);
  assert.ok(Math.abs(pose.lift)<1e-6);
});

test("support height is constant and the swing leg clears it",()=>{
  const height=p=>.42*(Math.cos(p.hip)+Math.cos(p.shin));
  const h=height(solveStride(0,0));
  for(let i=-10;i<=10;i++){
    const p=solveStride(i/10,-1);
    assert.ok(Math.abs(height(p)-h)<1e-8);
    assert.ok(Math.abs(.42*(Math.sin(p.hip)+Math.sin(p.shin))-.02*i)<1e-8);
  }
  assert.ok(height(solveStride(0,1))<h-.09);
  assert.throws(()=>solveStride(0,0,.25,0));
});
