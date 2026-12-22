import test from "node:test";
import assert from "node:assert/strict";
import {trade,appraisal,transferFunds,poolFunds} from "@rb/arcade/commerce";

test("sellout releases exactly one reserve, wrapping past unlimited stock",()=>{
  const stock=[-4,-2,1,null],buy={action:"buy",price:10,balance:12};
  assert.deepEqual(trade(stock,2,buy),{ok:true,stock:[4,-2,0,null],released:0,balance:2});
  assert.deepEqual(trade(stock,3,buy).stock,stock);
  assert.deepEqual(stock,[-4,-2,1,null]);
  assert.equal(trade(stock,1,buy).reason,"unavailable");
  assert.equal(trade([0],0,buy).reason,"unavailable");
  assert.equal(trade(stock,2,{...buy,space:false}).reason,"capacity");
  assert.equal(trade(stock,2,{...buy,balance:9}).reason,"funds");
});
test("buybacks restore reserves and empty lots without changing unlimited supply",()=>{
  const sell={action:"sell",price:6,balance:5};
  assert.deepEqual(trade([-2],0,sell),{ok:true,stock:[3],released:null,balance:11});
  assert.deepEqual(trade([0],0,sell).stock,[1]);
  assert.deepEqual(trade([null],0,sell).stock,[null]);
  assert.throws(()=>trade([1],0,{...sell,balance:Number.MAX_SAFE_INTEGER}));
});
test("unknown and restricted items cannot be resold",()=>{
  assert.deepEqual(appraisal(9),{resale:0,fee:4});
  assert.equal(appraisal(9,{identified:true}).resale,4);
  assert.equal(appraisal(9,{identified:true,restricted:true}).resale,0);
  assert.deepEqual(appraisal(1,{minimumFee:30}),{fee:30,resale:0});
});
test("balance transfers and pooling conserve funds or fail without partial changes",()=>{
  assert.deepEqual(transferFunds(17,2,9),{from:8,to:11});
  assert.equal(transferFunds(1,0,2),null);
  assert.throws(()=>transferFunds(10,0,-1));
  assert.throws(()=>transferFunds(10,0,1.5));
  assert.throws(()=>transferFunds(1,Number.MAX_SAFE_INTEGER,1));
  const wallets=[30,5,7];
  assert.deepEqual(poolFunds(wallets,1),[0,42,0]);
  assert.deepEqual(wallets,[30,5,7]);
  assert.throws(()=>poolFunds([Number.MAX_SAFE_INTEGER,1],0));
});
