import {drawIndex,integer,percent} from "./checks.js";

// Apply simultaneous pulses before clamping. Expiration events take
// precedence over ticking, and a final tick still delivers its pulse.
export function periodicEffects(hp,max,event,effects) {
  if(!Number.isFinite(hp)||!Number.isFinite(max)||max<0)throw new RangeError("effects: health");
  const active=[],expired=[];
  let delta=0;
  for(const effect of effects){
    const {on,until=[],turns,change=0}=effect;
    if(!Array.isArray(on)||!Array.isArray(until)||!Number.isFinite(change)||
       (turns!==undefined&&(!Number.isSafeInteger(turns)||turns<1)))
      throw new RangeError("effects: pulse");
    if(until.includes(event)){expired.push(effect);continue;}
    if(!on.includes(event)){active.push(effect);continue;}
    delta+=change;
    if(turns===1)expired.push(effect);
    else active.push(turns===undefined?effect:{...effect,turns:turns-1});
  }
  return {hp:hp<=0?0:Math.max(0,Math.min(max,hp+delta)),active,expired};
}

// Opposed levels drive saves, banishment and social checks. Return the
// probability separately so the caller can preview it without drawing.
export function levelOdds(level,opposition,{base=50,step=5,min=0,max=100}={}){
  integer(level,0);
  integer(opposition,0);
  integer(min,0,100);
  integer(max,min,100);
  integer(base,Number.MIN_SAFE_INTEGER);
  integer(step,0);
  return Math.min(max,Math.max(min,base+step*(level-opposition)));
}

// A save succeeds on a roll at or above the minimum. Immunity wins outright.
export function saved(draw,sides,minimum,immune=false){
  integer(sides,1);
  integer(minimum,0);
  return immune||drawIndex(draw,sides)>=minimum;
}

// Immunity is absolute. Piercing resistance does not skip a separate save.
// Positive chances consume a draw, including guaranteed resistance.
export function resists(draw,{immune=false,pierce=false,chance=0,save=0}={}){
  integer(chance,0,100);
  integer(save,0,100);
  if(immune)return true;
  if(!pierce&&chance>0&&percent(draw,chance))return true;
  return save>0&&percent(draw,save);
}

// Apply elemental protection to the dice pool before rolling. A weakness
// doubles the pool. Opposing traits cancel, and immunity wins over both.
export function damageDice(count,{immune=false,protectedBy=false,weak=false}={}){
  integer(count,1);
  if(immune)return 0;
  if(Boolean(weak)===Boolean(protectedBy))return count;
  return weak?integer(count*2,1):Math.floor(count/2)+1;
}

// Resolve a rolled hit separately from dice modifiers. Each reduction
// rounds up. A flat ward absorbs what is left after the reductions.
export function impact(amount,{immune=false,doubles=0,halves=0,ward=0}={}){
  integer(amount,0);
  integer(doubles,0,53);
  integer(halves,0,53);
  integer(ward,0);
  if(immune)return 0;
  const amplified=integer(amount*2**doubles,0);
  return Math.max(0,Math.ceil(amplified/2**halves)-ward);
}

// Independent contact effects resolve in declaration order. A ward blocks
// the effect after its saving throw. In single mode choose one enabled effect.
export function contactEffects(draw,effects,{single=false,chance=100}={}){
  integer(chance,0,100);
  const active=effects.filter(effect=>effect.enabled!==false);
  for(const effect of active){
    if(effect.id==null)throw new TypeError("effects: missing contact id");
    if(effect.minimum!=null){
      integer(effect.sides,1);
      integer(effect.minimum,0);
    }
  }
  if(!active.length||!chance||chance<100&&!percent(draw,chance))return [];
  const chosen=single?[active[drawIndex(draw,active.length)]]:active;
  return chosen.filter(e=>!(e.minimum!=null&&saved(draw,e.sides,e.minimum))&&!e.warded)
    .map(e=>e.id);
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
