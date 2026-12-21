import {exchange} from "./simulation/simulation.js";

// Conditions and outcomes belong to the adventure. Choices and rewards
// share the same claim ledger, including after a save/load boundary.
export function choices(nodes,state) {
  return nodes.filter(n=>!state.claimed.includes(n.id)&&
    (n.requires||[]).every(id=>state.claimed.includes(id)));
}
export function claim(state,node) {
  if(!node.id||!choices([node],state).length)return state;
  const result=exchange(state.stock,node.cost||{},node.reward||{});
  return result.ok?{...state,stock:result.stock,claimed:[...state.claimed,node.id]}:state;
}
export function treasure(entries,random) {
  const stock={};
  function visit(list,depth){
    if(depth>16)throw new RangeError("campaign: nested rewards");
    for(const entry of list){
      if(!random.chance(entry.chance??100))continue;
      if(entry.entries)visit(entry.entries,depth+1);
      else {
        if(!entry.id)throw new Error("campaign: reward id");
        const count=random.roll(...entry.amount);
        const total=(Object.hasOwn(stock,entry.id)?stock[entry.id]:0)+count;
        if(count<0||!Number.isSafeInteger(total))throw new RangeError("campaign: quantity");
        Object.defineProperty(stock,entry.id,{value:total,enumerable:true,configurable:true});
      }
    }
  }
  visit(entries,0);
  return stock;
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
