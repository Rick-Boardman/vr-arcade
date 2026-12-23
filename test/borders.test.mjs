import test from "node:test";
import assert from "node:assert/strict";
import {startFrontier,settleBorders,advanceFrontier,orderFrontier,frontierOrders} from "../src/frontier.js";
const board={width:9,height:9,tile:()=>({})};
function setup(seed=17) {
  const s=startFrontier(4,4);
  settleBorders(s,board,seed);
  return s;
}
test("district stays local, deterministic and hidden through fog",()=>{
  const s=setup(),before=structuredClone(s);
  assert.equal(s.borders.posts.length,7);
  assert.deepEqual(s,setup());
  assert.notDeepEqual(s.borders.posts,setup(23).borders.posts);
  const d=frontierOrders(s,{...board,visible:()=>false}).district;
  assert.deepEqual(d.posts,[]);assert.equal(d.band,null);
  settleBorders(s,board,81);assert.deepEqual(s,before);
  const finished=startFrontier(2,2);finished.outcome="Charter won";
  settleBorders(finished,board);assert.equal(finished.borders,undefined);
});
test("rival threatens, avoids a defended post and takes one after defenders leave",()=>{
  const s=setup(),b=s.borders;
  b.posts=[{x:4,y:4,owner:"you"}];b.band={x:4,y:3};
  advanceFrontier(s,board);assert.equal(s.rival,0);
  orderFrontier(s,board,"E");advanceFrontier(s,board);
  assert.match(b.event,/Attack/);assert.equal(b.posts[0].owner,"you");
  advanceFrontier(s,board);assert.equal(b.posts[0].owner,"rival");assert.equal(s.rival,2);
  orderFrontier(s,board,"W");
  assert.match(orderFrontier(s,board,"claim"),/Join/);
  orderFrontier(s,board,"link");orderFrontier(s,board,"claim");
  assert.equal(b.posts[0].owner,"you");
  advanceFrontier(s,board);assert.match(b.event,/regrouping/);
});
test("peace protects posts, blocks assaults and enables two deliveries through a save",()=>{
  let s=setup();
  const go=id=>orderFrontier(s,board,id);
  go("Archive");s.charts=6;
  go("Caravan");go("Caravan");assert.match(go("Guard"),/full/);
  advanceFrontier(s,board);advanceFrontier(s,board);
  assert.equal(s.sites[0].queue[0].left,0);
  s=JSON.parse(JSON.stringify(s));
  s.borders.posts=[{x:4,y:4,owner:"rival"},{x:4,y:3,owner:"you"}];
  s.borders.band={x:4,y:3};
  go("peace");assert.match(go("claim"),/Treaty/);
  for(let i=0;i<3;i++)advanceFrontier(s,board);
  assert.equal(s.borders.posts[1].owner,"you");
  assert.equal(s.outcome,"Alliance won");
});
test("flood pauses hall training, cancel refunds and fortification costs a guard",()=>{
  const s=setup(),go=id=>orderFrontier(s,board,id);
  s.borders.posts=[{x:4,y:4,owner:"you"}];
  go("Lodge");s.sites[0].level=2;s.charts=2;
  go("Guard");go("Caravan");go("cancel");assert.equal(s.charts,1);
  advanceFrontier(s,{...board,tile:()=>({water:true})});
  assert.equal(s.sites[0].queue[0].left,2);
  advanceFrontier(s,board);assert.equal(s.borders.guards,1);
  go("fort");assert.equal(s.borders.guards,0);assert.equal(s.borders.posts[0].fort,true);
});
test("four posts decide either side and the result sticks",()=>{
  const s=setup();s.borders.posts.slice(0,3).forEach(p=>p.owner="you");
  Object.assign(s.units[0],s.borders.posts[3]);
  orderFrontier(s,board,"claim");assert.equal(s.outcome,"Dominion won");
  const other=setup();
  other.borders.posts.slice(0,3).forEach(p=>p.owner="rival");
  const {x,y}=other.borders.posts[3];
  other.borders.band={x,y};
  for(let i=0;i<60;i++)advanceFrontier(other,board);
  assert.equal(other.outcome,"Rival dominion");
});
