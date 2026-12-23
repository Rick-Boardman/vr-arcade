import {townOrders,townView,workTown} from "./towns.js";
import {oceanView,oceanOrders,oceanVictory} from "./ocean.js";
import {nationView,nationOrders,nationVictory} from "./nation.js";
import {warView,warOrders,hit,wounded,liftSiege,truce} from "./parley.js";
import {landView,workOrders,paved} from "./works.js";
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
  return {units:s.units,companies:b.league.companies,known:s.known,prestige:s.prestige,rival:i.score,
    borders:{...i,id:"indigo",posts:b.posts,center:b.center,allied:b.league.allied}};
}

export function supply(s,board){
  const b=s.borders,range=s.known.includes("Logistics")?7:4;
  const mapped=new Set(s.mapped),blocked=new Set(b.posts.filter(p=>p.owner&&p.owner!=="you").map(key));
  const open=p=>mapped.has(key(p))&&!blocked.has(key(p))&&!board.tile(p.x,p.y).water;
  const cities=s.sites.filter(p=>p.city&&open(p));
  const queue=cities.map(({x,y})=>({x,y,d:0})),costs=new Map(queue.map(p=>[key(p),0]));
  for(const p of queue){
    if(p.d!==costs.get(key(p))||p.d===range*2)continue;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const next={x:p.x+dx,y:p.y+dy};
      if(!open(next))continue;
      next.d=p.d+(paved(s,next,board.tile(next.x,next.y))?1:2);
      if(next.d<=range*2&&next.d<(costs.get(key(next))??Infinity)){
        costs.set(key(next),next.d);queue.push(next);
      }
    }
  }
  const connected=new Set(costs.keys());
  return {cities,range,connected,posts:b.posts.filter(p=>p.owner==="you"&&connected.has(key(p))).length};
}

export function leagueView(s,board,visible){
  const b=s.borders,l=b.league,i=l.indigo,net=supply(s,board),u=s.units[s.active];
  const post=b.posts.find(p=>key(p)===key(u));
  const city=s.sites.find(p=>key(p)===key(u)&&p.city);
  const army=l.companies??[],unit=army[l.selected??0];
  const town=city?city.city+" · "+(city.focus??"Mixed")+" · Pop "+(city.pop??1)+" · Food "+(city.food??0)+"/4":"Stand on a city to recruit";
  const command=unit?"Co "+(l.selected+1)+" ("+key(unit)+") · "+unit.steps+" moves · "+(net.connected.has(key(unit))?"Supplied":"Cut off"):"No company · Research Drill";
  return {town,command,council:townView(s,net),nation:nationView(s,net),war:warView(s,board,net),iron:l.iron??0,indigo:rivalReport(indigoState(s),visible),band:visible(i.band)?i.band:null,
    ocean:oceanView(s,net),land:landView(s,board,net,visible),towns:net.cities.length,supplied:net.posts,linked:net.connected.has(key(u)),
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
    s.charts-=price;i.peace=4;i.realm.timber+=price;truce(b,i);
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
  const closed=locked||(!site?.city?"Stand on a city":!supplied?"Reclaim city":null);
  for(const focus of ["Farm","Forge"]){
    offer(focus,focus+" · 2",closed||(site.focus===focus?"Already active":s.charts<2?"Need 2 charts":null),()=>{
      site.focus=focus;s.charts-=2;
    });
  }
  const army=l.companies??[],unit=army[l.selected??0];
  offer("muster","Raise company",closed||needs("Drill")||((site.pop??1)<2?"Need 2 population":!l.iron?"Need 1 iron":
    army.length>=net.cities.length?"One company per active city":null),()=>{
      site.pop--;site.jobs?.splice(site.pop);l.iron--;l.selected=army.length;
      army.push({x:u.x,y:u.y,steps:2});l.companies=army;
    });
  offer("cycle","Next company",army.length<2?"Need two companies":null,()=>{l.selected=(l.selected+1)%army.length;});
  for(const [dir,dx,dy] of [["N",0,-1],["E",1,0],["S",0,1],["W",-1,0]]){
    const id="march"+dir,label="March "+dir;
    if(!unit){offer(id,label,"Raise a company");continue;}
    const p={x:unit.x+dx,y:unit.y+dy};
    if(!s.mapped.includes(key(p))){offer(id,label,"Survey first");continue;}
    const terrain=board.tile(p.x,p.y);
    const retreat=!net.connected.has(key(unit))&&net.connected.has(key(p));
    const cost=terrain.rough&&!s.known.includes("Trails")&&!retreat&&!paved(s,p,terrain)?2:1;
    const target=b.posts.find(q=>key(q)===key(p)&&q.owner!=="you");
    const enemy=target?.owner==="indigo"?i:target?.owner==="rival"?b:null;
    const attack=target&&net.connected.has(key(unit));
    offer(id,label+(target?" · Take":" · "+cost),locked||(terrain.water?"Flooded":unit.steps<cost?"Need "+cost+" moves":
      army.some(a=>key(a)===key(p))?"Company in position":target&&!attack?"Restore supply":
      enemy?.peace?"Treaty active":enemy&&wounded(unit)?"Recover first":enemy&&target.fort&&!l.sappers?"Train a Sapper":null),()=>{
        Object.assign(unit,p);unit.steps-=cost;
        if(!target)return;
        if(enemy){
          if(target.damage!==2)hit(unit);
          unit.xp=(unit.xp??0)+1;
          liftSiege(target);
          if(target.fort)l.sappers--;
          enemy.realm.trust=0;enemy.realm.grievance=2;
          if(key(enemy.band)===key(p))enemy.stunned=true;
          if(enemy.realm.patrol&&key(enemy.realm.patrol)===key(p))enemy.realm.patrol=null;
        }
        target.owner="you";target.fort=false;delete target.town;
        s.prestige+=enemy?2:1;unit.steps=0;b.event="Company took post "+key(p);
      });
  }
  workOrders(s,board,net,offer);
  warOrders(s,board,net,offer);
  nationOrders(s,net,offer,site);
  oceanOrders(s,board,net,site,offer);
  townOrders(s,net,offer);
}

export function growCities(s,net){
  const l=s.borders.league;
  for(const city of net.cities){
    workTown(s,city);
    city.pop??=1;
    city.food=(city.food??0)+(city.focus==="Farm"?3:city.focus==="Forge"?1:2);
    if(city.pop<5&&city.food>=4){city.pop++;city.food-=4;}
    if(city.pop===5)city.food=0;
    const yieldIron=city.focus==="Forge"?2:city.focus==="Farm"?0:Number(city.pop>=2);
    l.iron=(l.iron??0)+yieldIron;
  }
  for(const unit of l.companies??[])unit.steps=net.connected.has(key(unit))?2:1;
}

export function leagueVictory(s,board){
  const b=s.borders,l=b.league,i=l.indigo,net=supply(s,board);
  const held=owner=>b.posts.filter(p=>p.owner===owner&&!board.tile(p.x,p.y).water).length>=4;
  l.hold=net.posts>=4?l.hold+1:0;
  l.enemyHold=held("rival")?l.enemyHold+1:0;
  i.hold=held("indigo")?i.hold+1:0;
  const victory=nationVictory(s,net);
  const sea=oceanVictory(s,net);
  if(l.hold>=3)s.outcome="Dominion won";
  else if(victory)s.outcome=victory;
  else if(net.cities.length&&s.known.includes("Embassies")&&b.deliveries>=2&&i.deliveries>=2)s.outcome="Alliance won";
  else if(net.cities.length&&s.known.includes("Civics")&&s.prestige>=48)s.outcome="Charter won";
  else if(sea)s.outcome=sea;
  else if(l.enemyHold>=3||s.rival>=48)s.outcome="Copper won";
  else if(i.hold>=3||i.score>=48)s.outcome="Indigo won";
}
