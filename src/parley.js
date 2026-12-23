const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const key=p=>p.x+","+p.y;
const hp=u=>u.hp??4;
const range=u=>u.rank==="Archer"?3:2;
export const wounded=u=>hp(u)===1;

export function hit(u){
  if(u.rank==="Shield"&&!u.blocked){u.blocked=true;return;}
  u.hp=Math.max(1,hp(u)-1);
}

function options(s,board,net){
  const b=s.borders,l=b.league,i=l.indigo,u=l.companies?.[l.selected];
  const targets=[];
  function add(p,side,type){
    if(!u||!p||distance(p,u)>range(u)||board.tile(p.x,p.y).water||
      (board.visible&&!board.visible(p.x,p.y)))return;
    targets.push({p,side,type,id:(side===i?"Indigo":"Copper")+" "+type+" "+key(p)});
  }
  for(const p of b.posts)if(p.town&&(p.owner==="rival"||p.owner==="indigo"))
    add(p,p.owner==="indigo"?i:b,"town");
  for(const side of [b,i]){
    add(side.realm.patrol,side,"patrol");
    add(side.band,side,"leader");
  }
  const target=targets.find(t=>t.id===l.aim)??targets[0];
  const partner=l.envoyIndigo?i:b;
  return {u,targets,target,partner,supplied:u&&net.connected.has(key(u))};
}

export function warView(s,board,net){
  const b=s.borders,l=b.league,{u,target,partner,supplied}=options(s,board,net);
  const status=u?"Co "+(l.selected+1)+" · "+hp(u)+"/4 HP · "+(u.rank??((u.xp??0)+" XP"))+
    " · "+(supplied?u.steps+" moves":"Cut off"):"Raise a company in Army";
  const aim=target?target.id+(target.type==="town"?" · "+(target.p.damage??0)+"/2":""):"No targets in range";
  const relations=(partner===b?"Copper":"Indigo")+" · "+(partner.peace?"Peace "+partner.peace:"No pact")+
    " · Iron "+(l.iron??0)+(l.allied?" · Allies vs you":"");
  return {status,aim,relations,range:u?range(u):2,mark:target?{x:target.p.x,y:target.p.y}:null};
}

export function warOrders(s,board,net,offer){
  const b=s.borders,l=b.league,{u,targets,target,partner,supplied}=options(s,board,net);
  const locked=s.outcome?"Campaign over":null;
  const idle=locked||(!u?"Raise a company":!supplied?"Restore supply":!u.steps?"Need a move":null);
  offer("aim","Next target",locked||(targets.length<2?"No other target":null),()=>{
    l.aim=targets[(targets.indexOf(target)+1)%targets.length].id;
  });
  offer("volley","Fire",idle||(wounded(u)?"Recover first":!target?"No target":target.side.peace?"Treaty active":
    target.type==="town"&&target.p.damage===2?"Breach open":target.type==="leader"&&target.side.stunned?"Already pinned":null),()=>{
    const {p,type,side}=target;
    if(type==="town"){
      p.damage=(p.damage??0)+1;p.siege=2;
      if(p.damage===2)p.fort=false;
    }else if(type==="leader")side.stunned=true;
    else side.realm.patrol=null;
    side.realm.grievance=2;side.realm.trust=0;
    if(distance(u,p)<=1||p.fort)hit(u);
    u.steps=0;u.xp=(u.xp??0)+1;
    b.event=type==="town"?(p.damage===2?"Walls breached":"Town besieged"):type==="leader"?"Leader pinned":"Patrol defeated";
    b.event+=" · strike at "+p.x+","+p.y;
  });
  offer("recover","Heal +2",idle||(hp(u)===4?"At full health":null),()=>{
    u.hp=Math.min(4,hp(u)+2);u.steps=0;
  });
  for(const rank of ["Archer","Shield"]){
    offer(rank,rank+" · 2 XP",locked||(!u?"Raise a company":u.rank?"Already promoted":(u.xp??0)<2?"Need 2 XP":null),()=>{
      u.rank=rank;u.xp-=2;
    });
  }
  offer("envoySide",partner===b?"Talk to Indigo":"Talk to Copper",locked,()=>{l.envoyIndigo=!l.envoyIndigo;});
  const cost=partner.realm.grievance?2:1;
  offer("armistice","Peace · "+cost+" iron",locked||(partner.peace?"Treaty active":(l.iron??0)<cost?"Need "+cost+" iron":null),()=>{
    l.iron-=cost;partner.realm.timber+=cost;partner.realm.grievance=0;partner.peace=3;
    truce(b,partner);
    b.event="Three turns of peace";
  });
  offer("barter","2 charts for iron",locked||(!partner.peace?"Sign peace first":partner.realm.barterTurn===b.turn?"Already traded":
    s.charts<2?"Need 2 charts":partner.realm.timber<2?"Partner lacks wood":null),()=>{
    s.charts-=2;partner.realm.timber-=2;partner.realm.grain+=2;partner.realm.trust++;
    partner.realm.barterTurn=b.turn;l.iron=(l.iron??0)+1;b.event="Imported one iron";
  });
}

export function coalition(b){
  const l=b.league;
  l.allied=!b.peace&&!l.indigo.peace&&b.posts.filter(p=>p.owner==="you").length>=3;
}

export function liftSiege(p){
  delete p.siege;delete p.damage;
}

export function truce(b,partner){
  b.league.allied=false;
  const owner=partner===b?"rival":"indigo";
  for(const p of b.posts)if(p.owner===owner)liftSiege(p);
}
