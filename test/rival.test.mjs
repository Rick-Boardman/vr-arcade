import test from "node:test";
import assert from "node:assert/strict";
import {startFrontier,settleBorders,advanceFrontier,orderFrontier,frontierOrders} from "../src/frontier.js";
const board={width:9,height:9,rivalEconomy:true,tile:()=>({})};
function game(){
  const s=startFrontier(4,4);
  settleBorders(s,board,17);
  return s;
}
test("food and timber fund independent patrols while a treaty suspends recruitment",()=>{
  const s=game(), b=s.borders, calm=structuredClone(s);
  assert.equal(b.posts.filter(p=>p.town).length,1);
  orderFrontier(calm,board,"peace");
  for(let i=0;i<2;i++){
    advanceFrontier(s,board);advanceFrontier(calm,board);
  }
  assert.equal(calm.borders.realm.patrol,null);
  assert.ok(b.realm.patrol);
  assert.notDeepEqual(b.realm.patrol,b.band);
  assert.ok(calm.borders.realm.timber>b.realm.timber);
  assert.equal(frontierOrders(s,{...board,visible:()=>false}).district.rival.patrol,null);
  const copy=JSON.parse(JSON.stringify(s));
  settleBorders(copy,board,98);
  advanceFrontier(copy,board);advanceFrontier(s,board);
  assert.deepEqual(copy,s);
  b.realm.grain=0;
  advanceFrontier(s,{...board,tile:()=>({water:true})});
  assert.equal(b.realm.patrol,null);
});
test("growth costs supplies and a stockade needs strength three",()=>{
  const s=game(), b=s.borders, r=b.realm;
  const post=b.posts.find(p=>!p.town);
  post.owner="rival";r.timber=3;
  advanceFrontier(s,board);assert.equal(post.town,true);
  for(const u of s.units){u.x=post.x;u.y=post.y;}
  r.timber=3;advanceFrontier(s,board);assert.equal(post.fort,true);
  const go=id=>orderFrontier(s,board,id);
  go("link");assert.match(go("claim"),/strength/);
  b.guards=1;go("claim");
  assert.equal(post.owner,"you");assert.equal(b.guards,0);assert.equal(post.town,undefined);
  assert.match(go("peace"),/grievance/);
  s.known.push("Guilds");s.charts=9;go("trade");assert.equal(r.grievance,1);
  advanceFrontier(s,board);
  assert.equal(r.grievance,0);
});
test("expansion raises treaty price and poverty lowers it without spending in previews",()=>{
  const s=game(),b=s.borders;
  s.prestige=7;
  const price=()=>frontierOrders(s,board).orders.find(o=>o.id==="peace").label;
  assert.equal(price(),"Treaty · 4");
  b.realm.grain=1;assert.equal(price(),"Treaty · 3");
  const old=structuredClone(s);
  assert.match(orderFrontier(s,board,"peace"),/Need 3/);
  assert.deepEqual(s,old);
  s.charts=3;orderFrontier(s,board,"peace");assert.equal(s.charts,0);
});
test("Guilds ratifies two deliveries, old campaigns retain the original terms",()=>{
  const s=game();s.borders.deliveries=2;
  s.known=["Trails","Masonry"];s.charts=4;
  advanceFrontier(s,board);assert.equal(s.outcome,null);
  orderFrontier(s,board,"Guilds");assert.equal(s.outcome,"Alliance won");
  const old=startFrontier(4,4);
  settleBorders(old,{...board,rivalEconomy:false},17);
  const posts=structuredClone(old.borders.posts);
  old.borders.deliveries=2;old.prestige=12;
  settleBorders(old,board,17);
  assert.deepEqual(old.borders.posts,posts);
  assert.equal(frontierOrders(old,board).orders.at(-1).label,"Treaty · 2");
  advanceFrontier(old,board);assert.equal(old.outcome,"Alliance won");
});
