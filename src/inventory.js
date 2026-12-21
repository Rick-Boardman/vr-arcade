import {exchange} from "./simulation/simulation.js";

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
