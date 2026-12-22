import {exchange} from "./simulation/simulation.js";
import {drawIndex,integer,percent} from "./checks.js";
import {share} from "./party.js";

// Copy only portable fields. A new chapter can rebuild equipment, temporary
// conditions and derived stats independently of the source roster.
export function successor(parent,{stage,origin,fields}) {
  integer(stage,1);
  if(typeof origin!=="string"||!origin||typeof parent.name!=="string"||!parent.name||
     !Array.isArray(fields)||fields.some(k=>typeof k!=="string"||k==="lineage"||!Object.hasOwn(parent,k)))
    throw new Error("campaign: invalid inheritance");
  const lineage=parent.lineage??[];
  if(!Array.isArray(lineage))throw new Error("campaign: invalid lineage");
  let previous=0;
  for(const link of lineage){
    previous=integer(link.stage,previous+1,stage-1);
    if(typeof link.origin!=="string"||!link.origin||typeof link.name!=="string"||!link.name)
      throw new Error("campaign: invalid ancestor");
  }
  const portable=Object.fromEntries(fields.map(k=>[k,parent[k]]));
  return structuredClone({...portable,lineage:[...lineage,{stage,origin,name:parent.name}]});
}

// One ledger per achievement. Roster, party and ledger share actor references.
// Check the entire batch before changing any actor or recording an award.
export function awardParty(ledger,recipients,{limit,xp=0}) {
  integer(limit,1);
  integer(xp,0);
  if(!recipients.length||ledger.length+recipients.length>limit||
     new Set([...ledger,...recipients]).size!==ledger.length+recipients.length)return false;
  for(const actor of recipients)integer(integer(actor.xp,0)+xp,0);
  for(const actor of recipients){
    actor.xp+=xp;
    ledger.push(actor);
  }
  return true;
}

// Conditions and outcomes belong to the adventure. Choices and rewards
// share the same claim ledger, including after a save/load boundary.
export function choices(nodes,state) {
  return nodes.filter(n=>!state.claimed.includes(n.id)&&
    (n.requires||[]).every(id=>state.claimed.includes(id)));
}
// Pass only discovered nodes. Sources are direct leads, not a promise
// that the entire chain can be completed with the current stock.
export function objectives(nodes,state) {
  const claimed=new Set(state.claimed),sources=new Map(),ids=new Set();
  for(const node of nodes){
    if(!node.id||ids.has(node.id))throw new Error("campaign: missing or duplicate objective id");
    ids.add(node.id);
    if(claimed.has(node.id))continue;
    for(const [key,count] of Object.entries(node.reward||{})){
      if(!(count>0))continue;
      if(!sources.has(key))sources.set(key,[]);
      sources.get(key).push(node.id);
    }
  }
  return nodes.map(node=>{
    if(claimed.has(node.id))return {node,status:"complete",requires:[],missing:[]};
    const requires=(node.requires||[]).filter(id=>!claimed.has(id));
    const result=exchange(state.stock,node.cost||{});
    const missing=Object.entries(result.missing).map(([key,count])=>({
      key,count,sources:(sources.get(key)||[]).filter(id=>id!==node.id)
    }));
    const status=requires.length||missing.length?"blocked":"ready";
    return {node,status,requires,missing};
  });
}
export function claim(state,node) {
  if(!node.id||!choices([node],state).length)return state;
  const result=exchange(state.stock,node.cost||{},node.reward||{});
  return result.ok?{...state,stock:result.stock,claimed:[...state.claimed,node.id]}:state;
}
// Resolve a leaf immediately so its dice and any pack changes precede
// the next entry's chance roll. Nested tables inherit their parent's gate.
export function drawRewards(entries,random,grant) {
  function visit(list,depth){
    if(depth>16)throw new RangeError("campaign: nested rewards");
    for(const entry of list){
      if(!random.chance(entry.chance??100))continue;
      if(entry.entries)visit(entry.entries,depth+1);
      else grant(entry);
    }
  }
  visit(entries,0);
}
export function treasure(entries,random) {
  const stock={};
  drawRewards(entries,random,entry=>{
    if(!entry.id)throw new Error("campaign: reward id");
    const count=random.roll(...entry.amount);
    const total=(Object.hasOwn(stock,entry.id)?stock[entry.id]:0)+count;
    if(count<0||!Number.isSafeInteger(total))throw new RangeError("campaign: quantity");
    Object.defineProperty(stock,entry.id,{value:total,enumerable:true,configurable:true});
  });
  return stock;
}

// Upgrade a range in fixed strides, then choose a catalog index within it.
export function rewardIndex(draw,{base,width=1,stride=0,limit=0,chance=0}){
  integer(base,0);
  integer(width,1);
  integer(stride,0);
  integer(limit,0,10000);
  integer(chance,0,100);
  integer(base+stride*limit+(width-1),0);
  let tier=0;
  while(tier<limit&&chance&&percent(draw,chance))tier++;
  return base+stride*tier+drawIndex(draw,width);
}

// A random starting slot followed by a circular search avoids retry loops.
export function rewardRecipient(actors,draw,eligible){
  if(!actors.length)return null;
  const start=drawIndex(draw,actors.length);
  for(let i=0;i<actors.length;i++){
    const actor=actors[(start+i)%actors.length];
    if(eligible(actor))return actor;
  }
  return null;
}

// Preserve the original split when a wallet cannot hold its entire share.
export function distribute(total,balances){
  const amounts=share(total,balances);
  let unclaimed=0;
  const next=balances.map((balance,i)=>{
    const room=Number.MAX_SAFE_INTEGER-integer(balance,0);
    const credit=Math.min(room,amounts[i]);
    unclaimed+=amounts[i]-credit;
    return balance+credit;
  });
  return {balances:next,unclaimed};
}
export function openContainer(state,node,disarm,random) {
  if(!choices([node],state).length)return {state,triggered:false};
  const triggered=Boolean(node.trap)&&!random.chance(disarm);
  const next=claim(state,{...node,reward:treasure(node.entries,random)});
  return {state:next,triggered:next!==state&&triggered};
}
export function restoreCampaign(json,version,validate) {
  const state=JSON.parse(json);
  if(!state||state.version!==version||!Array.isArray(state.claimed)||
     !state.stock||!validate(state))throw new Error("campaign: incompatible save");
  return state;
}
