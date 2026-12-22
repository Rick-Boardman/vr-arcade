import test from "node:test";
import assert from "node:assert/strict";
import {drawRewards,rewardIndex,rewardRecipient,distribute} from "@rb/arcade/campaign";
import {containerStep} from "@rb/arcade/interaction";

test("nested rewards skip blocked branches and consume each upgrade before the next gate",()=>{
  const rolls=[80,0,49,50,2,99],draw=()=>rolls.shift(),found=[];
  const item={base:10,width:3,stride:5,chance:50,limit:2};
  drawRewards([{chance:80,entries:[item]},item,{chance:99}],{chance:n=>draw()<n},
    entry=>found.push(rewardIndex(draw,entry)));
  assert.deepEqual(found,[17]);
  assert.equal(rolls.length,0);
  assert.equal(rewardIndex(()=>0,{...item,chance:100}),20);
  assert.throws(()=>rewardIndex(assert.fail,{...item,limit:30000}),RangeError);
  const loop={entries:[]};
  loop.entries.push(loop);
  assert.throws(()=>drawRewards([loop],{chance:()=>true},assert.fail),/nested/);
});

test("pack search wraps once and excess currency never corrupts another share",()=>{
  const party=[{space:1},{space:0},{space:0}];
  assert.equal(rewardRecipient(party,()=>1,h=>h.space),party[0]);
  assert.equal(rewardRecipient(party,()=>2,()=>false),null);
  assert.equal(rewardRecipient([],assert.fail,assert.fail),null);
  const cap=Number.MAX_SAFE_INTEGER;
  assert.deepEqual(distribute(8,[cap-1,0,4]),{balances:[cap,3,6],unclaimed:2});
  assert.throws(()=>distribute(1,[-1]),RangeError);
});

test("avoiding a trap preserves inspection without paying or granting another look",()=>{
  const chest={hazard:"wire",finding:"wire"};
  const retry=containerStep(chest,"disarm",()=>false,{avoid:()=>true});
  assert.ok(!retry.closed&&!retry.triggered&&!retry.opened);
  assert.equal(containerStep(retry,"inspect",assert.fail),null);
  const opened=containerStep(retry,"disarm",()=>true,{avoid:assert.fail});
  assert.ok(opened.opened&&!opened.triggered);
  assert.equal(containerStep(opened,"open",assert.fail),null);
  assert.ok(containerStep(retry,"disarm",()=>false,{avoid:()=>false}).triggered);
  assert.ok(containerStep(retry,"open",assert.fail,{avoid:assert.fail}).triggered);
});
