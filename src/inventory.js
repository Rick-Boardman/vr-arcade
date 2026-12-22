import {exchange} from "./simulation/simulation.js";
import {drawIndex,integer,percent} from "./checks.js";

// A latent curse belongs to the catalog. Binding belongs to one instance.
export function bindCurse(item) {
  return {...item,cursed:true,bound:true};
}

// Identification succeeds on high rolls. Exposure is independent, including
// on a failed attempt. Do not reveal a latent curse through the draw count.
export function studyItem(item,draw,{chance,exposure,cursed}) {
  if(item.identified)return item;
  integer(chance,0,100);
  integer(exposure,0,100);
  if(typeof cursed!=="boolean")throw new TypeError("inventory: expected curse flag");
  const identified=drawIndex(draw,100)>=100-chance;
  const exposed=percent(draw,exposure);
  const next={...item,identified};
  return exposed&&cursed?bindCurse(next):next;
}

// Destructive removal is a single transaction. The caller obtains consent.
export function discardCurse(pack,slot,balance,fee) {
  integer(balance,0);
  integer(fee,0);
  if(!pack[integer(slot,0,pack.length-1)]?.cursed||balance<fee)return null;
  return {pack:pack.filter((_,i)=>i!==slot),balance:balance-fee};
}

// Plan a permanent power before rolling for depletion. Never partially
// apply a reward or charge at a boundary.
export function powerChange(actor,key,delta,{min=0,max=Number.MAX_SAFE_INTEGER}={}) {
  if(!Object.hasOwn(actor,key))throw new RangeError("inventory: unknown power target");
  integer(min,Number.MIN_SAFE_INTEGER);
  integer(max,min);
  integer(delta,Number.MIN_SAFE_INTEGER);
  const before=integer(actor[key],Number.MIN_SAFE_INTEGER);
  const value=before+delta;
  return value===before||value<min||value>max?null:{key,before,value};
}

// Transfer both bundles or neither. A participant may never fund their
// payment using the other side's proceeds in the same transaction.
export function barter(left,right,offer,want) {
  const a=exchange(left,offer,want), b=exchange(right,want,offer);
  return a.ok&&b.ok ? {ok:true,left:a.stock,right:b.stock} : {ok:false,left,right};
}
export function equip(pack,id,allowed=()=>true) {
  const item=pack.find(i=>i.id===id);
  if(!item?.slot||!allowed(item)||pack.some(i=>i.slot===item.slot&&i.equipped&&i.bound))
    return pack;
  return pack.map(i=>i.slot===item.slot ? {...i,equipped:i===item&&!item.equipped} : i);
}
export function consume(pack,id) {
  const i=pack.findIndex(item=>item.id===id);
  if(i<0||pack[i].equipped||!Number.isSafeInteger(pack[i].charges)||pack[i].charges<1)return pack;
  return pack.flatMap((item,j)=>i!==j?[item]:item.charges===1?[]:[{...item,charges:item.charges-1}]);
}
export function identify(pack,id) {
  return pack.map(item=>item.id===id?{...item,identified:true}:item);
}
