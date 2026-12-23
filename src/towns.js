import {truce} from "./parley.js";

const jobs=["Free","Grower","Builder","Scribe"];
const districts=["Granary","Workshop","Academy"];
const key=p=>p.x+","+p.y;
const people=p=>p.pop??1;
const staff=p=>Array.from({length:people(p)},(_,i)=>p.jobs?.[i]??0);
function output(p){
  const workers=staff(p);
  return districts.map((name,i)=>workers.filter(j=>j===i+1).length*(p.district===name?2:1));
}
export function cityWork(p){
  return p.level+Number(p.focus==="Forge")+(p.city?output(p)[1]:0);
}
export function finishDistrict(p,job){
  if(!districts.includes(job.type))return false;
  p.district=job.type;
  return true;
}
export function workTown(s,p){
  if(!p.jobs)return;
  const [grain,,charts]=output(p);
  p.grain=Math.min(12,(p.grain??0)+grain);
  s.charts+=charts;
}

// Two supply areas can touch without overlapping. Follow only surveyed, supplied land.
function destinations(p,net){
  if(!net.cities.includes(p)||net.cities.length<2)return [];
  const seen=new Set([key(p)]),queue=[p];
  for(const {x,y} of queue){
    for(const q of [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]){
      const id=key(q);
      if(net.connected.has(id)&&!seen.has(id)){seen.add(id);queue.push(q);}
    }
  }
  return net.cities.filter(q=>q!==p&&seen.has(key(q)));
}

function council(s,net){
  const b=s.borders,l=b.league,towns=s.sites.filter(p=>p.city);
  const p=towns[l.townIndex??0]??towns[0],active=net.cities.includes(p);
  const worker=(p?.worker??0)%(p?people(p):1);
  const links=destinations(p,net),to=links.find(q=>key(q)===p.recipient)??links[0];
  const partner=l.talkIndigo?l.indigo:b,r=partner.realm;
  const name=l.talkIndigo?"Indigo":"Copper";
  // Indigo provisions settlers. Copper arms patrols unless its granaries run low.
  const bid=p?.bid;
  const preference=l.talkIndigo||r.grain<2;
  const alternate=bid?.turn===b.turn&&bid.name===name&&bid.grain!==preference;
  const flexible=alternate&&r.trust>0&&r.timber>1;
  const grain=flexible?bid.grain:preference;
  const amount=(grain?3:2)-Number(r.trust>0);
  const demand=amount+(grain?" grain":" iron");
  const price=Math.min(r.timber,l.talkIndigo?3:2)-Number(!!flexible);
  const reason=r.grievance?"Raid grievance "+r.grievance:partner.peace?"Peace "+partner.peace:
    !price?"No timber to trade":null;
  const pending=bid?.name===name&&bid.turn===b.turn&&!reason;
  const counter=alternate&&!flexible;
  return {b,l,towns,p,active,worker,to,links,partner,r,name,grain,amount,demand,price,reason,pending,counter};
}

export function townView(s,net){
  const {l,p,active,worker,to,name,price,demand,reason,pending,counter,r}=council(s,net);
  const title=p?p.city+" ("+key(p)+") · "+(active?"Pop "+people(p):"Offline"):"Found a city with Masonry";
  const [grain,,charts]=active?output(p):[0,0,0];
  const queue=p?.queue?.map(j=>j.type+" "+j.left).join(" > ")||"Queue empty";
  return {title,x:p?.x,y:p?.y,
    staff:p?"Resident "+(worker+1)+" · "+jobs[staff(p)[worker]]+" · "+(p.district??"No district"):"Build a Lodge or Archive",
    yields:"+"+grain+" grain · "+(active?cityWork(p):0)+" work · +"+charts+" charts",
    queue,stores:"Grain "+(p?.grain??0)+"/12 · Iron "+(l.iron??0)+" · Food "+(p?.food??0)+"/4",
    link:to?"Ship to "+to.city+" · "+(to.grain??0)+"/12":"No linked city",
    rival:name+" · "+(l.talkIndigo?"Settlers":"Raiders")+" · Trust "+r.trust,
    terms:reason??((pending?(counter?"Counter ":"Offer "):"Wants ")+demand+" for "+price+" charts"),
    pending};
}

export function townOrders(s,net,offer){
  const {b,l,p,active,worker,to,links,towns,partner,r,name,grain,amount,demand,price,reason,pending}=council(s,net);
  const end=s.outcome?"Campaign over":null;
  const closed=end||(!p?"Found a city":!active?"Restore city supply":null);
  const queue=p?.queue??[];
  offer("nextTown","Next city",towns.length<2?"Need two cities":null,()=>{l.townIndex=(towns.indexOf(p)+1)%towns.length;});
  offer("resident","Next resident",closed||(people(p)<2?"Need two residents":null),()=>{p.worker=(worker+1)%people(p);});
  offer("assign","Job > "+jobs[((p?staff(p)[worker]:0)+1)%jobs.length],closed,()=>{
    p.jobs=staff(p);p.jobs[worker]=(p.jobs[worker]+1)%jobs.length;
  });
  for(const type of districts){
    offer(type,type+" · 3",closed||(queue.length>=2?"Queue full":p.district===type?"Already built":
      queue.some(j=>districts.includes(j.type))?"District queued":s.charts<3?"Need 3 charts":null),()=>{
      s.charts-=3;(p.queue??=[]).push({type,left:4,cost:3});
    });
  }
  offer("priority","Swap queue",closed||(queue.length<2?"Need two jobs":null),()=>queue.reverse());
  offer("refundTown","Refund last",closed||(!queue.length?"Queue empty":null),()=>{s.charts+=queue.pop().cost??1;});
  offer("recipient","Destination",closed||(links.length<2?"Need two destinations":null),()=>{
    p.recipient=key(links[(links.indexOf(to)+1)%links.length]);
  });
  offer("sendGrain","Ship grain",closed||(!to?"Connect two cities":!p.grain?"Need grain":to.grain>=12?"Store full":null),()=>{
    p.grain--;to.grain=(to.grain??0)+1;
  });
  offer("feedTown","Feed · 1 grain",closed||(!p.grain?"Need grain":people(p)>=5?"Full population":p.food>=4?"Growth ready":null),()=>{
    p.grain--;p.food=(p.food??0)+1;
  });
  offer("partner","Talk to "+(l.talkIndigo?"Copper":"Indigo"),end,()=>{l.talkIndigo=!l.talkIndigo;});
  const stop=closed||reason;
  for(const kind of ["grain","iron"]){
    offer("offer"+kind,"Offer "+kind,stop,()=>{
      p.bid={name,turn:b.turn,grain:kind==="grain"};
    });
  }
  const funds=(grain?p?.grain:l.iron)??0;
  const ready=stop||(!pending?"Make an offer":funds<amount?"Need "+demand:null);
  offer("accept","Accept",ready,()=>{
    if(grain){p.grain-=amount;r.grain+=amount;}else{l.iron-=amount;r.timber+=amount;}
    r.timber-=price;s.charts+=price;r.trust++;partner.peace=3;truce(b,partner);delete p.bid;
  });
  offer("decline","Decline",closed||(!pending?"No pending offer":null),()=>{delete p.bid;});
}
