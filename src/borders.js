import {cityWork,finishDistrict} from "./towns.js";
import {sailTurn} from "./ocean.js";
import {govern} from "./nation.js";
import {coalition,liftSiege,wounded,hit,truce} from "./parley.js";
import {harvestWorks} from "./works.js";
import {startLeague,indigoState,leagueOrders,leagueView,leagueVictory,supply,growCities} from "./league.js";
import {foundRival,developRival,rivalReport,terms} from "./rival.js";

// A bounded, seed-stable district on the host's existing terrain.
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const at=(list,p)=>list.find(q=>same(p,q));
const land=(board,p)=>!board.tile(p.x,p.y).water;

function routes(board,origin,center) {
  const queue=[{...origin,distance:0}], seen=new Set([origin.y*board.width+origin.x]);
  for(const p of queue){
    for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const x=p.x+dx,y=p.y+dy,key=y*board.width+x;
      if(x<0||y<0||x>=board.width||y>=board.height||seen.has(key)||
        Math.max(Math.abs(x-center.x),Math.abs(y-center.y))>5)continue;
      seen.add(key);
      if(land(board,{x,y}))queue.push({x,y,distance:p.distance+1,first:p.first??{x,y}});
    }
  }
  return queue;
}

export function settleBorders(s,board,seed=0) {
  if(s.outcome)return;
  if(s.borders){
    if(board.rivalEconomy)foundRival(s,board,false);
    return;
  }
  const [x,y]=s.mapped[0].split(",").map(Number),center={x,y};
  let n=seed>>>0;
  const cells=routes(board,center,center).slice(1);
  for(const p of cells){
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    p.priority=Math.abs(3-p.distance)+n/2147483648;
  }
  cells.sort((a,b)=>a.priority-b.priority);
  const posts=[];
  for(const p of cells){
    if(posts.some(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<2))continue;
    posts.push({x:p.x,y:p.y,owner:null});
    if(posts.length===7)break;
  }
  const start=cells.sort((a,b)=>b.distance-a.distance).find(p=>!at(posts,p))??cells[0]??center;
  s.borders={center,posts,band:{x:start.x,y:start.y},peace:0,guards:0,deliveries:0,
    event:"Reach a post to claim it",turn:0};
  if(board.rivalEconomy)foundRival(s,board,board.rivalEconomy!=="legacy");
  if(board.banners&&s.borders.realm&&!s.borders.realm.legacy)startLeague(s.borders);
}

function strength(s,p) {
  return s.units.filter(u=>same(u,p)).length+Number(!!p.fort);
}

export function borderView(s,board) {
  const b=s.borders;
  if(!b)return null;
  const visible=p=>!board.visible||board.visible(p.x,p.y);
  const posts=b.posts.filter(visible);
  const own=b.posts.filter(p=>p.owner==="you").length;
  const enemy=b.posts.filter(p=>p.owner==="rival").length;
  const u=s.units[s.active],post=at(posts,u);
  const directions=posts.filter(p=>p.owner!=="you"&&land(board,p))
    .sort((a,c)=>Math.abs(a.x-u.x)+Math.abs(a.y-u.y)-Math.abs(c.x-u.x)-Math.abs(c.y-u.y));
  const nearest=directions[0];
  const target=nearest?[nearest.x-u.x,nearest.y-u.y].map((v,i)=>v?((i?(v>0?"S":"N"):(v>0?"E":"W"))+Math.abs(v)):"").filter(Boolean).join(" "):"";
  return {posts,band:visible(b.band)?b.band:null,own,enemy,post,rival:rivalReport(s,visible),
    league:b.league?leagueView(s,board,visible):null,
    hint:post?(post.owner??"Free")+(post.town?" town":" post")+(post.fort?" · fortified":""):target?"Next post "+target:"Explore for posts"};
}

export function borderOrders(s,board,offer,site) {
  const b=s.borders,u=s.units[s.active],post=at(b.posts,u);
  const queue=site?.queue??[];
  const dry=land(board,u);
  const noPost=!post?"Move to a post":!dry?"Post flooded":null;
  const indigo=b.league?.indigo;
  const guard=post?.owner==="rival"||post?.owner==="indigo";
  const cost=guard?2:1;
  const power=s.linked?2:1;
  const crew=s.linked?s.units:[u];
  const indigoHere=indigo&&(same(u,indigo.band)||(indigo.realm.patrol&&same(u,indigo.realm.patrol)));
  const opponent=(post?.owner==="indigo"||(!guard&&indigoHere))?indigo:b;
  const r=opponent.realm;
  const reinforcement=r?.patrol&&same(u,r.patrol);
  const battle=same(u,opponent.band)||reinforcement;
  const sapper=guard&&post.fort&&b.league?.sappers>0;
  const needed=(guard||battle?2:1)+Number(!!(guard&&post.fort&&!sapper));
  const locked=s.outcome?"Race finished":null;
  offer("claim",guard?"Assault post":"Claim post",locked||noPost||
    (post.owner==="you"?"Already held":guard&&opponent.peace?"Treaty active":
    power+b.guards<needed?(needed===3?"Stockade needs 3 strength":"Join crews or train guard"):
    battle&&opponent.peace?"Treaty active":crew.some(p=>p.steps<1)?"Need a move":null),()=>{
      if(sapper)b.league.sappers--;
      b.guards-=Math.max(0,needed-power);
      if(guard){
        liftSiege(post);
        post.fort=false;delete post.town;
        if(r){r.grievance=2;r.trust=0;}
      }
      post.owner="you";s.prestige+=cost;
      crew.forEach(p=>p.steps--);
      if(same(u,opponent.band))opponent.stunned=true;
      if(reinforcement)r.patrol=null;
      b.event=guard?"Garrison defeated":"Post claimed";
    });
  offer("fort","Fortify · 1 guard",locked||noPost||
    (post.owner!=="you"?"Claim it first":post.fort?"Already fortified":!b.guards?"Train a guard":null),()=>{
      b.guards--;post.fort=true;
    });
  const cutOff=indigo&&site&&!supply(s,board).connected.has(u.x+","+u.y);
  for(const type of ["Guard","Caravan"]){
    offer(type,indigo&&type==="Caravan"?"Copper cargo · 1":type+" · 1 chart",locked||(!site?"Stand on a Lodge or Archive":!dry?"Site flooded":cutOff?"Connect site to city":
      queue.length>=2?"Queue full":!s.charts?"Need 1 chart":null),()=>{
        s.charts--; (site.queue??=[]).push({type,left:2});
      });
  }
  offer("cancel","Refund last",locked||(!queue.length?"Queue empty":null),()=>{
    s.charts+=queue.pop().cost??1;
  });
  const {price,refusal}=terms(s);
  offer("peace",(indigo?"Copper pact · ":"Treaty · ")+price,locked||(b.peace?"Treaty active":refusal|| (s.charts<price?"Need "+price+" charts":null)),()=>{
    b.peace=4;s.charts-=price;b.event="Four turns of safe trade";
    if(indigo)truce(b,b);
    if(b.realm)b.realm.timber+=price;
  });
  if(indigo)leagueOrders(s,board,offer,site);
}

function campaign(s,board,second=false,reserved=new Set(),network=null) {
  const b=s.borders;
  const owner=b.id??"rival",name=b.id?"Indigo":b.league?"Copper":"Rival";
  if(!second&&b.stunned){b.stunned=false;return name+" regrouping";}
  const allied=b.league?.allied||b.allied;
  const companies=b.league?.companies??s.companies??[];
  const origin=second?b.realm.patrol:b.band;
  const victim=!b.peace&&companies.find(u=>!wounded(u)&&Math.abs(u.x-origin.x)+Math.abs(u.y-origin.y)<=1);
  if(victim){
    hit(victim);
    return name+" fired at "+victim.x+","+victim.y;
  }
  const paths=routes(board,second?b.realm.patrol:b.band,b.center);
  let best,score=-Infinity;
  for(const p of b.posts){
    if(reserved.has(p)||p.owner===owner||!land(board,p)||(b.peace&&p.owner==="you"))continue;
    if(allied&&p.owner&&p.owner!=="you")continue;
    const path=at(paths,p);
    if(!path)continue;
    const connected=network?.connected.has(p.x+","+p.y);
    const company=at(b.league?.companies??s.companies??[],p);
    const defense=strength(s,p)+Number(!!(p.pike&&connected))*2+(company?(connected&&!wounded(company)?2:1):0);
    if(defense>=2)continue;
    const scarce=b.realm&&(b.realm.grain<=2?!board.tile(p.x,p.y).rough:board.tile(p.x,p.y).rough);
    // Copper presses occupied borders. Indigo prefers settling open ground.
    const priority=allied&&p.owner==="you"?8:b.id==="indigo"&&!p.owner?3:b.league&&p.owner?1:0;
    const value=(p.owner==="you"?4:p.owner?2:0)+priority-path.distance-defense*2+(scarce?1:0);
    if(value>score){best={path,p};score=value;}
  }
  if(!best)return name+" holds position";
  reserved.add(best.p);
  if(best.path.first){
    const step=best.path.first;
    if(second)b.realm.patrol=step;
    else b.band=step;
    if(same(step,best.p)&&best.p.owner==="you")return "Attack at "+step.x+","+step.y+" by "+name;
    return name+" marching";
  }
  const taken=best.p.owner==="you";
  liftSiege(best.p);
  if(best.p.owner!==owner)delete best.p.town;
  best.p.owner=owner;best.p.fort=false;delete best.p.pike;
  s.rival+=taken?2:1;
  return name+(taken?" took your post":" claimed a post");
}

export function controlVictory(s) {
  const b=s.borders;
  if(!b||s.outcome||b.league)return;
  if(b.deliveries>=2&&(!b.realm||b.realm.legacy||s.known.includes("Guilds")))s.outcome="Alliance won";
  else if(b.posts.filter(p=>p.owner==="you").length>=4)s.outcome="Dominion won";
  else if(b.posts.filter(p=>p.owner==="rival").length>=4)s.outcome="Rival dominion";
}

export function advanceBorders(s,board) {
  const b=s.borders;
  if(!b){s.rival+=2;return;}
  b.turn++;
  const news=[];
  const i=b.league?.indigo;
  const network=i?supply(s,board):null;
  for(const site of s.sites){
    const job=site.queue?.[0];
    if(!job||!land(board,site))continue;
    if(i&&!network.connected.has(site.x+","+site.y)){news.push("Queue needs city supply");continue;}
    job.left=Math.max(0,job.left-cityWork(site));
    if(job.left)continue;
    if(job.type==="Caravan"&&!b.peace){news.push("Caravan needs treaty");continue;}
    if(job.type==="Envoy"&&!i.peace){news.push("Cargo needs Indigo pact");continue;}
    site.queue.shift();
    if(finishDistrict(site,job)){news.push(site.city+" built "+job.type);continue;}
    if(job.type==="Guard"){b.guards++;news.push("Guard ready");}
    else if(job.type==="Pike"){b.league.pikes++;news.push("Pike ready");}
    else if(job.type==="Sapper"){b.league.sappers++;news.push("Sapper ready");}
    else if(job.type==="Envoy"){i.deliveries++;i.score++;i.realm.trust++;i.realm.grain+=2;news.push("Indigo delivery");}
    else{
      b.deliveries++;s.rival++;news.push("Caravan delivered");
      if(b.realm){b.realm.trust++;b.realm.grain+=2;}
    }
  }
  controlVictory(s);
  if(!s.outcome){
    if(i){
      coalition(b);
      if(b.league.allied)news.push("Copper and Indigo allied");
    }
    s.rival+=b.posts.filter(p=>!p.siege&&p.owner==="rival"&&land(board,p)).length;
    developRival(s,board);
    const reserved=new Set();
    news.push(campaign(s,board,false,reserved,network));
    if(b.realm?.patrol)news.push(campaign(s,board,true,reserved,network));
    if(i){
      const state=indigoState(s),targets=new Set();
      state.rival+=b.posts.filter(p=>!p.siege&&p.owner==="indigo"&&land(board,p)).length;
      developRival(state,board);
      const updated=supply(s,board);
      news.push(campaign(state,board,false,targets,updated));
      if(i.realm.patrol)news.push(campaign(state,board,true,targets,updated));
      i.score=state.rival;i.band=state.borders.band;i.stunned=!!state.borders.stunned;
      if(i.peace)i.peace--;
      for(const u of b.league.companies??[])delete u.blocked;
      const finalNetwork=supply(s,board);
      harvestWorks(s,board,finalNetwork);
      sailTurn(s,board,finalNetwork,news);
      for(const p of b.posts)if(p.siege&&--p.siege===0)liftSiege(p);
      growCities(s,finalNetwork);
      govern(s,finalNetwork,news);
      leagueVictory(s,board);
    }
  }
  if(b.peace)b.peace--;
  b.event=[...new Set(news)].join(" · ");
}
