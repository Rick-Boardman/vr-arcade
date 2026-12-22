import {drawIndex,integer} from "./checks.js";

// Each swing rolls for accuracy before consuming its own damage dice.
// Negative modifiers can reduce the series to zero but never heal a target.
export function attackSeries(draw,attacks,minimum,roll,sides=20){
  integer(sides,1);
  integer(minimum,0,sides);
  let damage=0,hits=0;
  for(const attack of attacks){
    if(drawIndex(draw,sides)<minimum)continue;
    hits++;
    damage=integer(damage+roll(attack),Number.MIN_SAFE_INTEGER);
  }
  return {hits,damage:Math.max(0,damage)};
}

// Commands carry stable ids. Resolve against current targets, so an earlier
// action can eliminate or disable an actor before its scheduled turn.
export function round(actors,commands,resolve,canAct=a=>a.hp>0) {
  const byId=new Map(actors.map(a=>[a.id,a]));
  if(byId.size!==actors.length||byId.has(undefined))throw new Error("combat: duplicate or missing actor");
  const scheduled=new Set();
  for(const c of commands){
    if(!byId.has(c.actor)||scheduled.has(c.actor)||!Number.isFinite(c.speed)||
       !Array.isArray(c.targets)||c.targets.some(id=>!byId.has(id))||new Set(c.targets).size!==c.targets.length)
      throw new Error("combat: invalid command");
    scheduled.add(c.actor);
  }
  const events=[];
  for(const c of [...commands].sort((a,b)=>b.speed-a.speed)){
    const actor=byId.get(c.actor);
    if(!canAct(actor,c))continue;
    const targets=c.targets.map(id=>byId.get(id)).filter(t=>t.hp>0);
    if(c.targets.length&&!targets.length)continue;
    events.push(resolve(actor,c,targets));
  }
  return events;
}
export function strike(target,power,armor=0,resistance=0) {
  if(![power,armor,resistance,target.hp].every(Number.isFinite)||power<0||resistance<0||resistance>1||target.hp<0)
    throw new RangeError("combat: damage");
  const damage=Math.min(target.hp,Math.max(0,Math.floor((power-armor)*(1-resistance))));
  target.hp-=damage;
  return damage;
}
export function encounter(table,random) {
  return table.flatMap(({id,chance,count})=>{
    if(!random.chance(chance))return [];
    const n=random.roll(...count);
    if(n<0||n>1000)throw new RangeError("combat: group size");
    return Array.from({length:n},()=>id);
  });
}
