import test from "node:test";
import assert from "node:assert/strict";
import {chooseTactic,useTier,planGroups,planAttack,rallyTier,reinforcementSpace,reinforce} from "@rb/arcade/encounters";

test("planning snapshots living actors before shared actions are reserved",()=>{
  const a={hp:1},b={hp:1},c={hp:1};
  const groups=[{members:[{hp:0},a,b]},{members:[c]}];
  const turns=planGroups(groups,({actor,group,position,depth})=>{
    if(actor===a)reinforce(groups[1].members,()=>({hp:2}),{capacity:2});
    return actor===b?null:[actor,group,position,depth];
  });
  assert.deepEqual(turns,[[a,groups[0],0,1],[c,groups[1],0,2]]);
  assert.equal(planGroups(groups,t=>t).length,4);
  assert.throws(()=>planGroups([groups[0],groups[0]],assert.fail),/duplicate/);
});

test("ward checks precede specials and repeat after melee redirection",()=>{
  const front=["left","right"],targets=[...front,"rear"];
  assert.equal(planAttack(assert.fail,[],front),null);
  assert.deepEqual(planAttack(()=>2,targets,front,{repelled:()=>true,special:assert.fail}),
    {target:"rear",kind:"repelled"});
  assert.deepEqual(planAttack(()=>2,targets,front,{special:()=>({kind:"cast"})}),
    {target:"rear",kind:"cast"});
  assert.deepEqual(planAttack(()=>2,targets,front,{repelled:t=>t==="left"}),
    {target:"left",kind:"repelled"});
  const rolls=[1,39];
  assert.equal(planAttack(()=>rolls.shift(),targets,front,{hesitation:40}),null);
});

test("help respects both limits and restores depleted tiers toward the original ceiling",()=>{
  assert.equal(reinforcementSpace([{hp:0},{hp:1}],{capacity:3,liveLimit:3}),1);
  assert.equal(reinforcementSpace([{hp:1},{hp:1}],{capacity:3,liveLimit:2}),0);
  assert.deepEqual([0,1,2,3,4,5].map(n=>rallyTier(n,5)),[3,4,4,5,5,5]);
  assert.equal(rallyTier(0,0),0);
  assert.throws(()=>rallyTier(4,3),RangeError);
});

test("priority and independent rolls stop at the first success",()=>{
  const rolls=[75,74];
  const selected=chooseTactic(()=>rolls.shift(),[
    {available:false,chance:75},{chance:0},{chance:75},{id:"heal",chance:75},{chance:60}
  ]);
  assert.equal(selected.id,"heal");
  assert.equal(rolls.length,0);
  assert.equal(chooseTactic(()=>99,[{chance:99}]),null);
  assert.equal(chooseTactic(assert.fail,[{id:"wait"}]).id,"wait");
  assert.throws(()=>chooseTactic(()=>0,[{chance:101}]),RangeError);
});

test("temporary reductions and permanent depletion are independent",()=>{
  const rolls=[71,99,70,1],sizes=[];
  assert.deepEqual(useTier(n=>{sizes.push(n);return rolls.shift()},5,{stepDown:29,decaySides:6}),
    {tier:3,remaining:5});
  assert.deepEqual(sizes,[100,100,100,6]);
  assert.deepEqual(useTier(()=>0,1,{decaySides:3}),{tier:1,remaining:0});
  assert.throws(()=>useTier(()=>0,0,{decaySides:3}),RangeError);
});
