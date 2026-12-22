import {integer} from "./checks.js";
import {exchange} from "./simulation/simulation.js";

// Values are whole currency units. Games decide which services a merchant offers.
export function appraisal(price,{identified=false,restricted=false,divisor=2,minimumFee=0}={}){
  const value=Math.floor(integer(price,0)/integer(divisor,1));
  return {resale:identified&&!restricted?value:0,fee:value||integer(minimumFee,0)};
}

// The merchant's ordered catalog uses null for unlimited supply, negative
// quantities for reserve lots and zero for an empty shelf. A sellout releases
// one reserve in circular order. A buyback puts the matching lot on sale.
export function trade(stock,index,{action,price,balance,space=true}){
  integer(index,0,stock.length-1);
  integer(price,1);
  integer(balance,0);
  for(const count of stock)if(count!==null)integer(count,-Number.MAX_SAFE_INTEGER);
  if(action!=="buy"&&action!=="sell")throw new TypeError("commerce: unknown trade");
  const buy=action==="buy",count=stock[index];
  if(buy&&count!==null&&count<=0)return {ok:false,reason:"unavailable"};
  if(buy&&!space)return {ok:false,reason:"capacity"};
  if(buy&&balance<price)return {ok:false,reason:"funds"};
  const next=stock.slice();
  let released=null;
  if(count!==null){
    next[index]=buy?count-1:integer(Math.abs(count)+1,1);
    if(next[index]===0){
      for(let offset=1;offset<stock.length;offset++){
        const i=(index+offset)%stock.length;
        if(stock[i]<0){
          released=i;
          next[i]=-stock[i];
          break;
        }
      }
    }
  }
  return {ok:true,stock:next,released,balance:integer(balance+(buy?-price:price),0)};
}

// Resolve a transfer without exposing intermediate debits. A pooled balance
// uses the same conservation rule, with a single recipient chosen by the host.
export function transferFunds(from,to,amount){
  integer(amount,1);
  integer(to,0);
  const result=exchange({from:integer(from,0),to},{from:amount},{to:amount});
  return result.ok?result.stock:null;
}

// Spend in party order without pooling or partially charging on failure.
export function chargeParty(balances,price){
  let due=integer(price,0);
  const next=balances.map(balance=>{
    const paid=Math.min(integer(balance,0),due);
    due-=paid;
    return balance-paid;
  });
  return due?null:next;
}

export function poolFunds(balances,recipient){
  integer(recipient,0,balances.length-1);
  const next=Array(balances.length).fill(0);
  for(const balance of balances)next[recipient]=integer(next[recipient]+integer(balance,0),0);
  return next;
}
