// A handler may return {call:id} to enter a child, false to leave this
// block, or nothing to continue. Return to the caller even on a failed
// child condition. Hosts own instructions, effects and transaction scope.
export function runEvents(start,lookup,execute,{depth=8,budget=4096}={}){
  if(!Number.isSafeInteger(depth)||depth<0||!Number.isSafeInteger(budget)||budget<1)
    throw new RangeError("interaction: invalid event limits");
  const stack=[],active=new Set(),issues=[];
  let steps=0;
  function enter(id){
    const reason=active.has(id)?"cycle":stack.length>depth?"depth":null;
    const block=reason?null:lookup(id);
    if(reason||block==null){
      issues.push({id,reason:reason??"missing"});
      return;
    }
    if(!Array.isArray(block))throw new TypeError("interaction: expected event block");
    stack.push({id,block,index:0});
    active.add(id);
  }
  enter(start);
  while(stack.length){
    const frame=stack.at(-1);
    if(frame.index===frame.block.length){
      active.delete(frame.id);
      stack.pop();
      continue;
    }
    if(steps===budget){
      issues.push({id:frame.id,reason:"budget"});
      break;
    }
    steps++;
    const result=execute(frame.block[frame.index++],frame.id);
    if(result===false)frame.index=frame.block.length;
    else if(result!=null&&Object.hasOwn(result,"call"))enter(result.call);
  }
  return {steps,issues};
}

// Host stores the secret and supplies checks. Inspecting a hazard cannot
// be repeated for a second guess. Only a newly resolved action pays out.
export function containerStep(state,action,check,{avoid=()=>false}={}) {
  if(state.closed||!["inspect","open","disarm","leave"].includes(action)||
      (action==="inspect"&&Object.hasOwn(state,"finding")))return null;
  if(action==="inspect")return {...state,finding:check(state.hazard)};
  if(action==="leave")return {...state,closed:true,opened:false,triggered:false};
  const safe=!state.hazard||(action==="disarm"&&check(state.hazard)===true);
  // A failed disarm may be recoverable. Preserve the inspection and
  // leave the container unresolved, with no trap or payout yet.
  if(!safe&&action==="disarm"&&avoid(state.hazard))return {...state,closed:false,opened:false,triggered:false};
  return {...state,closed:true,opened:true,triggered:!safe};
}

// Topics can have aliases and share a response. Explicit stages prevent
// a stale choice from another question from committing a transition.
export function topics(script,stage) {
  return script.filter(t=>t.stage===stage);
}
export function reply(script,stage,keyword) {
  const match=topics(script,stage).find(t=>t.keyword===keyword);
  return match ? {stage:match.next??stage,response:match.response} : null;
}

// The host supplies the answer check and owns the reward. A hint survives
// failed attempts and leaving the conversation. Finished challenges cannot pay twice.
export function challengeStep(state,action,correct){
  if(state.solved)return null;
  if(action==="hint")return state.hinted?null:{...state,hinted:true};
  if(action!=="answer"||typeof correct!=="boolean")return null;
  const attempts=(state.attempts??0)+1;
  if(!Number.isSafeInteger(attempts)||attempts<1)throw new RangeError("interaction: attempts");
  return {...state,attempts,solved:correct,unaided:correct&&!state.hinted};
}

// Exchange physical instances, preserving other items and their ordering.
// A previously completed offer cannot be repeated after restoring a save.
export function exchangeItem(state,offer) {
  if(!offer.id||state.completed.includes(offer.id))return null;
  const slot=state.items.findIndex(i=>!i.equipped&&!i.bound&&offer.accept(i));
  if(slot<0)return null;
  return {...state,items:state.items.map((i,n)=>n===slot?{...offer.give}:i),
    completed:[...state.completed,offer.id]};
}
