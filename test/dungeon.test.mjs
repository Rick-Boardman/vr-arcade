import test from "node:test";
import assert from "node:assert/strict";
import {passage,survey,transfers,reachableCells,warpTarget,revealDoors,regionMask} from "@rb/arcade/dungeon";
import {trail} from "@rb/arcade/exploration";

test("regions follow open outgoing edges within each seed's bounds and snapshot wall changes",()=>{
  const cells=[{e:"open"},{e:"door"},{e:"open"},{e:"open"},{}];
  const at=(x,y)=>y===-1?cells[x+1]:null;
  const seed={x:-1,y:-1,left:-1,bottom:-1,width:4,height:1};
  const before=regionMask([seed],at);
  assert.equal(before(0,-1),true);
  assert.equal(before(1,-1),false);
  cells[1].e="open";
  const after=regionMask([seed,{...seed,x:2,left:2,width:1}],at);
  assert.equal(before(1,-1),false);
  assert.equal(after(1,-1),true);
  assert.equal(after(2,-1),true);
  assert.equal(after(3,-1),false);
  assert.equal(regionMask([{...seed,x:1}],at)(0,-1),false);
  assert.equal(regionMask([],at)(0,-1),false);
  assert.throws(()=>regionMask([{...seed,x:3}],at),RangeError);
  assert.throws(()=>regionMask([seed],()=>null),RangeError);
});

test("warps cross excluded cells but land only beyond them on reachable terrain",()=>{
  const cells=[{w:"door",e:"hidden"},{},{w:"wall"},{w:"open"}];
  const at=(x,y)=>y===0?cells[x]:null,wrap=[4,1];
  assert.deepEqual(reachableCells(0,0,at,{wrap}),[[0,0],[3,0],[2,0]]);
  assert.deepEqual(reachableCells(0,0,at),[[0,0]]);
  assert.deepEqual(reachableCells(-1,0,at),[]);
  assert.deepEqual(warpTarget(0,0,at,n=>{assert.equal(n,1);return 0;},
    {wrap,allowed:x=>x!==3}),[2,0]);
  assert.equal(warpTarget(0,0,at,assert.fail,{wrap,allowed:x=>x===0}),null);
  assert.throws(()=>warpTarget(0,0,at,n=>n,{wrap}),RangeError);
});

test("secret replay rejects stale, duplicate and missing faces before opening any",()=>{
  const cells=[{e:"hidden"},{w:"wall"}],at=x=>cells[x],face=[0,0,"e"];
  for(const bad of [[1,0,"w"],face,[2,0,"e"],[0,0,"constructor"]]){
    assert.throws(()=>revealDoors([face,bad],at),RangeError);
    assert.equal(cells[0].e,"hidden");
  }
  revealDoors([face],at);
  assert.deepEqual(cells,[{e:"door"},{w:"wall"}]);
});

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
