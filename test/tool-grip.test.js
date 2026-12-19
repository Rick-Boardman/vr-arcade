import test from "node:test";
import assert from "node:assert/strict";
import {createToolGrip} from "../src/presentation.js";

function hand(){
  const vector=()=>({set(...v){this.value=v;}});
  return {position:vector(),rotation:vector()};
}
test("one and two hand sockets, sliding, release and invalid profiles",()=>{
  const primary=hand(), support=hand(), open=hand();
  const grip={at:[0,0,0]};
  const pose=createToolGrip({primary,support,relaxed:[open],profiles:{
    hammer:{primary:grip},
    shovel:{primary:{...grip,rotation:[1,2,3],order:"XZY"},support:{at:[0,1,0],end:[0,2,0]}}
  }});
  pose("shovel",.5);
  assert.deepEqual(support.position.value,[0,1.5,0]);
  assert.deepEqual(primary.rotation.value,[1,2,3,"XZY"]);
  pose("hammer");
  assert.deepEqual(primary.rotation.value,[0,0,0,"XYZ"]);
  assert.deepEqual([primary.visible,support.visible,open.visible],[true,false,false]);
  pose(null);
  assert.deepEqual([primary.visible,support.visible,open.visible],[false,false,true]);
  assert.throws(()=>pose("unknown"),/unknown grip/);
  assert.throws(()=>pose("hammer",NaN),/finite/);
  assert.throws(()=>createToolGrip({primary,profiles:{bad:{primary:{at:[0,1]}}}}),/coordinates/);
});
