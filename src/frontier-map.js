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

// Draw at 128 design units, with the foot of the landmark near (64,110).
const colors={Hearth:"#267568",Delta:"#137cb0",Flint:"#89482f",Lyra:"#bd4163",rival:"#bb4229",indigo:"#6154af"};
export function drawLandmark(ctx,style,size=1){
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
  ctx.restore();
}
