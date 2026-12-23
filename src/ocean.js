// The overseas chart is separate from the host's editable settlement grid.
// Only explored indices, the ship's track and permanent decisions are saved.
const width=21,height=13;
const index=(x,y)=>y*width+x;
const x=id=>id%width,y=id=>Math.floor(id/width);
const distance=(a,b)=>Math.abs(x(a)-x(b))+Math.abs(y(a)-y(b));
const home=index(3,5),start=index(3,6);
const ports=[
  {id:index(7,5),name:"Kestrel",gift:"chart"},
  {id:index(13,9),name:"Narrows",gift:"iron"},
  {id:index(18,3),name:"Solace",gift:"culture"}
];
const headings=[["N",0,-1],["E",1,0],["S",0,1],["W",-1,0]];
function noise(seed,a,b){
  let n=Math.imul(seed^Math.imul(a+19,374761393)^Math.imul(b+31,668265263),1274126177);
  n=Math.imul(n^(n>>>13),1597334677);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function terrain(seed,id){
  const a=x(id),b=y(id);
  if(!a||a===width-1||!b||b===height-1||b===6||
    (a===13&&b>=7&&b<=8)||(a===18&&b>=4&&b<=5))return "Sea";
  const fixed=id===home||ports.some(p=>p.id===id)||id===index(9,5)||id===index(15,7);
  const land=fixed||[[2,3],[8,3],[13,9],[18,3],[5,10]].some(([cx,cy])=>{
    const radius=2.1+noise(seed,cx,cy)*1.3;
    return Math.hypot(a-cx,b-cy)<radius+noise(seed,a,b)-.5;
  });
  if(!land)return "Sea";
  if(b<=2)return "Tundra";
  if(b>=9)return "Dunes";
  return noise(seed+9,a,b)<.45?"Forest":"Meadow";
}
function reveal(v,radius=2){
  const seen=new Set(v.seen);
  for(let a=Math.max(0,x(v.ship)-radius);a<=Math.min(width-1,x(v.ship)+radius);a++){
    for(let b=Math.max(0,y(v.ship)-radius);b<=Math.min(height-1,y(v.ship)+radius);b++){
      if(distance(v.ship,index(a,b))<=radius)seen.add(index(a,b));
    }
  }
  v.seen=[...seen];
}
function nearby(v){
  const port=ports.find(p=>distance(p.id,v.ship)===1);
  const coast=headings.map(([,dx,dy])=>[x(v.ship)+dx,y(v.ship)+dy])
    .filter(([a,b])=>a>=0&&b>=0&&a<width&&b<height)
    .map(([a,b])=>index(a,b)).find(id=>terrain(v.seed,id)!=="Sea"&&
      [home,...ports.map(p=>p.id),...v.cities,...(v.fleet?.forts??[]).map(p=>p.id)].every(q=>distance(id,q)>=2));
  return {port,coast};
}
function linked(v,net){
  return net.cities.some(p=>p.x===v.origin.x&&p.y===v.origin.y);
}
const gift=biome=>({Forest:"chart",Meadow:"food",Dunes:"culture",Tundra:"iron"})[biome];
// Commissioning opens naval conflict. Earlier voyages keep peaceful trade.
const claims=[
  {id:index(9,5),name:"Copper",goal:"science"},
  {id:index(15,7),name:"Indigo",goal:"culture"}
];
const closed=(v,id)=>v.fleet?.raid?.port===id;
const inRange=(v,id)=>v.seen.includes(id)&&distance(v.ship,id)<=2;
function targetAt(v){
  const f=v.fleet;
  return f.raid&&inRange(v,f.raid.id)?f.raid:
    f.forts.find(p=>p.hp&&inRange(v,p.id));
}
function fleetView(v){
  const f=v?.fleet;
  if(!f)return {title:"Peaceful waters",alert:"Commission at home after launch",
    status:"Opens piracy and rival colonies",contact:"Cutter costs 2 charts and 1 iron"};
  const target=targetAt(v),port=ports.find(p=>distance(p.id,v.ship)===1);
  const raid=ports.find(p=>p.id===f.raid?.port);
  const forts=f.forts.filter(p=>v.seen.includes(p.id)).map(p=>p.name+(p.turns?" cut "+p.turns:" "+p.hp+" HP"));
  const ally=f.allies.find(a=>a.id===port?.id);
  return {title:(f.frigate?"Frigate":"Cutter")+(f.transport?f.pike?" + Pike":" + Transport":""),
    alert:raid?raid.name+" raided · "+f.raid.hp+" HP":"Raid check in "+(3-f.age%3)+" · "+f.allies.length+(f.allies.length===1?" ally":" allies"),
    status:forts.join(" · ")||"Scout for rival colonies",
    contact:target?target.name+" in range · "+target.hp+" HP":
      ally?port.name+(ally.age===3?" Republic":" ally "+ally.age+"/3"):port?port.name+" · "+port.gift:"Fire within two tiles"};
}
function fleetOrders(s,v,net,hold,offer,port){
  const l=s.borders.league,f=v?.fleet;
  const base=hold||(v.ship!==start?"Return to starting anchorage":!linked(v,net)?"Restore home port":null);
  const dock=base||(!f?"Commission first":null);
  const busy=hold||(!f?"Commission first":null);
  function build(id,label,block,cost,done){
    offer(id,label+" · "+cost+" + 1",block||(s.charts<cost||!l.iron?"Need "+cost+" charts and 1 iron":null),()=>{
      s.charts-=cost;l.iron--;v.moves--;done();
    });
  }
  build("commission","Cutter",base||(f?"Fleet active":null),2,()=>{
    v.fleet={age:0,forts:[],allies:[],raid:null};
  });
  build("frigate","Frigate",dock||(f.frigate?"Already upgraded":null),3,()=>{f.frigate=true;});
  build("transport","Transport",dock||(f.transport?"Already built":null),2,()=>{f.transport=true;});
  offer("embark","Load Pike",dock||(!f.transport?"Build transport":f.pike?"Already loaded":!l.pikes?"Train a Pike":null),()=>{
    l.pikes--;f.pike=true;v.moves--;
  });
  const beach=f?.forts.find(p=>distance(v.ship,p.id)===1);
  offer("landPike","Land Pike",busy||(!f.pike?"Load a Pike":!beach?"Approach rival colony":beach.hp?"Destroy defenses":null),()=>{
    f.pike=false;v.moves--;f.forts.splice(f.forts.indexOf(beach),1);
    v.cities.push(beach.id);s.prestige+=2;
  });
  offer("blockade","Blockade",busy||(!beach?"Approach rival colony":beach.turns?"Already cut off":null),()=>{
    beach.turns=2;v.moves--;
  });
  offer("alliance","Ally · 2",busy||(!port||!v.routes.includes(port.id)?"Visit a trade partner":
    closed(v,port.id)?"Clear pirates first":f.allies.some(a=>a.id===port.id)?"Already allied":s.charts<2?"Need 2 charts":null),()=>{
    f.allies.push({id:port.id,age:0});s.charts-=2;v.moves--;
  });
  const target=f&&targetAt(v);
  offer("broadside","Fire"+(target?" · "+target.name:""),busy||(!target?"No target within two tiles":null),()=>{
    target.hp=Math.max(0,target.hp-(f.frigate?2:1));v.moves--;
    if(!target.hp&&target===f.raid){f.raid=null;s.prestige++;}
  });
}
function fleetTurn(v,active){
  const f=v.fleet;
  if(!f)return;
  f.age++;
  for(const [i,p] of claims.entries()){
    if(f.age===2+i*2&&!v.cities.some(id=>distance(p.id,id)<2))f.forts.push({...p,hp:2,turns:0});
  }
  for(const a of f.allies){
    if(active&&!closed(v,a.id))a.age=Math.min(3,a.age+1);
  }
  if(!f.raid&&f.age%3===0){
    const i=v.routes.findIndex(id=>!f.allies.some(a=>a.id===id));
    if(i>=0)f.raid={name:"Pirates",port:v.routes[i],id:v.routes[i],hp:2};
  }
}
export function oceanView(s,net){
  const v=s.borders.league.voyage;
  if(!v)return {fleet:fleetView(v),title:"Uncharted waters",location:"Learn Sailing and stand in a city",
    progress:"Launch for 2 charts",race:"Launch starts the rival race"};
  const {port,coast}=nearby(v);
  const location=port?port.name+" · "+port.gift+(closed(v,port.id)?" · Raided":v.routes.includes(port.id)?" · Trading":""):
    coast!==undefined?terrain(v.seed,coast)+" coast · "+gift(terrain(v.seed,coast)):"Open water";
  const cells=v.seen.map(id=>{
    const dock=ports.find(p=>p.id===id);
    const fort=v.fleet?.forts.find(p=>p.id===id),ally=v.fleet?.allies.find(a=>a.id===id);
    return {fort:fort?.name,raid:closed(v,id),ally:ally&&(ally.age===3?"Republic":"Ally"),id,x:x(id),y:y(id),biome:terrain(v.seed,id),name:id===home?"Home":dock?.name,
      city:v.cities.includes(id),trading:v.routes.includes(id)};
  });
  const next=ports.find(p=>!v.routes.includes(p.id));
  const bearing=next?[x(next.id)-x(v.ship),y(next.id)-y(v.ship)].map((d,j)=>
    d?(j?(d>0?"S":"N"):(d>0?"E":"W"))+Math.abs(d):"").filter(Boolean).join(" "):"";
  return {fleet:fleetView(v),width,height,cells,ship:v.ship,track:v.track.slice(),coast,lanes:v.lanes.map(path=>path.slice()),
    course:next?next.name+" "+bearing:"All ports linked",
    title:"Ship "+x(v.ship)+","+y(v.ship)+" · "+v.moves+" moves · "+(linked(v,net)?"Linked":"Port offline"),
    location,progress:"Routes "+v.routes.length+"/3 · Cities "+v.cities.length+"/2 · Iron "+(s.borders.league.iron??0),
    race:"Copper science "+v.science+"/14 · Indigo culture "+v.culture+"/18"};
}
export function oceanOrders(s,board,net,site,offer){
  const b=s.borders,l=b.league,v=l.voyage,locked=s.outcome?"Campaign over":null;
  offer("launch","Launch · 2",locked||(v?"Already afloat":!s.known.includes("Sailing")?"Research Sailing":
    !net.cities.includes(site)?"Stand in an active city":s.charts<2?"Need 2 charts":null),()=>{
      s.charts-=2;
      l.voyage={seed:board.oceanSeed??31,origin:{x:site.x,y:site.y},ship:start,moves:4,
        seen:[],track:[start],lanes:[],routes:[],cities:[],science:0,culture:0};
      reveal(l.voyage,3);b.event="Expedition afloat";
    });
  const hold=locked||(!v?"Launch first":!v.moves?"Wait for next turn":null);
  const {port,coast}=v?nearby(v):{};
  offer("route","Trade · 2",hold||(!port?"Sail beside a free port":v.routes.includes(port.id)?"Already trading":
    !linked(v,net)?"Restore home port":s.charts<2?"Need 2 charts":null),()=>{
      v.lanes.push([...v.track,port.id]);v.routes.push(port.id);v.moves--;s.charts-=2;b.event=port.name+" sends "+port.gift;
    });
  for(const [dir,dx,dy] of headings){
    const a=x(v?.ship??start)+dx,c=y(v?.ship??start)+dy,id=index(a,c);
    const edge=a<0||a>=width||c<0||c>=height;
    const land=v&&!edge&&terrain(v.seed,id)!=="Sea";
    offer("sail"+dir,dir+(land?" · Land":" · Sail"),hold||(edge?"Chart edge":land?"Stay at sea":null),()=>{
      v.ship=id;v.moves--;
      const loop=v.track.indexOf(id);
      if(loop<0)v.track.push(id);else v.track.length=loop+1;
      reveal(v);
    });
  }
  offer("colony","Settle · 4 + 1",hold||(coast===undefined?"Find an empty coast":
    !linked(v,net)?"Restore home port":s.charts<4||!l.iron?"Need 4 charts and 1 iron":null),()=>{
      v.cities.push(coast);s.charts-=4;l.iron--;v.moves--;s.prestige+=2;
      b.event=terrain(v.seed,coast)+" city founded";
    });
  offer("lookout","Lookout",hold,()=>{reveal(v,4);v.moves--;b.event="Coast surveyed";});
  fleetOrders(s,v,net,hold,offer,port);
}
export function sailTurn(s,board,net,news){
  const b=s.borders,l=b.league,v=l.voyage;
  if(!v)return;
  v.moves=4;
  const origin=net.cities.find(p=>p.x===v.origin.x&&p.y===v.origin.y);
  fleetTurn(v,!!origin);
  if(origin){
    const imports=[...ports.filter(p=>v.routes.includes(p.id)&&!closed(v,p.id)).flatMap(p=>
      v.fleet?.allies.some(a=>a.id===p.id&&a.age===3)?[p.gift,p.gift]:[p.gift]),...v.cities.map(id=>gift(terrain(v.seed,id)))];
    for(const item of imports){
      if(item==="iron")l.iron=(l.iron??0)+1;
      if(item==="chart")s.charts++;
      if(item==="food")origin.food=(origin.food??0)+1;
      if(item==="culture"){if(l.nation)l.nation.culture++;else s.prestige++;}
    }
  }else news.push("Overseas shipments paused");
  // Rivals commit real stockpiles. Besieged and flooded towns cannot contribute.
  for(const [owner,r,stock,goal] of [["rival",b.realm,"timber","science"],["indigo",l.indigo.realm,"grain","culture"]]){
    const fort=v.fleet?.forts.find(p=>p.goal===goal);
    if(fort?.turns){fort.turns--;continue;}
    const towns=b.posts.filter(p=>p.owner===owner&&p.town&&!p.siege&&!board.tile(p.x,p.y).water);
    if(towns.length&&r[stock]>1){
      r[stock]--;v[goal]+=Math.min(2,towns.length)+Number(!!fort?.hp);
    }
  }
}
export function oceanVictory(s,net){
  const v=s.borders.league.voyage;
  if(!v)return null;
  if(!v.fleet?.raid&&linked(v,net)&&s.known.includes("Guilds")&&v.routes.length===3&&v.cities.length>=2)return "Maritime won";
  if(v.science>=14)return "Copper science won";
  if(v.culture>=18)return "Indigo culture won";
  return null;
}
