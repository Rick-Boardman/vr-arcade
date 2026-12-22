import test from "node:test";
import assert from "node:assert/strict";
import {passage,survey,transfers} from "@rb/arcade/dungeon";
import {trail} from "@rb/arcade/exploration";

test("search preserves directional edges and wrapping",()=>{
  const west={dx:-1,dy:0,wall:"w",back:"e"};
  const cells=[{w:"hidden"},{e:"wall"}],at=x=>cells[x];
  const cross=kick=>passage(0,0,west,at,{wrap:[2,1],kick});
  assert.equal(passage(0,0,west,at).blocked,"edge");
  assert.equal(cross(false).blocked,"wall");
  assert.deepEqual(cross(true),{x:1,y:0,kind:"hidden",blocked:null,reveal:[[0,0,"w"]]});
  cells[1].e="hidden";
  assert.deepEqual(cross(false).reveal,[[0,0,"w"],[1,0,"e"]]);
  assert.equal(cells[0].w,"hidden");
});

test("fog stops at secrets, missing cells and walls and survives a trail restore",()=>{
  const history=trail(),at=(x,y)=>y===0&&x>=-1&&x<=2?{e:x===0?"hidden":"open",w:"open"}:null;
  assert.deepEqual(survey(history,2,0,0,3,at),[[0,0],[-1,0]]);
  assert.equal(history.position,"2,0,0");
  const restored=trail(history.save());
  assert.deepEqual(survey(restored,2,0,0,3,at),[]);
  assert.equal(restored.has(2,1,0),false);
  assert.equal(restored.has(1,-1,0),false);
  assert.deepEqual(survey(restored,1,0,0,0,at),[[0,0]]);
  assert.throws(()=>survey(restored,1,0,0,-1,at));
});

test("mandatory transfers resolve completely or expose no partial route",()=>{
  const start={floor:1,x:2,y:3},next={...start,floor:2};
  assert.deepEqual(transfers(start,p=>p.floor===1?next:null,()=>true).path,[start,next]);
  assert.deepEqual(transfers(start,p=>({...p}),()=>true),{error:"cycle",path:[]});
  assert.deepEqual(transfers(start,()=>next,p=>p.floor===1),{error:"destination",path:[]});
  assert.equal(transfers(start,()=>next,()=>true,1).error,"limit");
});
