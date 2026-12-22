import test from "node:test";
import assert from "node:assert/strict";
import {studyItem,bindCurse,discardCurse,equip,powerChange} from "@rb/arcade/inventory";

test("identification and binding resolve independently on exact boundaries",()=>{
  const item={id:1,identified:false},rule={chance:14,exposure:32,cursed:true};
  for(const first of [85,86])for(const second of [31,32]){
    const rolls=[first,second];
    const result=studyItem(item,()=>rolls.shift(),rule);
    assert.equal(result.identified,first===86);
    assert.equal(!!result.bound,second===31);
    assert.equal(!!result.cursed,second===31);
    assert.equal(rolls.length,0);
  }
  const safe=studyItem(item,()=>0,{...rule,cursed:false,chance:100});
  assert.ok(safe.identified&&!safe.bound);
  assert.equal(studyItem(safe,assert.fail,rule),safe);
  assert.deepEqual(item,{id:1,identified:false});
});

test("binding locks equipped slots and removal charges exactly once",()=>{
  const base={id:1,slot:"hand",equipped:true};
  const pack=[bindCurse(base),{id:2,slot:"hand"}];
  assert.equal(equip(pack,2),pack);
  assert.equal(discardCurse(pack,0,9,10),null);
  assert.equal(discardCurse(pack,1,10,10),null);
  const next=discardCurse(pack,0,20,10);
  assert.deepEqual(next,{pack:[pack[1]],balance:10});
  assert.equal(discardCurse(next.pack,0,10,10),null);
  assert.ok(!base.bound&&pack.length===2);
});

test("permanent powers reject partial gains, underflow and unsafe totals",()=>{
  const actor={skill:17,gold:Number.MAX_SAFE_INTEGER};
  assert.deepEqual(powerChange(actor,"skill",1,{max:18}),{key:"skill",before:17,value:18});
  assert.equal(powerChange(actor,"skill",2,{max:18}),null);
  assert.equal(powerChange(actor,"skill",-2,{min:16}),null);
  assert.equal(powerChange(actor,"gold",1),null);
  assert.equal(actor.skill,17);
  assert.throws(()=>powerChange(actor,"absent",1),RangeError);
});
