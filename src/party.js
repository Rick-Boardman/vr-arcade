import {integer} from "./checks.js";

// Rosters own their actors. Formations reference those same actors.
export function recruit(crew,candidate,capacity,accept=()=>true) {
  if(!Number.isSafeInteger(capacity)||capacity<1) throw new RangeError("party: capacity");
  if(crew.length>=capacity||crew.includes(candidate)||!accept(candidate,crew))return false;
  crew.push(candidate);
  return true;
}
export function rotate(crew) {
  if(crew.length)crew.push(crew.shift());
}

// Preserve actor identity and the original order as vacancies close.
export function ranks(formation,width,occupies=actor=>actor.hp>0) {
  integer(width,1);
  const result=[];
  for(const actor of formation){
    if(!occupies(actor))continue;
    if(!result.length||result.at(-1).length===width)result.push([]);
    result.at(-1).push(actor);
  }
  return result;
}

// Opposing front ranks are one step apart. The host chooses which
// occupants block a rank and whether each target is a unit or a group.
export function inReach(actor,allies,opponents,reach) {
  integer(reach,0);
  const depth=allies.findIndex(row=>row.includes(actor));
  if(depth<0||depth>=reach)return [];
  return opponents.slice(0,reach-depth).flat();
}
export function guard(formation,hit,width,limit=1) {
  if(![width,limit].every(n=>Number.isSafeInteger(n)&&n>=0)||!Number.isFinite(hit))
    throw new RangeError("party: invalid guard");
  const ally=formation.slice(0,width).find(a=>a.hp>0);
  if(!ally||hit<1)return hit;
  const absorbed=Math.min(hit,limit,ally.hp);
  ally.hp-=absorbed;
  return hit-absorbed;
}
export function share(total,actors) {
  if(!Number.isSafeInteger(total)||total<0||!actors.length)throw new RangeError("party: invalid share");
  return actors.map((_,i)=>Math.floor(total/actors.length)+Number(i<total%actors.length));
}
