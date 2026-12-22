import {integer} from "./checks.js";

// Keep each resident's history in the host save. Shared standing is derived
// from current membership so changes never require rewriting other records.
export function relationship({trust=0,hostile=false,credits=[]}={}){
  integer(trust,-100,100);
  if(typeof hostile!=="boolean"||!Array.isArray(credits)||
    credits.some(id=>typeof id!=="string"||!id.length)||new Set(credits).size!==credits.length)
    throw new TypeError("relations: invalid history");
  return {trust,hostile,credits:[...credits]};
}

export function consequence(state,{delta=0,hostile=state.hostile,once}){
  const next=relationship(state);
  integer(delta,-200,200);
  if(typeof hostile!=="boolean")throw new TypeError("relations: invalid hostility");
  if(once!==undefined){
    if(typeof once!=="string"||!once.length)throw new TypeError("relations: invalid event");
    if(next.credits.includes(once))return next;
    next.credits.push(once);
  }
  next.hostile=hostile;
  next.trust=Math.min(100,Math.max(-100,next.trust+delta));
  return next;
}

export function standing(person,peers,{share=50}={}){
  integer(share,0,100);
  if(new Set(peers).size!==peers.length||peers.includes(person))
    throw new TypeError("relations: expected distinct peers");
  const total=peers.reduce((sum,p)=>sum+integer(p.trust,-100,100),0);
  const influence=Math.trunc(total*share/100);
  return Math.max(-100,Math.min(100,integer(person.trust,-100,100)+influence));
}

// Evaluate again at settlement. Rejection or insufficient funds never charges
// the payer. A counter is a proposal, not permission to debit the higher sum.
export function negotiate({price,offer,balance,discount=0,hostile=false}){
  integer(price,1,Math.floor(Number.MAX_SAFE_INTEGER/100));
  integer(offer,1,price);
  integer(balance,0);
  integer(discount,0,100);
  if(typeof hostile!=="boolean")throw new TypeError("relations: invalid hostility");
  const minimum=Math.max(1,price-Math.floor(price*discount/100));
  const status=hostile?"hostile":offer<minimum?"counter":offer>balance?"short":"accepted";
  const paid=status==="accepted"?offer:0;
  return {status,minimum,paid,balance:balance-paid};
}
