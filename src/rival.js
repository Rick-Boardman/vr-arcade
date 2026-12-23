import {resource} from "./works.js";
// Public diplomatic reports aggregate resources. Only borderView exposes map positions.
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const active=(b,board)=>b.posts.filter(p=>!p.siege&&p.owner===(b.id??"rival")&&!board.tile(p.x,p.y).water);

export function foundRival(s,board,fresh) {
  const b=s.borders;
  if(!b||s.outcome||b.realm)return;
  b.realm={grain:3,timber:1,trust:0,grievance:0,patrol:null,
    legacy:!fresh,report:"Gathering supplies"};
  if(!fresh)return;
  // Prefer a productive crossroads with several short routes for expansion.
  const value=p=>b.posts.reduce((n,q)=>n+Math.max(0,5-distance(p,q)),0)
    +Number(!board.tile(p.x,p.y).rough);
  const home=b.posts.slice().sort((a,c)=>value(c)-value(a))[0];
  if(home){
    home.owner="rival";home.town=true;
    b.band={x:home.x,y:home.y};
    b.realm.report="Founded a market town";
  }
}

export function terms(s) {
  const b=s.borders,r=b.realm;
  if(!r)return {price:2};
  if(r.legacy)return {price:2,reason:"Standing agreement"};
  const threat=b.posts.filter(p=>p.owner==="you").length>=2||s.prestige>=s.rival+6;
  const reason=r.grievance?"Raid grievance":threat?"Fear of expansion":r.grain<=2?"Food shortage":r.trust?"Trusted trader":"Open to trade";
  const price=Math.max(1,2+(threat?2:0)-Number(r.grain<=2)-Number(r.trust>0));
  return {price,reason,refusal:r.grievance?"Raid grievance · wait "+r.grievance:null};
}

export function rivalReport(s,visible) {
  const b=s.borders,r=b.realm;
  if(!r)return null;
  const deal=terms(s);
  return {patrol:r.patrol&&visible(r.patrol)?r.patrol:null,
    economy:"Towns "+b.posts.filter(p=>p.owner===(b.id??"rival")&&p.town).length+" · Food "+r.grain+" · Wood "+r.timber,
    forces:(r.patrol?"2 patrols":"1 patrol")+" · "+(b.id==="indigo"?"Settlers":b.league?"Raiders":r.trust?"Trusted":"Unproven"),
    action:r.report,works:b.posts.filter(p=>p.improved&&p.owner===(b.id??"rival")).length,
    stance:b.peace?"Treaty · "+b.peace+" turns":deal.refusal??deal.reason+" · "+deal.price+(deal.price===1?" chart":" charts"),
    alliance:r.legacy||s.known.includes("Guilds")?"Deliver two caravans":"Alliance needs Guilds + 2 deliveries"};
}

export function developRival(s,board) {
  const b=s.borders,r=b.realm;
  if(!r)return;
  if(r.grievance)r.grievance--;
  const posts=active(b,board);
  for(const p of posts){
    const rough=!!board.tile(p.x,p.y).rough;
    r.grain+=Number(!rough)+Number(!!p.town);
    r.timber+=Number(rough)+Number(!!p.town);
    if(p.improved){
      if(resource(p)==="Wheat")r.grain++;
      else r.timber++;
    }
  }
  const upkeep=r.patrol?2:1;
  if(r.grain<upkeep&&r.patrol){
    r.patrol=null;
    r.report="Patrol disbanded · no food";
    r.grain=0;
    return;
  }
  r.grain=Math.max(0,r.grain-upkeep);
  const outpost=posts.find(p=>!p.town);
  const threatened=posts.find(p=>!p.fort&&s.units.some(u=>distance(u,p)<=1));
  const muster=posts.find(p=>p.town);
  const project=(b.league||b.id==="indigo")&&posts.find(p=>p.town&&!p.improved);
  if(!b.peace&&threatened&&r.timber>=2){
    threatened.fort=true;r.timber-=2;
    r.report="Built a stockade";
  }else if(project&&(b.peace||r.patrol)&&r.timber>=2&&r.grain>=2){
    project.improved=true;r.timber-=2;r.grain--;
    r.report="Developed "+resource(project);
  }else if(outpost&&r.timber>=2&&r.grain>=1){
    outpost.town=true;r.timber-=2;r.grain--;
    r.report="Expanded a post into a town";
  }else if(muster&&!b.peace&&!r.patrol&&r.grain>=4&&r.timber>=3){
    r.grain-=3;r.timber-=3;
    r.patrol={x:muster.x,y:muster.y};
    r.report="Recruited a second patrol";
  }else{
    r.report=posts.length?(b.peace?"Stockpiling during peace":"Gathering supplies"):"Seeking land";
  }
}
