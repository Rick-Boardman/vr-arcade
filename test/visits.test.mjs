import test from "node:test";
import assert from "node:assert/strict";
import {clearSites,leaveGroups,resumeGroups,spendEncounter} from "@rb/arcade/visits";
import {periodicEffects} from "@rb/arcade/effects";
import {checkpoint,commitSlot} from "@rb/arcade/checkpoints";
import {corridorSvg} from "@rb/arcade/corridor";
import {gridPick,recordChanges,filterRecords} from "@rb/arcade/inspection";

test("connected sites share survivors and spend a quota only on creation",()=>{
  const visit={active:new Set([1,2,3]),cleared:new Set(),guards:new Map()};
  const quotas=new Map();
  assert.ok(spendEncounter(quotas,"boss",1));
  const groups=[{members:[{hp:0},{hp:3,sleep:1,casts:0}]},{members:[]}];
  leaveGroups(visit,2,groups,g=>{g.members[0].sleep=0;return g;});
  assert.equal(groups[0].members[1].sleep,1);
  assert.deepEqual(resumeGroups(visit,[1,2]),[{members:[{hp:3,sleep:0,casts:0}]}]);
  assert.equal(resumeGroups(visit,[2]),null);
  leaveGroups(visit,1,groups);
  clearSites(visit,[1,2]);
  assert.equal(visit.guards.size,0);
  assert.deepEqual([...visit.cleared],[1,2]);
  assert.deepEqual([...visit.active],[3]);
  assert.equal(spendEncounter(quotas,"boss",1),false);
  assert.equal(spendEncounter(quotas,"other",-1),true);
});

test("step and round pulses combine before limits, battle end removes sleep",()=>{
  const effects=[{on:["step"],change:-2,turns:1},{on:["round","step"],change:1},
    {on:["round"],until:["end"],turns:3}];
  const a=periodicEffects(4,5,"round",effects);
  assert.equal(a.hp,5);
  assert.equal(a.active[2].turns,2);
  const b=periodicEffects(a.hp,5,"step",a.active);
  assert.equal(b.hp,4);
  assert.deepEqual(b.expired,[effects[0]]);
  assert.equal(periodicEffects(0,5,"end",b.active).expired.length,1);
  assert.equal(periodicEffects(0,5,"round",effects).hp,0);
});

test("separate checkpoints, stale writes and deletes, failed writes",()=>{
  const map=new Map();
  const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const slots={key:"game",auto:null,checkpoint:null};
  assert.ok(checkpoint(store,slots,"one"));
  assert.ok(checkpoint(store,slots,"backup",true));
  map.set("game","newer");
  assert.equal(checkpoint(store,slots,"two"),false);
  assert.equal(commitSlot(store,"game","one",null),false);
  assert.equal(slots.auto,"one");
  assert.equal(map.get("game"),"newer");
  assert.ok(commitSlot(store,"game","newer",null));
  assert.equal(map.get("game.checkpoint"),"backup");
  store.setItem=()=>{throw Error("full");};
  assert.throws(()=>checkpoint(store,slots,"other",true),/full/);
  assert.equal(slots.checkpoint,"backup");
});

test("sight ends at a door or range limit and facing stays text",()=>{
  const read=d=>({left:"hidden",right:"wall",front:["open","door"][d]??assert.fail()});
  const svg=corridorSvg(read,{falloff:1,facing:'"><script>'});
  assert.match(svg,/opacity="0.5"/);
  assert.match(svg,/#efc174/);
  assert.doesNotMatch(svg,/<script>/);
  assert.doesNotMatch(corridorSvg(read,{depth:1}),/#efc174/);
});

test("pick padded maps, search records and locate edited and missing values",()=>{
  const layout={pad:2,size:10,rows:2,cols:3};
  assert.deepEqual(gridPick(22,12,layout),{row:1,col:2});
  assert.equal(gridPick(32,12,layout),null);
  assert.deepEqual(filterRecords([{id:"Ax"}]," a ",r=>r.id),[{id:"Ax"}]);
  assert.deepEqual(recordChanges({a:[1,2]},{a:[3]}),[
    {path:["a","0"],left:1,right:3},{path:["a","1"],left:2,right:undefined}]);
  assert.equal(recordChanges({a:[]},{a:{}}).length,1);
});
