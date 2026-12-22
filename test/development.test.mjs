import test from "node:test";
import assert from "node:assert/strict";
import {ageBy,grow,careerOptions,retrain} from "@rb/arcade/development";
import {containerStep,topics,reply,exchangeItem} from "@rb/arcade/interaction";

test("training preserves acquired skills and respects binding and current eligibility",()=>{
  const actor={role:"guard",level:4,xp:15,stats:{speed:6},base:{speed:4},age:30,
    skills:["spot"],gear:[{equipped:true},{bound:true,equipped:true},{bound:true,equipped:false}]};
  const job={id:"pilot",minimum:{speed:5},teaches:["spot","land"]};
  assert.deepEqual(careerOptions(actor,[job,{id:"guard"},{id:"spy",allowed:()=>false}]),[job]);
  assert.equal(retrain({...actor,stats:{}},job,1),null);
  const next=retrain(actor,job,2);
  assert.deepEqual([next.age,next.level,next.xp,next.stats.speed],[32,1,0,4]);
  assert.deepEqual(next.skills,["spot","land"]);
  assert.deepEqual(next.gear.map(i=>i.equipped),[false,true,false]);
  assert.equal(actor.gear[0].equipped,true);
  assert.equal(retrain(next,job,2),null);
});
test("time boundaries and stat changes",()=>{
  assert.deepEqual(ageBy(3,4,[7,3,5,9]),{age:7,crossed:[5,7]});
  assert.throws(()=>ageBy(0,-1));
  const result=grow({a:5,b:2},40,(_,n,age)=>age>30?-n:1,{min:2});
  assert.deepEqual(result.changed,[{key:"a",from:5,to:2}]);
});
test("inspect once, disarm, spring, or leave",()=>{
  const s=containerStep({hazard:"wire"},"inspect",()=>"hidden");
  assert.equal(containerStep(s,"inspect",()=>assert.fail()),null);
  const open=containerStep(s,"disarm",()=>false);
  assert.ok(open.triggered);
  assert.equal(containerStep(open,"open"),null);
  assert.equal(containerStep(s,"disarm",()=>true).triggered,false);
  assert.equal(containerStep(s,"leave").opened,false);
  assert.equal(containerStep({},"open").triggered,false);
});
test("conversation guards and item exchange survive serialization",()=>{
  const script=[{stage:0,keyword:"ask",next:1,response:"offer"}];
  assert.equal(topics(script,0).length,1);
  assert.equal(reply(script,0,"ask").stage,1);
  assert.equal(reply(script,1,"ask"),null);
  const state={items:[{id:1,equipped:true},{id:1}],completed:[]};
  const offer={id:"gift",accept:i=>i.id===1,give:{id:2}};
  const next=exchangeItem(state,offer);
  assert.deepEqual(next.items.map(i=>i.id),[1,2]);
  assert.equal(exchangeItem(JSON.parse(JSON.stringify(next)),offer),null);
  assert.equal(exchangeItem({...state,items:[{id:1,bound:true}]},offer),null);
});
