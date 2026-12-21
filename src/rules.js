// Deterministic, serializable rules. Hosts choose the seed, odds and content.
export function dice(seed) {
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw new RangeError("dice: seed");
  let state=seed;
  function roll(count,sides,bonus=0) {
    if (![count,sides,bonus].every(Number.isSafeInteger)||count<0||count>10000||
        sides<1||sides>0xffffffff||!Number.isSafeInteger(count*sides+Math.abs(bonus)))
      throw new RangeError("dice: invalid roll");
    let total=bonus;
    for(let i=0;i<count;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      total+=1+Math.floor(state/4294967296*sides);
    }
    return total;
  }
  return {roll,get seed(){return state;},chance(percent){
    if(!Number.isInteger(percent)||percent<0||percent>100) throw new RangeError("dice: chance");
    return roll(1,100)<=percent;
  }};
}

export function eligible(stats,minimum={}) {
  return Object.entries(minimum).every(([key,n])=>Number.isFinite(n)&&Number.isFinite(stats[key])&&stats[key]>=n);
}

// Effects sharing an id refresh instead of stacking. The base is never edited.
export function applyEffect(active,effect) {
  if(!effect.id||!Number.isSafeInteger(effect.turns)||effect.turns<1)
    throw new RangeError("rules: effect duration");
  return [...active.filter(e=>e.id!==effect.id),{...effect}];
}
export function tickEffects(active) {
  return active.filter(e=>e.turns>1).map(e=>({...e,turns:e.turns-1}));
}
export function attributes(base,modifiers) {
  const result={...base};
  for(const mod of modifiers) for(const [key,n] of Object.entries(mod.stats||{})){
    if(!Object.hasOwn(result,key)||!Number.isFinite(result[key]+n)) throw new RangeError("rules: modifier");
    result[key]+=n;
  }
  return result;
}

export function advanceLevel(xp,thresholds) {
  if(!Number.isFinite(xp)||xp<0||thresholds.some((n,i)=>!Number.isFinite(n)||n<=(thresholds[i-1]??0)))
    throw new RangeError("rules: level thresholds");
  return thresholds.reduce((level,next)=>level+Number(xp>=next),1);
}
