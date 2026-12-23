import test from "node:test";
import assert from "node:assert/strict";
import {campaignScore,fieldFormation,marchPose} from "../src/frontier.js";
import {frontierMap,wagonPosition,commandGroups} from "../src/frontier.js";
import {startFrontier,settleBorders,orderFrontier,frontierOrders,advanceFrontier} from "../src/frontier.js";

test("marching keeps its origin through refreshes and respects reduced motion",()=>{
  const form=fieldFormation(),d={band:{x:2,y:3}};
  const b={event:"Attack at 3,3 by Copper · Indigo fired at 3,3 · strike at 4,5"};
  assert.deepEqual(form(b,d,0).slice(1).map(p=>[p.x,p.y]),[[3,3],[4,5]]);
  d.band.x++;
  form(b,d,100);
  const [u]=form(b,d,240);
  assert.deepEqual(u.step,{x:2,y:3,start:100});
  assert.equal(marchPose(u,360).f,.5);
  assert.deepEqual(marchPose(u,null),{f:1,lift:0,pulse:1});
  assert.deepEqual(form(b,null,500),[]);
  assert.equal(form(b,d,550)[0].step,undefined);
  d.band.y+=3;
  assert.equal(form(b,d,600)[0].step,undefined);
});

function setup(){
  const board={width:9,height:9,banners:true,rivalEconomy:true,tile:()=>({name:"plain"})};
  const s=startFrontier(4,4);
  settleBorders(s,board,31);
  return {s,board,b:s.borders,go:id=>orderFrontier(s,board,id),tick:()=>advanceFrontier(s,board),
    view:()=>frontierOrders(s,board).district.league};
}
function capital(){
  const game=setup(),{s,b,go}=game;
  b.posts=[];s.charts=80;
  go("Archive");go("Masonry");go("city");
  return game;
}

test("music waits for a gesture, changes with research and cannot restart after stop",async()=>{
  const play=[],stop=[],loads=[];
  const ctx={state:"running",resume(){},createGain:()=>({gain:{},connect(){},disconnect(){}}),
    createBufferSource:()=>({playbackRate:{},connect(){},disconnect(){},start(){play.push(this.buffer);},stop(){stop.push(this.buffer);}})};
  const score=campaignScore(()=>{},async(_,era)=>{loads.push(era);return era;},()=>ctx);
  const tick=()=>new Promise(resolve=>setImmediate(resolve)),s={known:[]};
  score.sync(s);assert.deepEqual(loads,[]);
  score.toggle();await tick();score.sync(s);await tick();
  s.known.push("Guilds");score.sync(s);await tick();
  s.known.push("Civics");score.sync(s);await tick();
  score.sync(s,true);assert.deepEqual(play,["Hearth","Guild","Discovery"]);
  assert.deepEqual(stop,play);
  score.sync(s);score.toggle();await tick();
  assert.equal(play.length,3);assert.equal(score.label,"Music · Off");
});
test("city art grows and traffic only follows visible connected supply",()=>{
  const {s,b,go,tick,board}=capital();
  const map=()=>frontierMap(s,frontierOrders(s,board).district);
  assert.equal(map().cities[0].size,1);
  go("Delta");tick();tick();
  assert.deepEqual(map().cities[0],{x:4,y:4,size:2,style:"Delta"});
  s.mapped.push("5,4","6,4","6,5");
  s.sites.push({city:"City 2",x:6,y:5,type:"Lodge",level:1});
  b.league.works={"5,4":{road:true},"6,4":{road:true}};
  const {roads,paths}=map();
  assert.equal(roads.length,3);
  assert.equal(paths.length,1);
  assert.equal(paths[0].length,4);
  assert.equal(wagonPosition(paths[0],2700).y,5);
  assert.equal(wagonPosition(paths[0],5400).x,4);
  const save=JSON.stringify(s);
  board.visible=x=>x!==5;
  assert.equal(map().paths.length,0);
  assert.equal(map().roads.length,1);
  board.visible=()=>true;board.tile=x=>({water:x===5});
  assert.equal(map().paths.length,0);
  assert.equal(JSON.stringify(s),save);
  assert.equal(new Set(commandGroups.flatMap(g=>g.slice(1))).size,16);
});
test("assignments and district production share the existing queue without losing work",()=>{
  const {s,go,tick,view,board}=capital(),p=s.sites[0];
  go("assign");go("assign");go("Granary");go("Drill");go("Pike");
  assert.equal(go("Workshop"),"Queue full");
  tick();assert.equal(p.queue[0].left,2);
  go("priority");go("refundTown");assert.equal(p.queue.length,1);
  go("Granary");go("priority");
  board.tile=()=>({water:true});tick();assert.equal(p.queue[0].left,4);
  board.tile=()=>({});tick();tick();assert.equal(p.district,"Granary");
  go("resident");go("assign");tick();
  assert.equal(p.grain,2);assert.equal(s.borders.league.pikes,1);
  assert.match(view().council.staff,/Grower/);
  const saved=JSON.parse(JSON.stringify(s));
  assert.deepEqual(frontierOrders(saved,board).district.league.council,view().council);
});
test("grain follows surveyed supply paths and stays in storage when the link breaks",()=>{
  const {s,go,tick,board,view}=capital();
  go("assign");tick();
  const other={x:7,y:4,type:"Lodge",level:1,city:"City 2"};
  s.sites.push(other);s.mapped.push("5,4","6,4","7,4");
  board.tile=x=>({water:x===6});assert.equal(go("sendGrain"),"Connect two cities");
  board.tile=()=>({});go("sendGrain");go("nextTown");
  assert.match(view().council.title,/City 2/);
  assert.equal(s.sites[0].grain,0);assert.equal(other.grain,1);
  go("feedTown");assert.equal(other.food,1);
  assert.equal(go("feedTown"),"Need grain");
});
test("rivals counter, spend from separate treasuries and make concessions to trusted partners",()=>{
  const {s,b,go,view,tick}=capital(),l=b.league;
  b.realm.timber=5;l.iron=2;
  go("offergrain");assert.match(view().council.terms,/Counter 2 iron/);
  go("decline");assert.equal(go("accept"),"Make an offer");
  go("offeriron");const charts=s.charts;go("accept");
  assert.equal(s.charts,charts+2);assert.equal(l.iron,0);assert.equal(b.peace,3);
  assert.equal(b.realm.trust,1);assert.equal(go("accept"),"Peace 3");
  go("partner");go("offeriron");assert.match(view().council.terms,/Counter 3 grain/);
  assert.equal(go("accept"),"Need 3 grain");
  tick();assert.equal(go("accept"),"Make an offer");
  tick();tick();go("partner");b.realm.grain=5;s.sites[0].grain=2;
  go("offergrain");assert.match(view().council.terms,/Offer 2 grain for 1 chart/);
  go("accept");assert.equal(s.sites[0].grain,0);assert.equal(b.realm.timber,4);
  assert.equal(l.indigo.realm.trust,0);
});
test("unpledged leagues resume without national income and the founding choice persists",()=>{
  const {s,b,go,tick,view}=capital();
  const before=s.charts;
  tick();assert.equal(s.charts,before+2);
  assert.equal(b.league.nation,undefined);
  go("Delta");assert.equal(go("Flint"),"Nation already chosen");
  assert.equal(go("reform"),"Learn Drill or Guilds");
  go("tax");
  const saved=JSON.stringify(s);
  assert.match(view().nation.income,/\+2 charts/);
  assert.equal(JSON.stringify(s),saved);
  tick();assert.equal(s.charts,before+6);
  go("Drill");go("reform");assert.match(view().nation.title,/Crown · Guild/);
});

test("unrest and floods pause wonder work and a festival restores morale once",()=>{
  const {s,b,board,go,tick}=capital();
  for(const id of ["Flint","Drill","Trails","Logistics","Engineering","reform"])go(id);
  go("tax");tick();assert.equal(b.league.iron,2);
  const city=s.sites[0];
  go("Observatory");go("tax");tick();tick();
  assert.equal(b.league.nation.mood,0);assert.equal(city.work,2);
  go("festival");assert.equal(go("festival"),"Once per turn");
  go("tax");board.tile=()=>({water:true});tick();assert.equal(city.work,2);
  board.tile=()=>({});tick();assert.equal(city.work,1);
  tick();assert.equal(city.work,0);assert.equal(s.outcome,null);
  go("Guilds");go("Civics");go("Sailing");go("Embassies");tick();
  assert.equal(s.outcome,"Science won");
});

test("culture extends city reach and requires an operating Theatre for victory",()=>{
  const {s,b,board,go,tick,view}=capital();
  s.mapped.push("5,4","6,4","7,4","8,4");
  for(const id of ["Lyra","Trails","Guilds","Civics","reform","reform"])go(id);
  tick();tick();
  assert.equal(view().land.cells.at(-2).owner,"free");
  tick();
  assert.equal(b.league.nation.culture,12);
  assert.equal(view().land.cells.at(-2).owner,"you");
  assert.equal(view().land.cells.at(-1).owner,"free");
  for(let i=0;i<6;i++)tick();
  assert.equal(view().land.cells.at(-1).owner,"you");
  assert.equal(s.outcome,null);
  go("Theatre");tick();tick();
  board.tile=()=>({water:true});tick();assert.equal(s.outcome,null);
  board.tile=()=>({});tick();assert.equal(s.outcome,"Culture won");
});

function shipyard(seed=31){
  const game=capital(),{s,b,board,go}=game;
  board.oceanSeed=seed;b.league.iron=3;
  for(const id of ["Trails","Sailing","Guilds"])go(id);
  return game;
}
test("a transport carries a trained Pike across reload and captures a breached fort",()=>{
  const {s,b,go,tick,view,board}=shipyard();
  go("Drill");go("Pike");tick();tick();
  assert.equal(b.league.pikes,1);
  const iron=b.league.iron;
  go("launch");go("commission");go("frigate");go("transport");go("embark");
  assert.equal(b.league.pikes,0);
  assert.equal(b.league.iron,iron-3);
  const copy=JSON.parse(JSON.stringify(s));
  assert.match(frontierOrders(copy,board).district.league.ocean.fleet.title,/Frigate.*Pike/);
  tick();for(let i=0;i<4;i++)go("sailE");
  tick();assert.equal(view().ocean.cells.some(p=>p.fort),false);
  go("sailE");go("sailE");
  assert.equal(go("landPike"),"Destroy defenses");
  go("broadside");go("landPike");
  assert.equal(b.league.voyage.cities.length,1);
  assert.equal(b.league.voyage.fleet.pike,false);
  tick();tick();
  assert.deepEqual(b.league.voyage.fleet.forts.map(p=>p.name),["Indigo"]);
});
test("pirates cut imports, two shots reopen trade, allied republics protect and double shipments",()=>{
  const {s,b,go,tick,view}=shipyard();
  go("launch");go("commission");go("sailE");go("sailE");go("sailE");
  tick();go("sailE");go("route");
  const income=()=>{const before=s.charts;tick();return s.charts-before;};
  assert.equal(income(),3);
  assert.equal(income(),2);
  assert.match(view().ocean.fleet.alert,/Kestrel raided/);
  assert.equal(go("alliance"),"Clear pirates first");
  go("broadside");assert.equal(b.league.voyage.fleet.raid.hp,1);
  go("broadside");go("alliance");
  assert.equal(income(),3);assert.equal(income(),3);assert.equal(income(),4);
  assert.equal(view().ocean.cells.find(p=>p.name==="Kestrel").ally,"Republic");
  assert.equal(b.league.voyage.fleet.raid,null);
});
test("a blockade suspends rival investment for exactly two turns",()=>{
  const {b,go,tick}=shipyard();
  go("launch");go("commission");tick();
  for(let i=0;i<4;i++)go("sailE");
  tick();go("sailE");go("sailE");go("blockade");
  const v=b.league.voyage;
  b.posts.push({x:1,y:1,owner:"rival",town:true});
  b.realm.timber=10;
  tick();tick();assert.equal(v.science,0);
  tick();assert.equal(v.science,2);
});
test("every sampled sea has a navigable approach to all three ports and two city sites",()=>{
  const layouts=new Set();
  for(let seed=0;seed<32;seed++){
    const {s,view,tick,go}=shipyard(seed);
    for(const id of "launch sailE sailE sailE sailE next route sailE sailE colony next sailE sailE sailE sailE next sailS sailS route sailN next sailN sailE sailE colony next sailE sailE sailE sailN next sailN route next".split(" "))id==="next"?tick():go(id);
    assert.equal(s.outcome,"Maritime won");
    assert.equal(view().ocean.lanes.length,3);
    layouts.add(view().ocean.cells.map(p=>p.biome).join());
  }
  assert.ok(layouts.size>24);
});
test("ship fog, movement and routes persist, a flooded home suspends shipments",()=>{
  const {s,board,go,tick,view}=shipyard();
  go("launch");const initial=view().ocean;
  assert.equal(go("sailN"),"Stay at sea");
  assert.equal(initial.cells.some(p=>p.name==="Kestrel"),false);
  go("lookout");assert.ok(view().ocean.cells.length>initial.cells.length);
  go("sailE");go("sailE");go("sailE");
  assert.equal(go("sailE"),"Wait for next turn");
  tick();go("sailE");go("route");assert.equal(go("route"),"Already trading");
  const saved=JSON.parse(JSON.stringify(s));board.oceanSeed=993;
  assert.deepEqual(frontierOrders(saved,board).district.league.ocean,view().ocean);
  board.tile=()=>({water:true});const charts=s.charts;
  tick();assert.equal(s.charts,charts);
  board.tile=()=>({});tick();assert.equal(s.charts,charts+3);
});
test("rival investment needs a launched voyage and an operating town",()=>{
  for(const [owner,goal] of [["rival","Copper science won"],["indigo","Indigo culture won"]]){
    const {s,b,board,go,tick}=shipyard();
    board.tile=(x,y)=>({water:x===1||x===7});
    b.posts=[{x:6,y:4,owner,town:true}];
    b.peace=b.league.indigo.peace=50;
    b.band={x:0,y:0};b.league.indigo.band={x:8,y:8};
    const side=owner==="rival"?b:b.league.indigo;
    side.realm.timber=side.realm.grain=50;
    tick();assert.equal(b.league.voyage,undefined);
    go("launch");
    b.posts[0].siege=1;tick();
    assert.equal(b.league.voyage.science+b.league.voyage.culture,0);
    for(let i=0;i<20&&!s.outcome;i++)tick();
    assert.equal(s.outcome,goal);
  }
});

function battlefield(){
  const game=setup(),{s,b}=game;
  s.sites.push({x:4,y:4,type:"Lodge",level:1,city:"City 1"});
  s.mapped.push("5,4","6,4");
  b.posts=[{x:6,y:4,owner:"rival",town:true,fort:true}];
  b.band={x:8,y:8};
  b.league.indigo.band={x:0,y:0};
  b.league.indigo.peace=5;
  const unit={x:4,y:4,steps:2};
  b.league.companies=[unit];b.league.selected=0;
  return {...game,unit};
}

test("fog protects targets, siege stops income and two shots open a supplied assault",()=>{
  const {s,b,board,unit,go,tick,view}=battlefield();
  board.visible=()=>false;
  assert.equal(go("volley"),"No target");
  assert.doesNotMatch(view().war.aim,/6,4/);
  board.visible=()=>true;
  go("volley");
  assert.equal(unit.hp,3);
  assert.equal(go("volley"),"Need a move");
  tick();assert.equal(s.rival,0);
  go("volley");assert.equal(b.posts[0].fort,false);
  go("Archer");assert.equal(view().war.range,3);
  assert.equal(go("Shield"),"Already promoted");
  tick();go("marchE");go("marchE");
  assert.equal(b.posts[0].owner,"you");
  assert.equal(b.posts[0].siege,undefined);
  assert.equal(unit.hp,3);
});

test("iron settles a raid, lifts siege and buys a limited trade window",()=>{
  const {s,b,go,tick}=battlefield();
  go("volley");b.league.iron=1;
  assert.equal(go("armistice"),"Need 2 iron");
  b.league.iron=2;go("armistice");
  assert.equal(b.posts[0].damage,undefined);
  assert.equal(b.realm.grievance,0);
  go("barter");assert.equal(s.charts,0);assert.equal(b.league.iron,1);
  assert.equal(go("barter"),"Already traded");
  tick();assert.equal(go("volley"),"Treaty active");
  assert.equal(b.peace,2);
});

test("patrol fire wounds, shield blocks once and recovery costs movement",()=>{
  const {b,unit,go,tick}=battlefield();
  b.band={x:4,y:5};unit.xp=2;go("Shield");tick();
  assert.equal(unit.hp,undefined);
  b.realm.patrol={x:5,y:4};b.realm.grain=12;tick();
  assert.equal(unit.hp,3);
  go("recover");assert.equal(unit.hp,4);assert.equal(unit.steps,0);
});

test("three posts turn rivals into allies until a separate treaty",()=>{
  const {b,go,tick}=battlefield();
  b.league.indigo.peace=0;
  b.posts.push(...[1,2,3].map(x=>({x,y:3,owner:"you"})));
  b.posts.push({x:8,y:8,owner:"indigo",town:true});
  tick();assert.equal(b.league.allied,true);
  assert.equal(b.posts.at(-1).owner,"indigo");
  b.league.iron=1;go("envoySide");go("armistice");
  assert.equal(b.league.indigo.peace,3);assert.equal(b.league.allied,false);
  assert.equal(b.peace,0);
});

test("two road segments bring a fifth tile into supply, including host roads",()=>{
  const {s,b,go,view,board}=setup();
  b.posts=[];
  s.sites.push({x:4,y:4,type:"Lodge",level:1,city:"City 1"});
  s.mapped.push("5,4","6,4","7,4","8,4","8,5");
  Object.assign(s.units[0],{x:5,y:4});
  const connected=()=>view().routes.some(p=>p.y===5);
  go("pave");assert.equal(connected(),false);
  assert.equal(go("pave"),"Already paved");
  board.tile=x=>({name:x===6?"bridge":"plain",rough:x===5});
  assert.equal(connected(),true);
  board.tile=x=>({water:x===6});assert.equal(connected(),false);
  board.visible=()=>false;assert.deepEqual(view().land.cells,[]);
});

test("growth claims a mine, contested ground suspends output, flooding deactivates it",()=>{
  const {s,b,go,view,board,tick}=setup();
  b.posts=[];b.peace=10;b.league.indigo.peace=10;
  const city={x:4,y:4,type:"Lodge",city:"City 1",level:1,focus:"Farm"};
  s.sites.push(city);s.mapped.push("4,5","5,5");
  Object.assign(s.units[0],{x:5,y:5});
  assert.equal(go("improve"),"Expand your border");
  tick();tick();go("improve");tick();
  assert.equal(view().iron,1);
  b.posts.push({x:7,y:5,owner:"indigo",town:true});
  assert.match(view().land.description,/Contested/);
  tick();assert.equal(view().iron,1);
  b.posts=[];board.tile=(x,y)=>({water:y===5});
  tick();assert.equal(view().iron,1);
});

test("a developed enemy town transfers its wheat mill on capture",()=>{
  const {s,b,go,tick,view}=setup();
  const post={x:5,y:4,owner:"rival",town:true};
  b.posts=[post];b.peace=1;
  s.sites.push({x:4,y:4,type:"Lodge",city:"City 1",level:1});
  tick();assert.ok(post.improved);
  go("link");go("E");go("claim");
  assert.equal(post.owner,"you");
  assert.match(view().land.income,/Food \+1/);
  tick();assert.equal(s.sites[0].food,1);
});

test("a mixed city raises a separate company, respects peace and breaches a fortified border",()=>{
  const {s,b,go,tick,view}=setup();
  s.sites.push({x:4,y:4,type:"Archive",city:"City 1",level:1});
  s.known.push("Drill");
  b.posts=[{x:5,y:4,owner:"indigo",fort:true}];
  b.league.indigo.peace=3;
  tick();assert.equal(go("muster"),"Need 2 population");
  tick();assert.equal(view().iron,1);
  go("muster");assert.equal(view().iron,0);
  assert.equal(s.sites[0].pop,1);
  assert.equal(go("marchE"),"Survey first");
  s.mapped.push("5,4");
  assert.equal(go("marchE"),"Treaty active");
  b.league.indigo.peace=0;
  assert.equal(go("marchE"),"Train a Sapper");
  b.league.sappers=1;
  go("marchE");
  assert.equal(b.posts[0].owner,"you");
  assert.equal(b.league.sappers,0);
  assert.equal(s.units[0].x,4);
  assert.equal(b.league.companies[0].x,5);
  b.band={x:5,y:4};tick();
  assert.equal(b.posts[0].owner,"you");
  s.mapped.push("6,4");
  go("marchE");
  b.posts[0].owner="rival";b.peace=3;
  tick();
  assert.equal(b.league.companies[0].steps,1);
  assert.equal(go("marchW"),"Restore supply");
});

test("city focus trades growth for iron and faster queues, flooding stops both",()=>{
  const {s,b,board,go,tick,view}=setup();
  const city={x:4,y:4,type:"Archive",city:"City 1",level:1};
  s.sites.push(city);
  go("Farm");tick();tick();
  assert.deepEqual([city.pop,city.food,view().iron],[2,2,0]);
  go("Forge");city.queue=[{type:"Guard",left:2}];tick();
  assert.deepEqual([city.food,view().iron,b.guards],[3,2,1]);
  board.tile=(x,y)=>({water:x===4&&y===4});
  tick();assert.deepEqual([city.food,view().iron],[3,2]);
});

test("two capitals, separate treaties and treasuries, stable saves and hidden positions",()=>{
  const {s,b,board,go,tick,view}=setup();
  assert.equal(new Set(b.posts.filter(p=>p.town).map(p=>p.owner)).size,2);
  go("indigo");assert.equal(b.peace,0);assert.equal(b.league.indigo.peace,4);
  tick();tick();
  assert.ok(b.realm.patrol);assert.equal(b.league.indigo.realm.patrol,null);
  board.visible=()=>false;
  assert.equal(view().band,null);assert.equal(view().indigo.patrol,null);
  const copy=JSON.parse(JSON.stringify(s));
  settleBorders(copy,board,11);advanceFrontier(copy,board);tick();
  assert.deepEqual(copy,s);
});
test("city founding, extended surveyed routes and suspended production",()=>{
  const {s,b,board,go,tick,view}=setup();
  b.posts=[];s.charts=45;
  go("Archive");assert.match(go("city"),/Masonry/);
  go("Masonry");go("city");assert.equal(view().towns,1);
  s.mapped.push("5,4","6,4","7,4","8,4","8,5");
  const remote={x:8,y:5,type:"Lodge",level:1,queue:[{type:"Guard",left:2}]};
  s.sites.push(remote);
  tick();assert.equal(remote.queue[0].left,2);
  go("Trails");go("Logistics");tick();assert.equal(remote.queue[0].left,1);
  board.tile=x=>({water:x===6});tick();assert.equal(b.guards,0);
  board.tile=()=>({});tick();assert.equal(b.guards,1);
  b.posts.push({x:6,y:4,owner:"rival"});
  assert.equal(view().routes.some(p=>p.x===8),false);
});
test("pikes defend, sappers break forts, cancellation refunds full cost",()=>{
  const {s,b,go,tick}=setup();
  s.charts=30;b.posts=[];
  for(const id of ["Masonry","Archive","city","Drill","Pike","Trails","Logistics","Engineering","Sapper"])go(id);
  const prior=s.charts;go("cancel");assert.equal(s.charts,prior+2);go("Sapper");
  tick();tick();tick();tick();
  assert.equal(b.league.pikes,1);assert.equal(b.league.sappers,1);
  b.posts=[{x:4,y:4,owner:"you"},{x:5,y:4,owner:"indigo",fort:true}];
  go("garrison");assert.equal(b.posts[0].pike,true);
  go("link");go("E");go("claim");
  assert.equal(b.posts[1].owner,"you");assert.equal(b.league.sappers,0);
  assert.equal(b.league.indigo.realm.grievance,2);assert.equal(b.realm.grievance,0);
  b.band={x:4,y:4};tick();assert.equal(b.posts[0].owner,"you");
});
test("four connected posts require three uninterrupted end turns",()=>{
  const {b,s,board,go,tick}=setup();
  s.charts=20;go("Masonry");go("Lodge");go("city");
  b.posts=[3,4,5,6].map(x=>({x,y:4,owner:"you",pike:true}));
  s.mapped.push("3,4","5,4","6,4");
  b.peace=b.league.indigo.peace=10;
  tick();tick();assert.equal(s.outcome,null);
  board.tile=x=>({water:x===5});tick();assert.equal(b.league.hold,0);
  board.tile=()=>({});tick();tick();tick();assert.equal(s.outcome,"Dominion won");
});
test("both diplomatic missions and Embassies required, prestige needs Civics",()=>{
  const {s,b,go,tick}=setup();s.charts=90;
  go("Archive");go("Masonry");go("city");go("Trails");go("Guilds");go("Civics");go("Sailing");
  go("peace");go("indigo");
  go("envoy");go("Caravan");tick();tick();tick();tick();
  assert.equal(b.league.indigo.deliveries,1);assert.equal(b.deliveries,1);
  b.deliveries=2;go("Embassies");tick();assert.equal(s.outcome,null);
  b.league.indigo.deliveries++;tick();assert.equal(s.outcome,"Alliance won");
  const other=setup();other.s.prestige=60;other.tick();assert.equal(other.s.outcome,null);
  other.s.sites.push({x:4,y:4,level:1,type:"Archive",city:"City 1"});
  other.s.known.push("Civics");other.tick();assert.equal(other.s.outcome,"Charter won");
});
