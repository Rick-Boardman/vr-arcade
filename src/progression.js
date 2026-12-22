import {drawIndex,integer} from "./checks.js";

// Each tier has its own budget. An inactive career retains the minimum
// granted by known skills, without opening any new tiers.
export function capacities(known,tiers,{level,delay=0,interval=1,cap}){
  integer(level,0);
  integer(delay,0);
  integer(interval,1);
  integer(cap,1);
  const mastered=new Set(known);
  return tiers.map((skills,i)=>{
    const minimum=skills.filter(id=>mastered.has(id)).length;
    return Math.min(cap,Math.max(minimum,level-delay-i*interval));
  });
}

// The first skill in an empty, unlocked tier is guaranteed. Other unknown
// skills get one independent attempt, in catalog order, on each advancement.
export function learnTiers(known,tiers,limits,draw,{score,sides}){
  integer(sides,1);
  integer(score,0);
  if(limits.length!==tiers.length)throw new RangeError("progression: tier count");
  const mastered=new Set(known),learned=[];
  tiers.forEach((skills,i)=>{
    if(!integer(limits[i],0))return;
    let started=skills.some(id=>mastered.has(id));
    for(const id of skills){
      if(mastered.has(id))continue;
      if(drawIndex(draw,sides)>=score&&started)continue;
      mastered.add(id);
      learned.push(id);
      started=true;
    }
  });
  return learned;
}

// Reroll the whole pool, applying the modifier and minimum per die.
export function rollMaximum(previous,draw,{count,sides,bonus=0,growth=1}){
  integer(previous,0);
  integer(count,1,10000);
  integer(sides,1);
  integer(bonus,-Number.MAX_SAFE_INTEGER);
  integer(growth,0);
  let total=0;
  for(let i=0;i<count;i++)total+=Math.max(1,drawIndex(draw,sides)+1+bonus);
  return integer(Math.max(total,previous+growth),0);
}

// Preserve a distinct entry for each stint, even on returning to an old role.
export function careerRecord(history,{role,level,age}){
  if(typeof role!=="string"||!role)throw new TypeError("progression: role");
  integer(level,1);
  integer(age,history.at(-1)?.age??0);
  return [...history,{role,level,age}];
}
