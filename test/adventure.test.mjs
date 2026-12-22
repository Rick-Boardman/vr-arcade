import test from "node:test";
import assert from "node:assert/strict";
import {dice,attributes,eligible,advanceLevel,applyEffect,tickEffects} from "@rb/arcade/rules";
import {round,strike,encounter} from "@rb/arcade/combat";
import {guard,rotate,recruit,share} from "@rb/arcade/party";
import {barter,equip,consume,identify} from "@rb/arcade/inventory";
import {trail,traverse} from "@rb/arcade/exploration";
import {restoreCampaign,openContainer,claim,choices,objectives,successor,awardParty} from "@rb/arcade/campaign";

test("successors preserve ancestry and only inherit selected independent fields",()=>{
  const hero={name:"Oak",spells:["glow"],pack:["key"],xp:50};
  const veteran=successor(hero,{stage:1,origin:"ridge",fields:["name","spells","xp"]});
  veteran.spells.push("mist");
  veteran.name="Oak II";
  assert.deepEqual(hero.spells,["glow"]);
  assert.equal(veteran.pack,undefined);
  const child=successor(veteran,{stage:2,origin:"vale",fields:["name"]});
  assert.deepEqual(child.lineage,[{stage:1,origin:"ridge",name:"Oak"},{stage:2,origin:"vale",name:"Oak II"}]);
  assert.equal(child.xp,undefined);
  child.lineage[0].name="changed";
  assert.equal(veteran.lineage[0].name,"Oak");
  assert.throws(()=>successor(veteran,{stage:1,origin:"ridge",fields:[]}),RangeError);
  assert.throws(()=>successor(hero,{stage:1,origin:"ridge",fields:["missing"]}),/inheritance/);
});

test("party awards reject duplicates, excess recipients and overflow before granting XP",()=>{
  const a={xp:2},b={xp:5},c={xp:Number.MAX_SAFE_INTEGER},ledger=[],rule={limit:2,xp:10};
  assert.equal(awardParty(ledger,[a,a],rule),false);
  assert.throws(()=>awardParty(ledger,[a,c],rule),RangeError);
  assert.deepEqual(ledger,[]);
  assert.equal(a.xp,2);
  assert.ok(awardParty(ledger,[a],rule));
  assert.equal(awardParty(ledger,[a],rule),false);
  assert.equal(awardParty(ledger,[b,c],rule),false);
  assert.ok(awardParty(ledger,[b],rule));
  assert.deepEqual(ledger,[{xp:12},{xp:15}]);
  assert.equal(ledger[0],a);
});

test("objectives explain stock and prerequisites across claims and restores",()=>{
  const nodes=[
    {id:"guide",reward:{token:2}},
    {id:"cache",reward:{token:1}},
    {id:"gate",requires:["guide"],cost:{token:3},reward:{token:1}}
  ];
  const start={stock:{},claimed:[]};
  const gate=state=>objectives(nodes,state)[2];
  assert.deepEqual(gate(start),{node:nodes[2],status:"blocked",requires:["guide"],
    missing:[{key:"token",count:3,sources:["guide","cache"]}]});
  assert.deepEqual(start,{stock:{},claimed:[]});
  const next=claim(start,nodes[0]);
  assert.deepEqual(gate(next).missing,[{key:"token",count:1,sources:["cache"]}]);
  assert.equal(gate({...start,stock:{token:3}}).status,"blocked");
  const ready=claim(next,nodes[1]);
  assert.equal(gate(ready).status,"ready");
  assert.equal(gate(JSON.parse(JSON.stringify(claim(ready,nodes[2])))).status,"complete");
  assert.throws(()=>objectives([nodes[0],nodes[0]],start),/duplicate/);
});

test("rounds suppress defeated actors and reject invalid plans before mutation",()=>{
  const a={id:"a",hp:5},b={id:"b",hp:2};
  const cmds=[{actor:"a",targets:["b"],speed:1},{actor:"b",targets:["a"],speed:2}];
  assert.throws(()=>round([a,b],[...cmds,cmds[0]],()=>assert.fail()));
  assert.deepEqual(round([a,b],cmds,(_,c,[t])=>strike(t,6,1)),[5]);
  assert.equal(b.hp,2);
  assert.deepEqual(encounter([{id:"bat",count:[2,1],chance:100}],dice(4)),["bat","bat"]);
});
test("formation and effect expiry",()=>{
  const crew=[];
  for(const hp of [1,4])assert.ok(recruit(crew,{hp},2));
  assert.ok(!recruit(crew,{},2));
  assert.equal(guard(crew,3,1),2);
  assert.equal(guard(crew,3,1),3);
  rotate(crew);
  assert.equal(crew[0].hp,4);
  assert.deepEqual(share(5,crew),[3,2]);
  const effect={id:"sun",stats:{power:1},turns:1};
  const active=applyEffect(applyEffect([],effect),effect);
  assert.ok(eligible(attributes({power:2},active),{power:3}));
  assert.deepEqual(tickEffects(active),[]);
  assert.equal(advanceLevel(10,[10,20]),2);
});
test("stock is conserved and bound equipment stays put",()=>{
  assert.equal(barter({coin:4},{},{coin:3},{pear:1}).ok,false);
  assert.deepEqual(barter({coin:4},{pear:1},{coin:3},{pear:1}).left,{coin:1,pear:1});
  const pack=[{id:1,slot:"hand",bound:true},{id:2,slot:"hand"},{id:3,charges:1}];
  const locked=equip(pack,1);
  assert.equal(equip(locked,2),locked);
  assert.equal(consume(locked,3).length,2);
  assert.ok(identify(locked,2)[1].identified);
});
test("floor discovery and gated transfers",()=>{
  const map=trail();
  assert.ok(map.visit(1,2,3));
  assert.ok(!map.visit(1,2,3));
  assert.ok(trail(map.save()).has(1,2,3));
  const edge=x=>x===1?{to:2,transfer:true}:{to:3};
  assert.deepEqual(traverse(1,"north",edge,()=>true),[2,3]);
  assert.equal(traverse(1,"north",edge,e=>e.to!==3),null);
  assert.throws(()=>traverse(1,"north",()=>({to:1,transfer:true}),()=>true));
});
test("dialogue, one-shot traps and replay after save",()=>{
  const random=dice(7);
  const start={version:1,stock:{},claimed:[]};
  const chest={id:"cache",requires:["talk"],trap:true,entries:[{entries:[{id:"gem",amount:[1,3]}]}]};
  assert.deepEqual(choices([chest],start),[]);
  const ready=claim(start,{id:"talk"});
  const {state,triggered}=openContainer(ready,chest,0,random);
  assert.ok(triggered&&state.stock.gem);
  const loaded=restoreCampaign(JSON.stringify({...state,seed:random.seed}),1,s=>s.stock.gem>0);
  assert.equal(openContainer(loaded,chest,0,random).state,loaded);
  assert.equal(dice(loaded.seed).roll(2,8),random.roll(2,8));
  assert.throws(()=>restoreCampaign(JSON.stringify(state),2,()=>true));
});
