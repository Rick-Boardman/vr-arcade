import test from "node:test";
import assert from "node:assert/strict";
import {seedSites,floodSites} from "../src/dungeon.js";

test("population scans wrap, avoid duplicates and stop on exhaustion",()=>{
  let draws=0;
  assert.deepEqual(seedSites(8,[1,1,5,7],19,n=>{draws++;return n-2}),[7,1,5]);
  assert.equal(draws,3);
  assert.deepEqual(seedSites(4,[],9,assert.fail),[]);
  assert.deepEqual(seedSites(4,[3],0,assert.fail),[]);
  assert.throws(()=>seedSites(5,[5],1,()=>0),RangeError);
  assert.throws(()=>seedSites(5,[3],1,()=>5),RangeError);
});

test("population and clearing respect directed edges, gaps and cycles",()=>{
  const links=[[1],[2],[1,3],[4],[5],[]];
  const tiles=new Set([1,2,4,5]);
  const active=floodSites([0,4],tiles,id=>links[id]);
  assert.deepEqual([...active],[0,4,1,5,2]);
  const room=floodSites([1],tiles,id=>links[id]);
  for(const id of room)active.delete(id);
  assert.deepEqual([...active],[0,4,5]);
  assert.equal(tiles.size,4);
});
