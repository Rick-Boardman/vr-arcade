import test from "node:test";
import assert from "node:assert/strict";
import {opening,disposition,retreatChance,recognize,reinforce,summon} from "@rb/arcade/encounters";
import {saved,condition,protection,drainLevels,drainAttribute,deplete,resists,damageDice,impact,contactEffects} from "@rb/arcade/effects";
import {dice} from "@rb/arcade/rules";

const draws=(...values)=>()=>values.shift();
const never=()=>assert.fail("unexpected draw");

test("immunity, resistance and a second save have distinct precedence",()=>{
  assert.ok(resists(never,{immune:true,pierce:true}));
  assert.equal(resists(never,{chance:100,pierce:true}),false);
  assert.ok(resists(draws(39),{chance:40,save:25}));
  assert.ok(resists(draws(40,24),{chance:40,save:25}));
  assert.equal(resists(draws(40,25),{chance:40,save:25}),false);
  assert.ok(resists(draws(0),{chance:40,pierce:true,save:25}));
  assert.throws(()=>resists(never,{chance:101}),RangeError);
});

test("dice protections precede rolls and damage modifiers precede flat wards",()=>{
  assert.equal(damageDice(4,{protectedBy:true}),3);
  assert.equal(damageDice(3,{protectedBy:true}),2);
  assert.equal(damageDice(3,{weak:true}),6);
  assert.equal(damageDice(3,{weak:true,protectedBy:true}),3);
  assert.equal(damageDice(3,{weak:true,immune:true}),0);
  assert.equal(impact(5,{doubles:2}),20);
  assert.equal(impact(17,{halves:2,ward:1}),4);
  assert.equal(impact(3,{ward:8}),0);
  assert.equal(impact(5,{immune:true,doubles:1}),0);
  assert.throws(()=>impact(Number.MAX_SAFE_INTEGER,{doubles:1}),RangeError);
});

test("contact wards preserve draw order and single-effect attacks pick only enabled entries",()=>{
  const hits=[{id:"a",minimum:4,sides:20,warded:true},{id:"b",enabled:false},
    {id:"c",minimum:4,sides:20},{id:"d",minimum:4,sides:20}];
  assert.deepEqual(contactEffects(draws(0,4,3),hits),["d"]);
  assert.deepEqual(contactEffects(draws(19,1,2),hits,{single:true,chance:20}),["c"]);
  assert.deepEqual(contactEffects(draws(20),hits,{single:true,chance:20}),[]);
  assert.deepEqual(contactEffects(never,[]),[]);
});

test("a peaceful offer overrides initiative and only eligible actors change sides",()=>{
  const odds={party:10,ambush:20,friendly:30};
  assert.equal(opening(draws(90,29),odds),"friendly");
  assert.equal(opening(draws(89,80,30),odds),"ambush");
  assert.equal(opening(draws(89,79,30),odds),"normal");
  assert.equal(opening(draws(90,30),odds),"party");
  assert.throws(()=>opening(never,{friendly:101}),RangeError);
  const crew=[{align:"red"},{align:"grey"}];
  assert.deepEqual(disposition(crew,draws(0,0),{from:"red",to:"blue",chance:5}),[{actor:crew[0],align:"blue"}]);
  assert.equal(crew[0].align,"red");
  assert.equal(retreatChance(2,{base:70,smallParty:5,perMissing:5,advantage:20}),100);
  assert.equal(retreatChance(2,{base:100,blocked:true}),0);
});

test("spotting handles empty slots, duplicate sightings and deterministic rolls",()=>{
  const groups=[{hidden:true}];
  const found=recognize([1,2,3],groups,draws(0,1,0,0,0,0),()=>10,{slots:2});
  assert.deepEqual(found,[{observer:2,group:groups[0]}]);
  assert.equal(groups[0].hidden,true);
  const rng=dice(42);
  assert.equal(recognize([1],groups,n=>rng.roll(1,n)-1,()=>100).length,1);
});

test("casualties keep their slots and a defeated summon can be replaced",()=>{
  const crew=[{hp:0}],opts={capacity:2};
  assert.equal(reinforce(crew,never,{...opts,heard:()=>false}),"miss");
  assert.equal(reinforce(crew,()=>({hp:4}),opts),"joined");
  assert.equal(reinforce(crew,never,opts),"skip");
  assert.equal(reinforce(crew,never,{capacity:4,liveLimit:1}),"skip");
  assert.equal(summon(crew[1],["a"],never,never),null);
  assert.deepEqual(summon(crew[0],["a","b"],draws(1),()=>6),{enemy:"b",hp:6});
});

test("saves, protection, priority and bounded losses",()=>{
  assert.equal(saved(draws(6),10,6),true);
  assert.equal(saved(draws(5),10,6),false);
  assert.equal(saved(never,10,6,protection([{bits:6}],4,"bits")),true);
  assert.equal(condition("stunned","slow",["slow","stunned"]),"stunned");
  assert.throws(()=>condition("well","slow",["slow"]));
  const hero={level:4,hp:25,hpMax:31,focus:4};
  assert.deepEqual(drainLevels(hero,2,n=>n*50),{level:2,hp:14,hpMax:14,xp:100,exhausted:false});
  assert.ok(drainLevels(hero,4,()=>0).exhausted);
  assert.deepEqual(drainAttribute(hero,"focus",5,3),{key:"focus",value:3,lost:1});
  assert.equal(drainAttribute(hero,"focus",1,4),null);
  assert.equal(hero.level,4);
});

test("item changes resolve before mutation and only affect the chosen slot",()=>{
  const pack=[{id:1},{id:2}];
  assert.equal(deplete(pack,1,0,never,never),"kept");
  assert.equal(deplete(pack,1,50,draws(50),never),"kept");
  assert.equal(deplete(pack,1,50,draws(49),()=>undefined),"unresolved");
  assert.equal(pack[1].id,2);
  assert.throws(()=>deplete(pack,1,100,draws(100),never));
  assert.equal(deplete(pack,1,100,draws(0),item=>({id:item.id+1})),"changed");
  assert.equal(deplete(pack,0,100,draws(0),()=>null),"spent");
  assert.deepEqual(pack,[{id:3}]);
});
