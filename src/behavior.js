import { prioritizeNeeds } from "./simulation.js";

function distance(a,b) {
  const result = Math.hypot(a.x-b.x,a.z-b.z);
  if (!Number.isFinite(result)) throw new RangeError("arcade/behavior: invalid position");
  return result;
}

// Game supplies observations and applies the returned unit steering intent.
// Keep memory in simulation state so replay and branches retain patrol progress.
export function decide({sight = 20, avoid = 2, reach = 1, patrol = [], goals = {}, follow},
    {self, nearby = [], needs = {}, interrupt, memory = {}}) {
  if (![sight,avoid,reach].every(n=>Number.isFinite(n) && n>=0) ||
      !Number.isSafeInteger(memory.index ?? 0) || (memory.index ?? 0)<0)
    throw new RangeError("arcade/behavior: invalid perception or patrol");
  const visible = nearby.map(entity=>({entity,d:distance(self,entity)}))
    .filter(({d})=>d<=sight).sort((a,b)=>a.d-b.d);
  const hazard = visible.find(({entity,d})=>entity.obstacle && d<avoid);
  const need = prioritizeNeeds(needs).find(n=>Object.hasOwn(goals,n.id));
  const leader = visible.find(({entity})=>follow != null && entity.id===follow);
  let index = patrol.length ? (memory.index ?? 0)%patrol.length : 0;
  let activity = "idle", target;
  if (hazard) {
    activity = "avoid";
    target = hazard.entity;
  } else if (interrupt) {
    activity = "interrupt";
    target = interrupt;
  } else if (need) {
    activity = "need:" + need.id;
    target = goals[need.id];
  } else if (leader) {
    activity = "follow";
    target = leader.entity;
  } else if (patrol.length) {
    activity = "patrol";
    if (distance(self,patrol[index])<=reach) index=(index+1)%patrol.length;
    target = patrol[index];
  }
  let x=0,z=0;
  if (target) {
    const d=distance(self,target);
    if (hazard && d===0) x=1;
    else if (hazard || d>reach) {
      const factor = (hazard ? -1 : 1)/d;
      x=(target.x-self.x)*factor;
      z=(target.z-self.z)*factor;
    }
  }
  return {x,z,activity,changed:activity!==memory.activity, memory:{activity,index},
    visible:visible.map(v=>v.entity.id)};
}

export function vehicleGuard({maxSpin, maxGain, limit = 3}) {
  if (![maxSpin,maxGain].every(v=>Number.isFinite(v) && v>0) ||
      !Number.isSafeInteger(limit) || limit<1) throw new RangeError("arcade/behavior: invalid limits");
  return ({speed, spin, previousSpeed, strikes = 0}) => {
    if (!Number.isSafeInteger(strikes) || strikes<0) throw new RangeError("arcade/behavior: invalid strikes");
    if (![speed,spin,previousSpeed].every(Number.isFinite)) return {action:"recover",strikes:0};
    if (Math.abs(spin)<=maxSpin && Math.abs(speed)-Math.abs(previousSpeed)<=maxGain)
      return {action:"accept",strikes:0};
    return strikes+1>=limit ? {action:"recover",strikes:0} : {action:"reject",strikes:strikes+1};
  };
}
