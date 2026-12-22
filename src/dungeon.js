// Coordinates are world cells. Each side owns its outgoing edge.
export function neighbor(x,y,dx,dy,wrap){
  if(![x,y,dx,dy].every(Number.isSafeInteger)||Math.abs(dx)+Math.abs(dy)!==1)
    throw new RangeError("dungeon: cardinal step required");
  if(!wrap)return [x+dx,y+dy];
  const [width,height]=wrap;
  if(![width,height].every(n=>Number.isSafeInteger(n)&&n>0))
    throw new RangeError("dungeon: invalid wrapping bounds");
  return [((x+dx)%width+width)%width,((y+dy)%height+height)%height];
}

export function passage(x,y,{dx,dy,wall,back},cellAt,{wrap,kick=false}={}){
  const kind=cellAt(x,y)?.[wall];
  const [nx,ny]=neighbor(x,y,dx,dy,wrap);
  const other=cellAt(nx,ny);
  const secret=kind==="hidden";
  const reveal=[];
  if(secret&&other){
    reveal.push([x,y,wall]);
    if(other[back]==="hidden")reveal.push([nx,ny,back]);
  }
  return {kind,reveal,blocked:!other?"edge":
    kind==="open"||kind==="door"||(kick&&secret)?null:"wall",x:nx,y:ny};
}

// Discover connected cells within a walking radius. Solid boundaries may be
// charted, but visibility never propagates through them or outside the map.
export function survey(history,floor,x,y,radius,cellAt,{wrap}={}){
  if(!Number.isInteger(radius)||radius<0||radius>128||![floor,x,y].every(Number.isSafeInteger))
    throw new RangeError("dungeon: invalid survey");
  const queue=[[x,y,0]],seen=new Set(),added=[];
  for(const [cx,cy,d] of queue){
    const key=cx+","+cy;
    if(seen.has(key))continue;
    seen.add(key);
    const cell=cellAt(cx,cy);
    if(!cell)continue;
    if(!history.has(floor,cx,cy))added.push([cx,cy]);
    if(d===radius)continue;
    for(const [dx,dy,side] of [[0,1,"n"],[1,0,"e"],[0,-1,"s"],[-1,0,"w"]]){
      if(cell[side]==="open")queue.push([...neighbor(cx,cy,dx,dy,wrap),d+1]);
    }
  }
  for(const [i,j] of added)history.visit(floor,i,j);
  if(cellAt(x,y))history.visit(floor,x,y);
  return added;
}

// Resolve mandatory transfers before committing a position. A null link
// ends the route. Games own event payloads, cost and arrival effects.
export function transfers(start,link,valid,limit=256){
  if(!Number.isSafeInteger(limit)||limit<1)throw new RangeError("dungeon: invalid limit");
  const path=[],seen=new Set();
  let point=start;
  while(point!=null){
    if(![point.floor,point.x,point.y].every(Number.isSafeInteger)||!valid(point))
      return {error:"destination",path:[]};
    const key=[point.floor,point.x,point.y].join(",");
    if(seen.has(key))return {error:"cycle",path:[]};
    if(path.length>=limit)return {error:"limit",path:[]};
    seen.add(key);
    path.push(point);
    point=link(point);
  }
  return {error:null,path};
}
