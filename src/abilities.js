// Keep empty rows in place so a defeated group never redirects a queued
// action. Recompute at resolution, using the same query as the preview.
export function area(rows,scope,index=0,eligible=actor=>actor.hp>0) {
  if(!Array.isArray(rows)||!rows.every(Array.isArray))
    throw new TypeError("abilities: expected rows");
  if(!["single","row","all"].includes(scope)||!Number.isSafeInteger(index)||index<0)
    throw new RangeError("abilities: invalid area");
  const candidates=scope==="all"?rows.flat():rows[index]??[];
  const targets=[...new Set(candidates.filter(eligible))];
  return scope==="single"?targets.slice(0,1):targets;
}

// Resolve at action time. The caller commits the returned balance and
// applies game-specific effects only to targets in affected.
export function cast(points,cost,targets,{eligible=t=>t.hp>0,resists=()=>false}={}) {
  if(!Number.isSafeInteger(points)||points<0||!Number.isSafeInteger(cost)||cost<0)
    throw new RangeError("abilities: invalid balance or cost");
  if(!Array.isArray(targets)||new Set(targets).size!==targets.length)
    throw new TypeError("abilities: expected distinct targets");
  const result={points,spent:false,affected:[],resisted:[]};
  if(points<cost)return result;
  const valid=targets.filter(t=>eligible(t));
  if(!valid.length)return result;
  for(const target of valid){
    (resists(target)?result.resisted:result.affected).push(target);
  }
  result.points-=cost;
  result.spent=true;
  return result;
}
