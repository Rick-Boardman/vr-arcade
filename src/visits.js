// A visit owns active and cleared site sets plus a map of returning groups.
// The caller supplies the connected sites and keeps campaign quotas separately.
export function clearSites(visit, sites, mark=true) {
  for(const site of sites){
    visit.active.delete(site);
    visit.guards.delete(site);
    if(mark)visit.cleared.add(site);
  }
}

export function leaveGroups(visit, site, groups, recover=g=>g) {
  const survivors=[];
  for(const group of groups){
    const members=group.members.filter(m=>m.hp>0).map(m=>({...m}));
    if(members.length)survivors.push(recover({...group,members}));
  }
  if(survivors.length)visit.guards.set(site,survivors);
  else visit.guards.delete(site);
}

export function resumeGroups(visit, sites) {
  for(const site of sites){
    if(!visit.active.has(site)||!visit.guards.has(site))continue;
    const groups=visit.guards.get(site);
    visit.guards.delete(site);
    return groups;
  }
  return null;
}

// Zero is exhausted, negative is unlimited. Spend on a new fight only.
export function spendEncounter(quotas, key, initial) {
  const left=quotas.get(key)??initial;
  if(!Number.isSafeInteger(left))throw new RangeError("visits: quota");
  if(left>0)quotas.set(key,left-1);
  return left!==0;
}
