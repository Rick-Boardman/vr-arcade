import test from "node:test";
import assert from "node:assert/strict";
import {roaming,populationBand,alliedGroups} from "@rb/arcade/encounters";
import {rewardIndex} from "@rb/arcade/campaign";
import {attackSeries} from "@rb/arcade/combat";
import {levelOdds} from "@rb/arcade/effects";
import {damageArea} from "@rb/arcade/abilities";
import {runEvents} from "@rb/arcade/interaction";
import {siteEvents,regionOwners} from "@rb/arcade/dungeon";

test("weighted bands use one percentile roll with a final remainder",()=>{
  const choose=(value,portions)=>populationBand(size=>{
    assert.equal(size,100);
    return value;
  },["a","b","c"],{portions});
  assert.deepEqual([0,39,40,69,70,99].map(n=>choose(n,[40,30])),["a","a","b","b","c","c"]);
  assert.equal(choose(99,[100,100]),"a");
  assert.equal(choose(0,[0,0]),"c");
  assert.throws(()=>choose(10,[20]),RangeError);
  assert.throws(()=>choose(0,[100,-1]),RangeError);
});

test("the first seed claims an entire room even if its occupancy roll fails",()=>{
  const cells=[{e:"open"},{w:"open",e:"door"},{w:"open"},{}];
  const seed=x=>({x,y:0,left:0,bottom:0,width:4,height:1});
  const owner=regionOwners([seed(0),seed(1),seed(2)],(x,y)=>y===0?cells[x]:null);
  assert.deepEqual(cells.map((_,x)=>owner(x,0)),[0,0,2,undefined]);
});

test("roaming skips inactive regions, short circuits and preserves trigger priority",()=>{
  const walk={checks:[[10,1],[5,2]]},room={checks:[[3,0]]},alarm={checks:[]};
  const draws=[1,2];
  assert.equal(roaming(()=>draws.shift(),[{...room,enabled:false},walk,alarm]),walk);
  assert.equal(roaming(assert.fail,[alarm,walk]),alarm);
  assert.equal(roaming(()=>0,[walk,room]),room);
  assert.equal(roaming(()=>4,[walk]),null);
  assert.throws(()=>roaming(()=>3,[room]),RangeError);
});

test("population rows support uniform, climbing and capped escalations",()=>{
  const bands=[{base:0,width:2},{base:10,width:3,limit:2,chance:40,stride:4}];
  const rolls=[2,39,0,2],draw=()=>rolls.shift();
  assert.equal(rewardIndex(draw,populationBand(draw,bands,{advance:[4,2]})),20);
  assert.equal(rolls.length,0);
  assert.equal(populationBand(()=>0,bands),bands[0]);
  assert.equal(populationBand(n=>n-1,bands),bands[1]);
  assert.throws(()=>populationBand(()=>0,bands,{advance:[4,4]}),RangeError);
  assert.throws(()=>populationBand(()=>0,[]),RangeError);
});

test("group calls are bounded even for cycles and stop drawing at capacity",()=>{
  let calls=0;
  assert.deepEqual(alliedGroups(0,3,x=>x,who=>{calls++;return 1-who;}),[0,1,0]);
  assert.equal(calls,2);
  assert.deepEqual(alliedGroups("a",4,x=>x,()=>null),["a"]);
});

test("independent swings only roll damage on hits",()=>{
  const draws=[9,10,19],rolled=[];
  assert.deepEqual(attackSeries(()=>draws.shift(),[1,2,3],10,x=>{rolled.push(x);return x;}),
    {hits:2,damage:5});
  assert.deepEqual(rolled,[2,3]);
  assert.equal(attackSeries(()=>0,[1],0,()=>-5).damage,0);
  assert.throws(()=>attackSeries(()=>20,[1],1,assert.fail),RangeError);
});

test("level contests allow different minimums and ceilings",()=>{
  assert.equal(levelOdds(1,30,{min:25}),25);
  assert.equal(levelOdds(7,5,{base:65}),75);
  assert.equal(levelOdds(30,1,{max:95}),95);
  assert.throws(()=>levelOdds(1,1,{min:50,max:25}),RangeError);
});

test("area damage validates first, ignores casualties and counts actual loss once",()=>{
  const a={hp:2},b={hp:8},c={hp:0};
  assert.throws(()=>damageArea([a,b],t=>t===b?-1:4),RangeError);
  assert.equal(a.hp,2);
  const result=damageArea([a,b,a,c],()=>4);
  assert.deepEqual(result,{damage:6,fallen:1,hits:[{target:a,loss:2},{target:b,loss:4}]});
  assert.deepEqual([a.hp,b.hp,c.hp],[0,4,0]);
});

test("site queries preserve order and re-evaluate flags for overlapping actions",()=>{
  const records=[{world:[-2,4],disabled:true},{world:[-2,4]},{world:[0,4]},{}];
  const select=()=>siteEvents(records,-2,4,{enabled:r=>!r.disabled});
  assert.deepEqual(select(),[records[1]]);
  records[0].disabled=false;
  assert.deepEqual(select(),records.slice(0,2));
});

test("child exits resume their caller and independent calls may repeat",()=>{
  const blocks=[[1,1,"end"],["ok",false,"never"]],seen=[];
  const report=runEvents(0,id=>blocks[id],op=>{
    if(typeof op==="number")return {call:op};
    if(op===false)return false;
    seen.push(op);
  });
  assert.deepEqual(seen,["ok","ok","end"]);
  assert.deepEqual(report,{steps:7,issues:[]});
});

test("event cycles, missing blocks, depth and execution limits are observable",()=>{
  const run=options=>runEvents(0,id=>[[1,2],[0]][id],call=>({call}),options);
  assert.deepEqual(run().issues,[{id:0,reason:"cycle"},{id:2,reason:"missing"}]);
  assert.equal(run({depth:0}).issues[0].reason,"depth");
  assert.deepEqual(run({budget:1}),{steps:1,issues:[{id:1,reason:"budget"}]});
});
