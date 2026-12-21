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
