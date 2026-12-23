// Derive boundaries from current settlements. Only construction goes in the save.
const key=p=>p.x+","+p.y;
const distance=(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y);
const names={you:"Yours",rival:"Copper",indigo:"Indigo",tie:"Contested",free:"Open"};
const jobs={Iron:"Mine",Wheat:"Mill",Timber:"Camp"};

export function resource(p){
  return ["Iron","Wheat","Timber"][(p.x+2*p.y)%3];
}

export function paved(s,p,tile){
  return tile.name==="road"||tile.name==="bridge"||!!s.borders?.league?.works?.[key(p)]?.road;
}

function claims(s,board,net){
  const posts=s.borders.posts.filter(p=>p.owner&&!board.tile(p.x,p.y).water);
  const influence=Number((s.borders.league.nation?.culture??0)>=12);
  const sources=[
    ...net.cities.map(p=>({p,owner:"you",reach:1+Math.floor((p.pop??1)/2)+influence})),
    ...posts.map(p=>({p,owner:p.owner,reach:p.town?2:1}))
  ];
  return p=>{
    let best=-1,owner="free";
    for(const source of sources){
      const d=distance(source.p,p);
      if(!d)return source.owner;
      const score=source.reach-d;
      if(score<0)continue;
      if(score>best){best=score;owner=source.owner;}
      else if(score===best&&owner!==source.owner)owner="tie";
    }
    return owner;
  };
}

function parcel(s,board,net,claim,p){
  const tile=board.tile(p.x,p.y);
  if(tile.water)return null;
  const owner=claim(p),work=s.borders.league.works?.[key(p)];
  const post=s.borders.posts.find(q=>key(q)===key(p));
  const improved=!!(work?.improved||post?.improved);
  const linked=net.connected.has(key(p));
  return {...p,owner,resource:resource(p),road:paved(s,p,tile),improved,linked,
    producing:improved&&owner==="you"&&linked};
}

export function landView(s,board,net,visible){
  const claim=claims(s,board,net),cells=[];
  for(const id of s.mapped){
    const [x,y]=id.split(",").map(Number);
    if(!visible({x,y}))continue;
    const cell=parcel(s,board,net,claim,{x,y});
    if(cell)cells.push(cell);
  }
  const u=s.units[s.active],here=cells.find(p=>key(p)===key(u));
  const count=type=>cells.filter(p=>p.producing&&p.resource===type).length;
  return {cells,description:here?names[here.owner]+" · "+here.resource+(here.road?" · Road":"")+
    (here.improved?(here.producing?" · Active":" · Inactive"):""):"No dry survey",
    income:"Iron +"+count("Iron")+" · Food +"+count("Wheat")+" · Charts +"+count("Timber")};
}

export function workOrders(s,board,net,offer){
  const u=s.units[s.active],p=parcel(s,board,net,claims(s,board,net),{x:u.x,y:u.y});
  const group=s.linked?s.units:[u];
  const blocked=s.outcome?"Campaign over":!p?"Need dry land":!s.mapped.includes(key(u))?"Survey first":
    group.some(q=>!q.steps)?"Need a move":!s.charts?"Need a chart":null;
  function build(field){
    const post=s.borders.posts.find(q=>key(q)===key(u));
    if(field==="improved"&&post)post.improved=true;
    else {
      const works=s.borders.league.works??={};
      (works[key(u)]??={})[field]=true;
    }
    group.forEach(q=>q.steps--);s.charts--;
  }
  offer("pave","Road · 1",blocked||(p.road?"Already paved":p.owner!=="free"&&p.owner!=="you"?"Secure this tile":null),()=>build("road"));
  offer("improve",(p?jobs[p.resource]:"Improve")+" · 1",blocked||(p.improved?"Already worked":
    p.owner!=="you"?"Expand your border":!p.linked?"Connect to city":null),()=>build("improved"));
}

export function harvestWorks(s,board,net){
  const l=s.borders.league,claim=claims(s,board,net);
  const improved=new Set(Object.keys(l.works??{}).filter(id=>l.works[id].improved));
  for(const post of s.borders.posts)if(post.improved)improved.add(key(post));
  for(const id of improved){
    const [x,y]=id.split(",").map(Number),p={x,y};
    if(!net.connected.has(id)||claim(p)!=="you")continue;
    const kind=resource(p);
    if(kind==="Iron")l.iron=(l.iron??0)+1;
    else if(kind==="Timber")s.charts++;
    else {
      const nearest=net.cities.reduce((a,b)=>distance(p,a)<=distance(p,b)?a:b);
      nearest.food=(nearest.food??0)+1;
    }
  }
}
