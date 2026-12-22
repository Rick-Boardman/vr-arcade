import {integer,percent} from "./checks.js";

// A failed attempt advances one condition. A successful attempt that
// cannot pay its vitality cost goes directly to the terminal condition.
export function revival(draw,actor,{stages,healthy,chance,hp,cost=0,minimum=0}) {
  if(!Array.isArray(stages)||stages.length<2||new Set(stages).size!==stages.length||
     stages.includes(healthy)||healthy==null||stages.some(s=>s==null))
    throw new RangeError("recovery: conditions");
  const index=stages.indexOf(actor.status);
  if(actor.hp!==0||index<0||index===stages.length-1)return null;
  integer(hp,1,integer(actor.hpMax,1));
  integer(cost,0);
  integer(minimum,0);
  integer(actor.vitality,0);
  if(!percent(draw,chance))return {status:stages[index+1],hp:0,vitality:actor.vitality};
  if(cost&&actor.vitality-cost<minimum)return {status:stages.at(-1),hp:0,vitality:actor.vitality};
  return {status:healthy,hp,vitality:actor.vitality-cost};
}

// Actors retain roster identity. Locations are ordered integer tuples,
// including the region or floor when coordinates alone are ambiguous.
function location(point) {
  if(!Array.isArray(point)||!point.length||!Array.from(point).every(Number.isSafeInteger))
    throw new RangeError("recovery: location");
}
function checkParty(party,missing,point) {
  location(point);
  if(new Set(party).size!==party.length||party.some(actor=>missing.has(actor)))
    throw new Error("recovery: duplicate actor");
}
export function strand(party,missing,point,eligible=()=>true) {
  checkParty(party,missing,point);
  const next=new Map(missing);
  for(const actor of party)if(eligible(actor))next.set(actor,point.slice());
  return {party:[],missing:next};
}

// Preview and apply use the same search. Keep anyone who cannot fit
// at the original location in discovery order for the next trip.
export function rescue(party,missing,point,capacity) {
  checkParty(party,missing,point);
  integer(capacity,party.length);
  const next=new Map(missing),rescued=[];
  let remaining=0;
  for(const [actor,place] of missing){
    location(place);
    if(place.length!==point.length||!place.every((n,i)=>n===point[i]))continue;
    if(party.length+rescued.length===capacity){remaining++;continue;}
    rescued.push(actor);
    next.delete(actor);
  }
  return {party:[...party,...rescued],missing:next,rescued,remaining};
}
