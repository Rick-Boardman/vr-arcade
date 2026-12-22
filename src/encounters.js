import {drawIndex,integer,percent} from "./checks.js";

// First matching trigger wins. Each check is [die size, winning face]
// and every check in the trigger must pass. Empty checks force a trigger.
export function roaming(draw,triggers){
  for(const trigger of triggers){
    if(trigger.enabled===false)continue;
    if(trigger.checks.every(([size,face])=>{
      integer(size,1);
      integer(face,0,size-1);
      return drawIndex(draw,size)===face;
    }))return trigger;
  }
  return null;
}

// Select a population band uniformly or climb from the first on a
// repeated face. The caller can roll its range with campaign.rewardIndex.
export function populationBand(draw,bands,{advance,portions}={}){
  integer(bands.length,1);
  if(portions!==undefined){
    if(advance||!Array.isArray(portions)||portions.length!==bands.length-1)
      throw new RangeError("encounters: invalid band portions");
    for(const n of portions)integer(n,0,100);
    // Spend a single percentile roll from left to right. Earlier bands
    // take precedence when their portions exhaust the whole distribution.
    let roll=drawIndex(draw,100);
    for(let i=0;i<portions.length;i++){
      if(roll<portions[i])return bands[i];
      roll-=portions[i];
    }
    return bands.at(-1);
  }
  if(!advance)return bands[drawIndex(draw,bands.length)];
  const [size,face]=advance;
  integer(size,1);
  integer(face,0,size-1);
  let index=0;
  while(index+1<bands.length&&drawIndex(draw,size)===face)index++;
  return bands[index];
}

// Build each group before rolling its call for help. Cyclic alliances
// are allowed, bounded by the number of groups the battle can hold.
export function alliedGroups(first,capacity,create,follow){
  integer(capacity,1,10000);
  const groups=[];
  let next=first;
  while(next!=null&&groups.length<capacity){
    groups.push(create(next));
    if(groups.length<capacity)next=follow(next);
  }
  return groups;
}

// Independent chances in priority order, not weights. An unavailable
// option must not change the random stream for the next decision.
export function chooseTactic(draw,options){
  for(const option of options){
    if(option.available===false)continue;
    const chance=integer(option.chance??100,0,100);
    if(chance===100||(chance>0&&percent(draw,chance)))return option;
  }
  return null;
}

// A weaker action this turn need not permanently reduce the shared tier.
// Each use has a separate one-in-decaySides chance to lower the ceiling.
export function useTier(draw,ceiling,{stepDown=0,decaySides}){
  integer(ceiling,1,10000);
  integer(stepDown,0,100);
  integer(decaySides,1);
  let tier=ceiling;
  while(tier>1&&stepDown&&drawIndex(draw,100)>=100-stepDown)tier--;
  return {tier,remaining:ceiling-Number(drawIndex(draw,decaySides)===0)};
}

// Surprise is conditional. A peaceful encounter supersedes either initiative result.
export function opening(draw,{party=0,ambush=0,friendly=0}={}){
  for(const value of [party,ambush,friendly])integer(value,0,100);
  const surprised=chance=>chance>0&&drawIndex(draw,100)>=100-chance;
  const first=surprised(party)?"party":surprised(ambush)?"ambush":"normal";
  return friendly&&percent(draw,friendly)?"friendly":first;
}

// Return changes without mutating actors. The host can update derived equipment stats.
export function disposition(actors,draw,{from,to,chance}){
  integer(chance,0,100);
  if(from==null||to==null||from===to)throw new TypeError("encounters: invalid disposition");
  return actors.filter(a=>percent(draw,chance)&&a.align===from).map(actor=>({actor,align:to}));
}

export function retreatChance(size,{base,smallParty=0,perMissing=0,advantage=0,blocked=false}){
  integer(size,1);
  integer(base,0,100);
  integer(smallParty,0);
  integer(perMissing,0,100);
  integer(advantage,0,100);
  return blocked?0:Math.min(100,base+Math.max(0,smallParty-size)*perMissing+advantage);
}

// Each observer tests once and looks at one slot. Empty or known slots waste the attempt.
export function recognize(observers,groups,draw,score,{slots=groups.length,sides=100}={}){
  if(!groups.some(g=>g.hidden))return [];
  integer(slots,groups.length);
  integer(sides,1);
  const found=new Set(),results=[];
  for(const observer of observers){
    const threshold=integer(score(observer),0);
    if(drawIndex(draw,sides)>=threshold)continue;
    const group=groups[drawIndex(draw,slots)];
    if(!group?.hidden||found.has(group))continue;
    found.add(group);
    results.push({observer,group});
  }
  return results;
}

// Freeze participation before reserving actions in roster order. A later
// join cannot acquire a command until the next planning pass.
export function planGroups(groups,prepare){
  const roster=groups.flatMap((group,index)=>group.members.filter(actor=>actor.hp>0)
    .map((actor,position)=>({group,actor,position,depth:index+1})));
  if(new Set(roster.map(entry=>entry.actor)).size!==roster.length)
    throw new Error("encounters: duplicate participant");
  return roster.map(prepare).filter(turn=>turn!=null);
}

// Test the original target before committing a special action. A melee
// fallback redirects into the front rank and checks its defenses again.
export function planAttack(draw,targets,front,{repelled=()=>false,special=()=>null,hesitation=0}={}){
  integer(hesitation,0,100);
  if(!targets.length)return null;
  const index=drawIndex(draw,targets.length),target=targets[index];
  if(repelled(target))return {target,kind:"repelled"};
  const action=special(target);
  if(action)return {...action,target};
  if(!front.length||hesitation&&percent(draw,hesitation))return null;
  const victim=front[index%front.length];
  return {target:victim,kind:repelled(victim)?"repelled":"melee"};
}

// Regain just over half of the missing tiers without exceeding the ceiling.
export function rallyTier(current,ceiling){
  integer(ceiling,0,10000);
  integer(current,0,ceiling);
  return Math.min(ceiling,1+Math.floor((current+ceiling)/2));
}

// Corpses occupy roster slots for later reward accounting. A live cap is independent.
export function reinforcementSpace(members,{capacity,liveLimit=capacity}){
  integer(capacity,1);
  integer(liveLimit,1,capacity);
  return Math.max(0,Math.min(capacity-members.length,liveLimit-members.filter(m=>m.hp>0).length));
}
export function reinforce(members,create,{capacity,liveLimit=capacity,attempt=()=>true,heard=()=>true}){
  if(!reinforcementSpace(members,{capacity,liveLimit})||!attempt())return "skip";
  if(!heard())return "miss";
  const member=create();
  if(!Number.isFinite(member?.hp)||member.hp<=0||members.includes(member))throw new TypeError("encounters: invalid reinforcement");
  members.push(member);
  return "joined";
}

// A defeated temporary ally frees its slot. Never consume a roll for a blocked summon.
export function summon(current,pool,draw,health){
  if(current?.hp>0||!pool.length)return null;
  const enemy=pool[drawIndex(draw,pool.length)];
  return {enemy,hp:integer(health(enemy),1)};
}
