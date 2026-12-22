import test from "node:test";
import assert from "node:assert/strict";
import {relationship,consequence,standing,negotiate} from "@rb/arcade/relations";

test("once-only events survive save round trips and do not overwrite later hostility",()=>{
  const initial=relationship(),gift={once:"parcel",delta:15};
  const met=consequence(initial,gift);
  const angry=consequence(met,{delta:-40,hostile:true});
  const resumed=relationship(JSON.parse(JSON.stringify(angry)));
  assert.deepEqual(consequence(resumed,gift),angry);
  assert.equal(consequence(resumed,{hostile:false}).trust,-25);
  assert.deepEqual(initial,{trust:0,credits:[],hostile:false});
  assert.throws(()=>relationship({credits:["x","x"]}));
  assert.throws(()=>relationship({hostile:1}));
});

test("peer influence is bounded and never counts a resident twice",()=>{
  const a=relationship({trust:75}),b=relationship({trust:-31});
  assert.equal(standing(a,[b]),60);
  assert.equal(standing(a,[b],{share:0}),75);
  assert.equal(standing(a,[relationship({trust:80})]),100);
  assert.equal(consequence(b,{delta:-90}).trust,-100);
  assert.throws(()=>standing(a,[a]));
  assert.throws(()=>standing(a,[b,b]));
});

test("negotiation respects whole coins, hostility, explicit consent and funds",()=>{
  const quote={price:51,discount:10,offer:45,balance:60};
  assert.deepEqual(negotiate(quote),{status:"counter",minimum:46,paid:0,balance:60});
  assert.deepEqual(negotiate({...quote,offer:46}),{status:"accepted",minimum:46,paid:46,balance:14});
  assert.equal(negotiate({...quote,offer:46,balance:45}).paid,0);
  assert.equal(negotiate({...quote,offer:51,hostile:true}).paid,0);
  assert.throws(()=>negotiate({...quote,offer:-1}));
  assert.throws(()=>negotiate({...quote,discount:101}));
});
