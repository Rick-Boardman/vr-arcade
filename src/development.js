import {eligible} from "./rules.js";

// The host chooses its time unit. Each threshold applies once when crossed.
export function ageBy(age, elapsed, milestones=[]) {
  if (![age,elapsed,age+elapsed].every(n=>Number.isSafeInteger(n)&&n>=0))
    throw new RangeError("development: invalid elapsed time");
  const until=age+elapsed;
  return {age:until, crossed:milestones.filter(n=>age<n&&n<=until).sort((a,b)=>a-b)};
}

// Preview and execution both check the current character. The game owns
// requirements, training cost, retained skills and equipment restrictions.
export function careerOptions(actor, careers) {
  return careers.filter(c=>c.id!==actor.role && eligible(actor.stats,c.minimum) &&
    (!c.allowed||c.allowed(actor)));
}
export function retrain(actor, career, elapsed) {
  if (!career.id||!careerOptions(actor,[career]).length)return null;
  const {age}=ageBy(actor.age,elapsed);
  return {...actor,age,role:career.id,level:1,xp:0,
    stats:{...(actor.base??actor.stats)},
    skills:[...new Set([...actor.skills,...(career.teaches||[])])],
    gear:actor.gear.map(i=>({...i,equipped:Boolean(i.bound&&i.equipped)}))};
}

// Apply the game's age-sensitive gain/loss policy to a snapshot, not
// partially updated stats. Return a report suitable for a level-up screen.
export function grow(stats, age, adjust, {min=0,max=Infinity}={}) {
  ageBy(age,0);
  if(!Number.isFinite(min)||!(max>=min))throw new RangeError("development: bounds");
  const changed=[], next={...stats};
  for(const [key,value] of Object.entries(stats)){
    const delta=adjust(key,value,age);
    if(!Number.isFinite(delta)||!Number.isFinite(value))throw new RangeError("development: attribute");
    next[key]=Math.max(min,Math.min(max,value+delta));
    if(next[key]!==value)changed.push({key,from:value,to:next[key]});
  }
  return {stats:next,changed};
}
