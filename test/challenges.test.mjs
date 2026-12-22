import test from "node:test";
import assert from "node:assert/strict";
import {chargeParty} from "../src/commerce.js";
import {challengeStep} from "../src/interaction.js";

test("fees leave other wallets intact and fail without partial debits",()=>{
  const funds=[2,0,7,4];
  assert.deepEqual(chargeParty(funds,6),[0,0,3,4]);
  assert.deepEqual(chargeParty(funds,13),[0,0,0,0]);
  assert.equal(chargeParty(funds,14),null);
  assert.deepEqual(funds,[2,0,7,4]);
  assert.throws(()=>chargeParty([8,-1],5),RangeError);
  assert.throws(()=>chargeParty(funds,0.5),RangeError);
});

test("hints persist on retry and a solution is final",()=>{
  const hinted=challengeStep({},"hint");
  const missed=challengeStep(hinted,"answer",false);
  assert.equal(challengeStep(missed,"hint"),null);
  const solved=challengeStep(JSON.parse(JSON.stringify(missed)),"answer",true);
  assert.deepEqual(solved,{hinted:true,attempts:2,solved:true,unaided:false});
  assert.equal(challengeStep(solved,"answer",true),null);
  assert.equal(challengeStep({},"answer",true).unaided,true);
  assert.equal(challengeStep({},"answer"),null);
});
