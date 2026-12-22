import test from "node:test";
import assert from "node:assert/strict";
import {ranks,inReach} from "../src/party.js";

test("ranks close gaps without changing initiative or actor references",()=>{
  const crew=[{hp:0},{hp:1},{hp:2},{hp:1}],rear=crew[3];
  const enemies=ranks(["a","b","c"],1,()=>true);
  const rows=ranks(crew,2);
  assert.equal(rows[1][0],rear);
  assert.deepEqual(inReach(rear,rows,enemies,1),[]);
  assert.deepEqual(inReach(rear,rows,enemies,2),["a"]);
  assert.deepEqual(inReach(rear,rows,enemies,3),["a","b"]);
  assert.deepEqual(inReach(crew[0],rows,enemies,5),[]);
  crew[1].hp=0;
  assert.deepEqual(inReach(rear,ranks(crew,2),enemies,1),["a"]);
  assert.equal(crew[3],rear);
});

test("mixed-width ranks, skipped targets and invalid dimensions",()=>{
  const crew=[{hp:1},{hp:0},{hp:2},{hp:3}];
  const rows=ranks(crew,2);
  assert.deepEqual(inReach(crew[3],rows,rows,2),[crew[0],crew[2]]);
  assert.deepEqual(inReach(crew[0],rows,rows,0),[]);
  assert.deepEqual(inReach(crew[0],rows,[],1),[]);
  assert.throws(()=>ranks(crew,0),RangeError);
  assert.throws(()=>inReach(crew[0],rows,rows,1.5),RangeError);
});
