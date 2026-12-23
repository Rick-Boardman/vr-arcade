export {campaignScore} from "./campaign-score.js";
export {campaignArt} from "./frontier-map.js";
export {frontierMap,drawLandmark,wagonPosition,commandGroups,fieldFormation,marchPose} from "./frontier-map.js";
export {drawSeaChart} from "./sea-chart.js";
import {paved} from "./works.js";
import {borderOrders,borderView,advanceBorders,controlVictory} from "./borders.js";
export {settleBorders} from "./borders.js";

// Sparse expedition rules. Hosts own coordinates, terrain, time and rewards.
export const discoveries = [
  {id:"Trails", cost:2, needs:[], effect:"rough costs 1"},
  {id:"Masonry", cost:2, needs:[], effect:"raise halls"},
  {id:"Sailing", cost:3, needs:["Trails"], effect:"cross water"},
  {id:"Guilds", cost:4, needs:["Trails","Masonry"], effect:"trade surveys"}
];

export function startFrontier(x,y) {
  return {units:["Amber","Jade"].map(name=>({name,x,y,steps:2,xp:0,rank:null})),
    active:0, linked:false, charts:2, known:[], sites:[], mapped:[x+","+y],
    prestige:0, rival:0, outcome:null, traded:false};
}

function choices(s, board) {
  const {width,height,tile,visible=()=>true}=board;
  const u=s.units[s.active], other=s.units[1-s.active];
  const together=u.x===other.x && u.y===other.y;
  const party=s.linked?[u,other]:[u];
  const site=s.sites.find(p=>p.x===u.x&&p.y===u.y);
  const here=tile(u.x,u.y);
  const has=t=>s.known.includes(t);
  const orders=[];
  function offer(id,label,blocked,apply) {
    orders.push({id,label,blocked:blocked||null,apply});
  }
  offer("switch","Select "+other.name,null,()=>{s.active=1-s.active;});
  offer("link",s.linked?"Split crew":"Travel together",!together&&"Meet on one tile",()=>{s.linked=!s.linked;});
  for(const [id,dx,dy] of [["N",0,-1],["E",1,0],["S",0,1],["W",-1,0]]) {
    const x=u.x+dx,y=u.y+dy;
    if(x<0||y<0||x>=width||y>=height) {
      offer(id,id+" · edge","Map edge");
      continue;
    }
    const land=tile(x,y);
    const cost=land.rough&&!has("Trails")&&!paved(s,{x,y},land)?2:1;
    const key=x+","+y, fresh=!s.mapped.includes(key);
    offer(id,id+" · "+(visible(x,y)?land.name+" "+cost:"unknown")+(fresh?" +":""),
      land.water&&!has("Sailing")?"Research Sailing":party.some(p=>p.steps<cost)?"Need "+cost+" moves per unit":null,()=>{
        for(const p of party) {
          p.x=x;p.y=y;p.steps-=cost;
          if(fresh)p.xp++;
        }
        if(fresh){s.mapped.push(key);s.charts++;s.prestige++;}
      });
  }
  for(const d of discoveries) {
    const missing=d.needs.filter(t=>!has(t));
    offer(d.id,d.id+(has(d.id)?" ✓":" · "+d.cost),has(d.id)?"Already learned":
      missing.length?"Needs "+missing.join(" + "):s.charts<d.cost?"Need "+d.cost+" charts":null,()=>{
        s.charts-=d.cost;s.known.push(d.id);
      });
  }
  for(const rank of ["Ranger","Mason"]) {
    offer(rank,rank==="Ranger"?"Ranger +1 move":"Mason −1 cost",u.rank?"Already promoted":u.xp<3?"Survey 3 new tiles":null,()=>{
      u.rank=rank;if(rank==="Ranger")u.steps++;
    });
  }
  const price=(site?3:2)-Number(party.some(p=>p.rank==="Mason"));
  const occupied=s.borders?.league&&s.borders.posts.some(p=>p.x===u.x&&p.y===u.y&&p.owner&&p.owner!=="you");
  const blocked=occupied?"Capture this post":here.water?"Build on land":party.some(p=>!p.steps)?"Need one move":
    s.charts<price?"Need "+price+" charts":null;
  for(const type of ["Lodge","Archive"]) {
    offer(type,type+" · "+price,site?"Site occupied":blocked,()=>{
      s.sites.push({x:u.x,y:u.y,type,level:1});
      party.forEach(p=>p.steps--);s.charts-=price;s.prestige+=2;
    });
  }
  offer("upgrade","Raise hall · "+price,!site?"Build a site first":site.level===2?"Already a hall":
    !has("Masonry")?"Research Masonry":!s.linked?"Join both crews":blocked,()=>{
      site.level=2;s.charts-=price;s.prestige+=4;party.forEach(p=>p.steps--);
    });
  offer("trade","Trade 2 for 4",!has("Guilds")?"Research Guilds":s.traded?"Once per turn":s.charts<2?"Need 2 charts":null,()=>{
    s.charts-=2;s.prestige+=4;s.rival++;s.traded=true;
    const realm=s.borders?.realm;
    if(realm&&!s.outcome){
      realm.trust++;realm.timber++;
      if(realm.grievance)realm.grievance--;
    }
  });
  if(s.borders)borderOrders(s,board,offer,site);
  return {u,here,site,together,orders,district:borderView(s,board)};
}

export function frontierOrders(s,board) {
  const view=choices(s,board);
  view.orders=view.orders.map(({id,label,blocked})=>({id,label,blocked}));
  return view;
}

// Recompute legality at commit so a stale menu cannot spend twice.
export function orderFrontier(s,board,id) {
  const order=choices(s,board).orders.find(o=>o.id===id);
  if(!order)throw new RangeError("Unknown frontier order");
  if(order.blocked)return order.blocked;
  order.apply();
  decide(s);
  return order.label;
}

function decide(s) {
  if(s.borders?.league)return;
  controlVictory(s);
  if(!s.outcome && (s.prestige>=24||s.rival>=24))
    s.outcome=s.prestige>=24?"Charter won":"Rival won";
}

export function advanceFrontier(s,board) {
  let supplies=0;
  for(const site of s.sites) {
    if(board.tile(site.x,site.y).water)continue;
    if(s.borders?.league&&s.borders.posts.some(p=>p.x===site.x&&p.y===site.y&&p.owner&&p.owner!=="you"))continue;
    if(site.city)s.charts++;
    if(site.type==="Archive")s.charts+=site.level;
    else supplies+=site.level;
  }
  for(const u of s.units)u.steps=u.rank==="Ranger"?3:2;
  if(!s.outcome)advanceBorders(s,board);
  s.traded=false;
  decide(s);
  return supplies;
}
