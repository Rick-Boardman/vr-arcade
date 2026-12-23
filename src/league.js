import {rivalReport,terms} from "./rival.js";

const key=p=>p.x+","+p.y;
const distance=(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y);
const techs=[
  ["Logistics",3,["Trails"],"7-step supply"],
  ["Drill",3,["Masonry"],"Pikes"],
  ["Engineering",4,["Drill","Logistics"],"Sappers"],
  ["Civics",4,["Guilds"],"Prestige win"],
  ["Embassies",5,["Civics","Sailing"],"Alliance win"]
];

export function startLeague(b){
  const home=b.posts.filter(p=>!p.owner).sort((p,q)=>distance(q,b.band)-distance(p,b.band))[0];
  const start=home??b.center;
  if(home){home.owner="indigo";home.town=true;}
  b.league={pikes:0,sappers:0,hold:0,enemyHold:0,
    indigo:{score:0,hold:0,peace:0,deliveries:0,band:{x:start.x,y:start.y},
      realm:{grain:4,timber:1,trust:0,grievance:0,patrol:null,report:home?"Founded a market town":"Seeking land"}}};
}

// View the shared map and independent treasury from Indigo's side.
export function indigoState(s) {
  const b=s.borders,i=b.league.indigo;
  return {units:s.units,known:s.known,prestige:s.prestige,rival:i.score,
    borders:{...i,id:"indigo",posts:b.posts,center:b.center}};
}

export function supply(s,board){
  const b=s.borders,range=s.known.includes("Logistics")?7:4;
  const mapped=new Set(s.mapped),blocked=new Set(b.posts.filter(p=>p.owner&&p.owner!=="you").map(key));
  const open=p=>mapped.has(key(p))&&!blocked.has(key(p))&&!board.tile(p.x,p.y).water;
  const cities=s.sites.filter(p=>p.city&&open(p));
  const queue=cities.map(({x,y})=>({x,y,d:0})),connected=new Set(queue.map(key));
  for(const p of queue){
    if(p.d===range)continue;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const next={x:p.x+dx,y:p.y+dy,d:p.d+1};
      if(!connected.has(key(next))&&open(next)){
        connected.add(key(next));queue.push(next);
      }
    }
  }
  return {cities,range,connected,posts:b.posts.filter(p=>p.owner==="you"&&connected.has(key(p))).length};
}

export function leagueView(s,board,visible){
  const b=s.borders,l=b.league,i=l.indigo,net=supply(s,board),u=s.units[s.active];
  const post=b.posts.find(p=>key(p)===key(u));
  const city=s.sites.find(p=>key(p)===key(u)&&p.city);
  return {indigo:rivalReport(indigoState(s),visible),band:visible(i.band)?i.band:null,
    towns:net.cities.length,supplied:net.posts,linked:net.connected.has(key(u)),
    routes:[...net.connected].map(k=>{const [x,y]=k.split(",").map(Number);return {x,y};}).filter(p=>visible(p)),
    research:techs.map(([id,,,effect])=>({id,effect})),
    status:city?city.city:post?.pike?"Pike garrison":net.connected.has(key(u))?"Supplied":"Outside supply",
    range:net.range,score:"Copper "+s.rival+" · Indigo "+i.score,
    progress:"Supply "+net.posts+"/4 · Held "+l.hold+"/3",
    diplomacy:"Convoys C "+b.deliveries+"/2 · I "+i.deliveries+"/2",
    pressure:"Enemy hold C "+l.enemyHold+"/3 · I "+i.hold+"/3"};
}

export function leagueOrders(s,board,offer,site){
  const b=s.borders,l=b.league,i=l.indigo,u=s.units[s.active];
  const post=b.posts.find(p=>key(p)===key(u));
  const locked=s.outcome?"Campaign over":null;
  const net=supply(s,board);
  const supplied=net.connected.has(key(u));
  const needs=id=>s.known.includes(id)?null:"Research "+id;
  const foreign=post?.owner&&post.owner!=="you";
  offer("city","Found city · 3",locked||(!site?"Build Lodge or Archive":site.city?"Already a city":
    foreign?"Capture this post":board.tile(u.x,u.y).water?"Site flooded":
    s.sites.some(p=>p.city&&distance(p,u)<3)?"Cities need 3 tiles apart":needs("Masonry")||
    (!u.steps?"Need one move":s.charts<3?"Need 3 charts":null)),()=>{
    s.charts-=3;u.steps--;site.city="City "+(1+s.sites.filter(p=>p.city).length);s.prestige+=3;
  });
  for(const [type,tech] of [["Pike","Drill"],["Sapper","Engineering"]]){
    offer(type,type+" · 2",locked||needs(tech)||(!site?.city?"Train at city":!supplied?"City cut off":
      site.queue?.length>=2?"Queue full":s.charts<2?"Need 2 charts":null),()=>{
      s.charts-=2;(site.queue??=[]).push({type,left:2,cost:2});
    });
  }
  offer("garrison","Post pike",locked||(!supplied?"Connect to city":post?.owner!=="you"?"Stand on your post":
    post.pike?"Already stationed":!l.pikes?"Train a Pike":null),()=>{l.pikes--;post.pike=true;});
  const {price,refusal}=terms(indigoState(s));
  offer("indigo","Indigo pact · "+price,locked||(i.peace?"Pact active":refusal||(s.charts<price?"Need "+price+" charts":null)),()=>{
    s.charts-=price;i.peace=4;i.realm.timber+=price;
  });
  offer("envoy","Indigo cargo · 1",locked||(!site?.city?"Queue at city":!supplied?"City cut off":
    site.queue?.length>=2?"Queue full":!s.charts?"Need 1 chart":null),()=>{
    s.charts--;(site.queue??=[]).push({type:"Envoy",left:2});
  });
  for(const [id,cost,prereqs,effect] of techs){
    const missing=prereqs.filter(t=>!s.known.includes(t));
    offer(id,id+" "+(s.known.includes(id)?"done":cost),locked||(s.known.includes(id)?effect:
      missing.length?"Needs "+missing.join(" + "):s.charts<cost?"Need "+cost+" charts":null),()=>{
      s.known.push(id);s.charts-=cost;b.event=effect;
    });
  }
}

export function leagueVictory(s,board){
  const b=s.borders,l=b.league,i=l.indigo,net=supply(s,board);
  const held=owner=>b.posts.filter(p=>p.owner===owner&&!board.tile(p.x,p.y).water).length>=4;
  l.hold=net.posts>=4?l.hold+1:0;
  l.enemyHold=held("rival")?l.enemyHold+1:0;
  i.hold=held("indigo")?i.hold+1:0;
  if(l.hold>=3)s.outcome="Dominion won";
  else if(net.cities.length&&s.known.includes("Embassies")&&b.deliveries>=2&&i.deliveries>=2)s.outcome="Alliance won";
  else if(net.cities.length&&s.known.includes("Civics")&&s.prestige>=48)s.outcome="Charter won";
  else if(l.enemyHold>=3||s.rival>=48)s.outcome="Copper won";
  else if(i.hold>=3||i.score>=48)s.outcome="Indigo won";
}
