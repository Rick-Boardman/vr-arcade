import test from "node:test";
import assert from "node:assert/strict";
import {campaignArt,startFrontier,orderFrontier,advanceFrontier,frontierOrders} from "../src/frontier.js";
test("campaign artwork requires both game-owned sources",()=>{
  for(const paths of [undefined,{}, {citadels:"fort.webp"}, {meadow:"field.webp"}]){
    assert.throws(()=>campaignArt(paths),/game-owned/);
  }
});
const board={width:4,height:4,tile:(x,y)=>({name:"land",water:x===3,rough:y===0})};
test("split, meet and pay terrain per unit without replaying discovery",()=>{
  const s=startFrontier(1,1), go=id=>orderFrontier(s,board,id);
  go("E");go("switch");assert.equal(s.units[1].steps,2);
  assert.match(go("link"),/Meet/);go("E");go("link");
  const old=structuredClone(s);
  assert.match(go("N"),/moves/);assert.match(go("E"),/Sailing/);
  assert.deepEqual(s,old);
  go("Trails");go("N");assert.deepEqual(s.units.map(u=>u.steps),[0,0]);
  assert.deepEqual(s.units.map(u=>u.xp),[2,1]);
  assert.equal(s.prestige,2);
  assert.match(go("N"),/edge/);
});
test("stack surveys, promotes, builds and upgrades across a save",()=>{
  let s=startFrontier(0,1);
  const go=id=>orderFrontier(s,board,id);
  go("link");go("E");go("E");advanceFrontier(s,board);go("S");
  go("Mason");go("Lodge");go("Masonry");
  s=JSON.parse(JSON.stringify(s));
  assert.equal(advanceFrontier(s,board),1);
  go("upgrade");assert.equal(advanceFrontier(s,board),2);
  assert.equal(s.sites.length,1);assert.equal(s.charts,0);
  go("switch");go("Ranger");assert.equal(s.units[1].steps,3);
  assert.match(go("Mason"),/promoted/);
});
test("archive income, prerequisite gates, trade limit and final race result",()=>{
  const s=startFrontier(1,1),go=id=>orderFrontier(s,board,id);
  go("Archive");advanceFrontier(s,board);assert.equal(s.charts,1);
  s.charts=20;assert.match(go("Guilds"),/Trails/);
  go("Trails");go("Masonry");go("Guilds");go("Sailing");go("E");go("E");
  assert.equal(s.units[0].x,3);go("trade");assert.match(go("trade"),/Once/);
  assert.equal(frontierOrders(s,board).orders[0].apply,undefined);
  s.prestige=21;advanceFrontier(s,board);go("trade");
  for(let i=0;i<12;i++)advanceFrontier(s,board);
  assert.equal(s.outcome,"Charter won");
  const slow=startFrontier(1,1);
  for(let i=0;i<12;i++)advanceFrontier(slow,board);
  assert.equal(slow.outcome,"Rival won");
});
