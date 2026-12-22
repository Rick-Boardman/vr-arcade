import {drawIndex,integer,percent} from "./checks.js";

// A save succeeds on a roll at or above the minimum. Immunity wins outright.
export function saved(draw,sides,minimum,immune=false){
  integer(sides,1);
  integer(minimum,0);
  return immune||drawIndex(draw,sides)>=minimum;
}

// A zero-based roll plus difficulty must exceed defense to trigger damage.
export function hazard(draw,{checkSides,difficulty,defense,base=0,count=0,sides=1,immune=false}){
  integer(checkSides,1);
  integer(difficulty,0,Number.MAX_SAFE_INTEGER-(checkSides-1));
  integer(defense,0);
  integer(base,0);
  integer(count,0,65535);
  integer(sides,1);
  integer(base+count*sides,0);
  if(immune||drawIndex(draw,checkSides)+difficulty<=defense)return {hit:false,damage:0};
  let damage=base;
  for(let i=0;i<count;i++)damage+=1+drawIndex(draw,sides);
  return {hit:true,damage};
}

export function condition(current,incoming,priority){
  const before=priority.indexOf(current),after=priority.indexOf(incoming);
  if(before<0||after<0)throw new RangeError("effects: unknown condition");
  return after>=before?incoming:current;
}

export function protection(items,mask,key="protection"){
  integer(mask,1,0xffffffff);
  return items.some(item=>(integer(item[key]??0,0,0xffffffff)&mask)!==0);
}

// Compute a recoverable level and scaled health. The host decides what exhaustion means.
export function drainLevels(actor,amount,xpFloor){
  const old=integer(actor.level,1);
  const level=Math.max(1,old-integer(amount,1));
  const hpMax=Math.max(1,Math.floor(integer(actor.hpMax,1)/old)*level);
  const hp=Math.min(integer(actor.hp,0,actor.hpMax),hpMax);
  return {level,hpMax,hp,xp:integer(xpFloor(level),0),exhausted:amount>=old};
}

export function drainAttribute(stats,key,amount,floor){
  if(!Object.hasOwn(stats,key))throw new RangeError("effects: unknown attribute");
  const before=integer(stats[key],0);
  const value=Math.max(integer(floor,0),before-integer(amount,1));
  return value>=before?null:{key,value,lost:before-value};
}

// Resolve the replacement before changing the pack. null consumes, undefined means unresolved.
export function deplete(pack,slot,chance,draw,replace){
  const item=pack[integer(slot,0,pack.length-1)];
  if(!item)throw new TypeError("effects: missing item");
  if(chance===0)return "kept";
  if(!percent(draw,chance))return "kept";
  const next=replace(item);
  if(next===undefined)return "unresolved";
  if(next===null){
    pack.splice(slot,1);
    return "spent";
  }
  if(typeof next!=="object"||Array.isArray(next))throw new TypeError("effects: invalid replacement");
  pack[slot]=next;
  return "changed";
}
