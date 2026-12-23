// Only project surveyed land. A wagon represents supply traffic, never a delivery order.
export const commandGroups=[
  ["Explore","March","Research","Build","Land"],
  ["Cities","City","Towns","Tech","Nation"],
  ["Defense","Borders","Army","War","Deals"],
  ["World","Copper","Indigo","Sea","Fleet"]
];
const key=p=>p.x+","+p.y;
const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
export function frontierMap(s,district){
  const l=district?.league,roads=[],cities=[],paths=[];
  if(!l)return {roads,cities,paths};
  const cells=new Map(l.land.cells.map(p=>[key(p),p]));
  const posts=new Map(district.posts.map(p=>[key(p),p]));
  const homes=new Map();
  for(const site of s.sites){
    const id=key(site),p=cells.get(id);
    if(!site.city||!p?.linked)continue;
    const town={x:p.x,y:p.y,style:s.borders.league.nation?.name??"Hearth",size:site.pop??1};
    if(site.district)town.district=site.district;
    homes.set(id,town);cities.push(town);
  }
  for(const p of district.posts){
    if(!p.town||!p.owner||homes.has(key(p)))continue;
    cities.push({x:p.x,y:p.y,style:p.owner==="you"?"Hearth":p.owner,size:p.fort?3:2});
  }
  const stops=new Set(cities.map(key));
  for(const p of cells.values()){
    if(!p.road)continue;
    let joins=0;
    for(const [dx,dy] of dirs){
      const q=cells.get(key({x:p.x+dx,y:p.y+dy}));
      if(!q||(!q.road&&!stops.has(key(q))&&!q.improved))continue;
      joins++;
      if(!q.road||dx+dy>0)roads.push([p,q]);
    }
    if(!joins)roads.push([p,p]);
  }
  // Multi-source search, one predecessor per supplied tile even on large maps.
  const queue=[...homes.values()],prev=new Map(queue.map(p=>[key(p),null]));
  const origin=new Map(queue.map(p=>[key(p),key(p)])),pairs=new Set();
  function trace(p){
    const path=[];
    while(p){path.push({x:p.x,y:p.y});p=prev.get(key(p));}
    return path;
  }
  for(const p of queue){
    const id=key(p);
    if(paths.length<6&&!homes.has(id)&&(p.producing||posts.get(id)?.owner==="you")){
      paths.push(trace(p).reverse());
    }
    for(const [dx,dy] of dirs){
      const q=cells.get(key({x:p.x+dx,y:p.y+dy}));
      if(!q?.linked)continue;
      if(!prev.has(key(q))){prev.set(key(q),p);origin.set(key(q),origin.get(id));queue.push(q);}
      else if(homes.size>1&&paths.length<6&&origin.get(id)!==origin.get(key(q))){
        const left=origin.get(id),right=origin.get(key(q));
        const pair=[left,right].sort().join("/");
        if(left!==right&&!pairs.has(pair)){pairs.add(pair);paths.push([...trace(p).reverse(),...trace(q)]);}
      }
    }
  }
  return {roads,cities,paths};
}

export function wagonPosition(path,time){
  const end=path.length-1,t=time/900%(2*end),d=t>end?2*end-t:t;
  const i=Math.min(Math.floor(d),end-1),a=path[i],b=path[i+1],f=d-i;
  return {a,b,f,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,reverse:(b.x<a.x||b.y<a.y)!==(t>end)};
}

// Presentation state lives outside the save. Only animate adjacent steps.
export function fieldFormation(){
  let previous=new Map();
  return (b,d,now)=>{
    const next=new Map(),units=[];
    function place(id,p,style,rank,offset){
      if(!p)return;
      const old=previous.get(id);
      let step;
      if(old){
        const distance=Math.abs(old.x-p.x)+Math.abs(old.y-p.y);
        if(distance===1)step={x:old.x,y:old.y,start:now};
        else if(!distance)step=old.step;
      }
      const unit={x:p.x,y:p.y,style:"guard-"+style,rank:rank??"Pike",offset,step};
      next.set(id,unit);units.push(unit);
    }
    if(d){
      const l=d.league;
      [d.band,d.rival?.patrol,l?.band,l?.indigo.patrol].forEach((p,i)=>
        place(i,p,i<2?"rival":"indigo",i%2?"Archer":"Pike",i%2?.27:-.27));
      b?.league?.companies?.forEach((p,i)=>place(i+4,p,i===b.league.selected?"selected":"company",p.rank,-.25));
      const seen=new Set();
      for(const m of (b?.event??"").matchAll(/(?:Attack at |fired at |Company took post |strike at )(\d+),(\d+)/g)){
        const id=m[1]+","+m[2];
        if(!seen.has(id))units.push({x:+m[1],y:+m[2],style:"clash",offset:0});
        seen.add(id);
      }
    }
    previous=next;
    return units;
  };
}

export function marchPose(unit,time){
  const step=unit.step;
  const t=step&&time!==null?Math.min(1,Math.max(0,(time-step.start)/520)):1;
  const f=t*t*(3-2*t);
  const lift=t===1?0:Math.abs(Math.sin(t*Math.PI*3))*.105;
  const pulse=unit.style==="clash"&&time!==null?1+.12*Math.sin(time/185):1;
  return {f,lift,pulse};
}

// Draw at 128 design units, with the foot of the landmark near (64,110).
const colors={Hearth:"#267568",Delta:"#137cb0",Flint:"#89482f",Lyra:"#bd4163",rival:"#bb4229",indigo:"#6154af"};
export function campaignArt(paths){
  if(!paths?.citadels||!paths.meadow)throw new Error("[arcade] Supply game-owned citadel and meadow URLs");
  const citadels=new Image(),meadow=new Image();
  citadels.src=paths.citadels;
  meadow.src=paths.meadow;
  return Promise.all([citadels.decode(),meadow.decode()]).then(()=>({citadels,meadow}));
}
export function drawLandmark(ctx,style,size=1,art,district){
  const ink="#222337",gold="#ffd577",roof=colors[style],wall="#ffe6b2";
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  function shape(c,...points){
    ctx.fillStyle=c;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();ctx.stroke();
  }
  function disc(x,y,r,c){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.save();ctx.lineJoin="round";ctx.strokeStyle=ink;ctx.lineWidth=3;
  ctx.fillStyle="#14223166";ctx.beginPath();ctx.ellipse(64,105,59,14,0,0,Math.PI*2);ctx.fill();
  if(style==="clash"){
    shape("#ef4722",[10,24],[44,35],[59,4],[76,37],[119,15],[99,57],[125,76],[84,81],[71,119],[46,86],[5,101],[25,62]);
    shape(gold,[75,14],[36,67],[60,66],[49,104],[95,48],[70,49]);
    ctx.restore();return;
  }
  if(style.startsWith("guard-")){
    const cloth={rival:"#dc4527",indigo:"#8555f5",company:"#209e91",selected:"#ffc23c"}[style.slice(6)];
    // Two ranks behind the captain. Their helmets stay readable at board scale.
    for(const x of [21,102]){
      shape(cloth,[x-12,39],[x+12,39],[x+17,76],[x-17,76]);
      disc(x,32,16,ink);
      shape("#94afc7",[x-17,32],[x-13,18],[x,11],[x+13,18],[x+17,32]);
      rect(x-7,36,14,4,gold);
    }
    ctx.translate(10,19);ctx.scale(.83,.83);
    for(const x of [37,69]){
      rect(x,79,18,30,ink);rect(x+3,84,12,15,"#9a5847");
    }
    shape(cloth,[39,49],[81,49],[95,90],[28,90]);
    disc(60,38,24,"#e1bb90");
    shape("#64788c",[32,39],[35,19],[51,9],[70,9],[85,19],[88,39]);
    shape("#e5edf3",[37,31],[41,20],[58,12],[52,29]);
    rect(32,34,56,7,ink);rect(52,39,25,6,ink);rect(61,36,7,16,"#bac9d6");
    shape(cloth,[57,28],[55,6],[75,3],[92,12],[73,11],[67,28]);
    if(size==="Archer"){
      shape(gold,[90,16],[114,34],[122,62],[114,89],[90,106],[107,81],[111,60],[106,39]);
      rect(90,17,3,89,ink);rect(79,59,44,4,ink);
    }else{
      rect(100,18,8,94,ink);rect(102,19,3,90,"#c99057");
      shape("#dce8ee",[94,27],[104,3],[114,27],[104,35]);
    }
    shape(ink,[11,59],[34,50],[59,59],[55,88],[34,108],[14,88]);
    shape(cloth,[16,63],[34,55],[54,63],[50,85],[34,100],[19,85]);
    if(size==="Shield"){rect(30,59,8,36,wall);rect(20,70,29,8,wall);}
    else disc(34,75,8,gold);
    ctx.restore();return;
  }
  if(style==="wagon"){
    rect(10,77,107,9,ink);
    shape("#ae6037",[26,62],[110,62],[104,90],[31,90]);
    shape("#fff0bc",[25,70],[27,46],[41,31],[94,31],[109,46],[111,70]);
    for(const x of [40,67,94])shape("#d3542e",[x-6,69],[x-5,46],[x,32],[x+8,32],[x+6,46],[x+7,69]);
    for(const x of [43,91]){disc(x,91,15,ink);disc(x,91,9,gold);disc(x,91,3,ink);}
    ctx.restore();return;
  }
  function tower(x,y,w,h,main=false){
    const top=y-h,a=x-w/2,b=x+w/2;
    shape(wall,[a,top],[b,top],[b,y],[a,y]);
    rect(x+3,top+1,w/2-4,h-2,"#c28c62");
    if(style==="indigo"||style==="Lyra"){
      shape(roof,[a-3,top],[a,top-w*.34],[x,top-w*.63],[b,top-w*.34],[b+3,top]);
      disc(x,top-w*.62,3,gold);
    }else if(style==="rival"||style==="Flint"){
      shape(roof,[a-2,top],[a-2,top-14],[a+5,top-14],[a+5,top-7],[x-3,top-7],
        [x-3,top-14],[x+3,top-14],[x+3,top-7],[b-5,top-7],[b-5,top-14],[b+2,top-14],[b+2,top]);
    }else{
      shape(roof,[a-5,top],[x,top-w*.67],[b+5,top]);
      if(style==="Delta")shape(roof,[a-8,top+5],[x,top-10],[b+8,top+5]);
    }
    rect(x-4,y-12,8,12,ink);
    if(main){
      for(const dx of [-11,0,11]){rect(x+dx-3,top+10,6,10,ink);rect(x+dx-2,top+11,3,5,gold);}
      rect(a,top+23,w,3,roof);
    }
  }
  if(art&&(size>=3||style==="rival"||style==="indigo")){
    const i=Object.keys(colors).indexOf(style);
    const span=Math.min(124,88+size*8);
    ctx.drawImage(art.citadels,(i%3)*192,Math.floor(i/3)*192,192,192,64-span/2,115-span,span,span);
    // A national hall anchors the gateway, with space for the district on the right.
    if(style==="Delta"){
      tower(38,102,35,41);
      for(const y of [52,73])shape(roof,[5,y-6],[22,y-4],[38,y-19],[55,y-4],[71,y-6],[59,y+5],[17,y+5]);
    }else if(style==="Lyra"||style==="indigo"){
      tower(36,101,36,42);
      disc(36,47,21,roof);rect(12,55,48,6,gold);rect(34,15,4,14,ink);disc(36,16,5,gold);
      if(style==="indigo")tower(18,105,17,29);
    }else if(style==="Flint"||style==="rival"){
      tower(35,103,42,style==="Flint"?60:42);
      rect(18,69,34,5,ink);rect(21,70,28,2,gold);
      if(style==="rival")tower(60,107,23,30);
    }else tower(35,103,35,38);
    shape(roof,[63,4],[92,11],[63,19]);rect(61,4,3,24,ink);
  }else{
    const top=54-3*size;
    rect(62,3,4,top,ink);
    shape(roof,[65,4],[96,10],[65,19]);
    if(size>=2)tower(28,91,26,30);
    if(size>=3)tower(100,91,26,33);
    tower(64,101,42,101-top,true);
    if(size>=4)tower(25,107,29,24);
    if(size>=5)tower(103,107,29,24);
    shape(gold,[46,107],[46,96],[52,90],[76,90],[82,96],[82,107]);
    rect(58,95,12,13,ink);
  }
  if(district==="Academy"){
    disc(90,73,14,"#28446c");disc(90,73,8,gold);
    shape(gold,[72,89],[90,76],[108,89]);
  }else if(district==="Workshop"){
    rect(89,43,18,45,ink);rect(93,51,10,33,"#a05035");
    rect(86,41,24,8,ink);rect(91,42,14,4,gold);
  }else if(district==="Granary"){
    shape(gold,[77,70],[100,70],[100,91],[77,91]);
    shape("#88482b",[72,70],[88,56],[105,70]);
    rect(85,75,6,15,ink);
  }
  ctx.restore();
}
