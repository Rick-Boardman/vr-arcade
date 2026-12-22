import test from "node:test";
import assert from "node:assert/strict";
import {passage,passageEdits,switchFlag} from "../src/dungeon.js";

test("a switch reads one bank and plans a change in another",()=>{
  const a=new Set([1]),b=new Set([2]);
  assert.equal(switchFlag(a,[1,2],true,b,2,"toggle"),null);
  assert.equal(switchFlag(a,[1],true,b,2,"toggle"),false);
  assert.equal(switchFlag(a,[2,3],false,b,1,"set"),true);
  assert.equal(switchFlag(a,[1],true,a,1,"clear"),false);
  assert.ok(a.has(1)&&b.has(2));
  assert.throws(()=>switchFlag(a,[],true,b,1,"bad"),TypeError);
});

test("edge changes are reciprocal, bounded and staged",()=>{
  const cells=[{e:"wall"},{w:"wall"}];
  const at=(x,y)=>y===0?cells[x]:null;
  const changes=passageEdits(0,0,{e:"open",n:"door"},at);
  assert.equal(changes.length,2);
  assert.equal(cells[0].e,"wall");
  for(const [x,y,side,value] of changes)at(x,y)[side]=value;
  assert.equal(passage(1,0,{dx:-1,dy:0,wall:"w",back:"e"},at).blocked,null);
  assert.deepEqual(passageEdits(0,0,{w:"hidden"},at,{wrap:[2,1]}),
    [[0,0,"w","hidden"],[1,0,"e","hidden"]]);
  assert.throws(()=>passageEdits(0,0,{e:"open",s:"bad"},at),TypeError);
  assert.throws(()=>passageEdits(0,1,{},at),RangeError);
});
