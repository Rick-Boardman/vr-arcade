import {drawIndex,integer} from "./checks.js";

// Scan forward from each random starting slot. Occupied or ineligible
// slots are skipped, wrapping once. Sparse maps need no random retries.
export function seedSites(size,eligible,count,draw){
  integer(size,1);
  integer(count,0);
  const available=new Set();
  for(const id of eligible)available.add(integer(id,0,size-1));
  const chosen=[];
  while(available.size&&chosen.length<count){
    let id=drawIndex(draw,size);
    while(!available.has(id))id=(id+1)%size;
    available.delete(id);
    chosen.push(id);
  }
  return chosen;
}

// Expand from explicit origins through a bounded set of traversable
// sites. Origins may themselves lie outside that set (e.g. doorways).
export function floodSites(origins,allowed,neighbors){
  const found=new Set(origins);
  for(const id of found){
    for(const next of neighbors(id))if(allowed.has(next))found.add(next);
  }
  return found;
}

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

// Breadth-first walking order on a finite grid. A legal route can cross
// cells where landing is forbidden, so filter only after expansion.
export function reachableCells(x,y,cellAt,{wrap,openOnly=false}={}){
  if(![x,y].every(Number.isSafeInteger))throw new RangeError("dungeon: invalid origin");
  if(!cellAt(x,y))return [];
  const cells=[[x,y]],seen=new Set([x+","+y]);
  for(const [a,b] of cells){
    const cell=cellAt(a,b);
    for(const [dx,dy,side] of [[0,1,"n"],[1,0,"e"],[0,-1,"s"],[-1,0,"w"]]){
      if(cell[side]!=="open"&&(openOnly||cell[side]!=="door"))continue;
      const [u,v]=neighbor(a,b,dx,dy,wrap),key=u+","+v;
      if(seen.has(key)||!cellAt(u,v))continue;
      seen.add(key);
      cells.push([u,v]);
    }
  }
  return cells;
}

function regionCells({x,y,left,bottom,width,height},cellAt,claimed){
  if(![x,y,left,bottom,width,height].every(Number.isSafeInteger)||width<1||height<1)
    throw new RangeError("dungeon: invalid region");
  const inside=(u,v)=>u>=left&&u-left<width&&v>=bottom&&v-bottom<height;
  if(!inside(x,y)||!cellAt(x,y))throw new RangeError("dungeon: invalid region seed");
  return reachableCells(x,y,(u,v)=>inside(u,v)&&!claimed?.has(u+","+v)?cellAt(u,v):null,{openOnly:true});
}

// Overlapping environmental layers expand independently.
export function regionMask(seeds,cellAt){
  const covered=new Set();
  for(const seed of seeds){
    for(const [u,v] of regionCells(seed,cellAt))covered.add(u+","+v);
  }
  return (x,y)=>covered.has(x+","+y);
}

// Room occupation uses the first seed to reach a cell. Later fills stop
// at claimed cells, even when the first room rolled empty. Persist the
// seed indexes alongside the same ordered seed list when saving a visit.
export function regionOwners(seeds,cellAt){
  const owners=new Map();
  seeds.forEach((seed,index)=>{
    for(const [u,v] of regionCells(seed,cellAt,owners))owners.set(u+","+v,index);
  });
  return (x,y)=>owners.get(x+","+y);
}

export function warpTarget(x,y,cellAt,draw,{wrap,allowed=()=>true}={}){
  const choices=reachableCells(x,y,cellAt,{wrap}).slice(1).filter(([u,v])=>allowed(u,v));
  return choices.length?choices[drawIndex(draw,choices.length)]:null;
}

// Replay on a mutable floor after applying switches. Check the whole batch
// before writing so a stale or forged discovery cannot partially open it.
export function revealDoors(faces,cellAt){
  const pending=[],seen=new Set();
  for(const [x,y,side] of faces){
    const key=[x,y,side].join(",");
    if(![x,y].every(Number.isSafeInteger)||!["n","e","s","w"].includes(side)||
       seen.has(key)||cellAt(x,y)?.[side]!=="hidden")
      throw new RangeError("dungeon: invalid secret face");
    seen.add(key);
    pending.push([cellAt(x,y),side]);
  }
  for(const [cell,side] of pending)cell[side]="door";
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

// Preserve source priority when several events occupy a cell. Separate
// queries can expose a gate without consuming an arrival or a message.
export function siteEvents(records,x,y,{point=r=>r.world,enabled=()=>true}={}){
  if(![x,y].every(Number.isSafeInteger))throw new RangeError("dungeon: invalid event location");
  return records.filter(record=>{
    const location=point(record);
    return location?.[0]===x&&location[1]===y&&enabled(record);
  });
}

// Evaluate both requirements and the destination against the pre-switch
// state. The host commits the returned value to the chosen floor.
export function switchFlag(source,required,expected,target,key,operation){
  if(typeof expected!=="boolean"||!["set","clear","toggle"].includes(operation))
    throw new TypeError("dungeon: invalid switch");
  if(!required.every(id=>source.has(id)===expected))return null;
  return operation==="toggle"?!target.has(key):operation==="set";
}

// Plan both faces of each passage without changing the base map. Never
// open a passage into a void, even if the control is on another floor.
export function passageEdits(x,y,sides,cellAt,{wrap}={}){
  if(!cellAt(x,y))throw new RangeError("dungeon: missing control destination");
  const edits=[];
  const axes={n:[0,1,"s"],e:[1,0,"w"],s:[0,-1,"n"],w:[-1,0,"e"]};
  for(const [side,kind] of Object.entries(sides)){
    if(!Object.hasOwn(axes,side)||!["wall","open","door","hidden"].includes(kind))
      throw new TypeError("dungeon: invalid passage");
    const [dx,dy,back]=axes[side];
    const [u,v]=neighbor(x,y,dx,dy,wrap);
    if(!cellAt(u,v))continue;
    edits.push([x,y,side,kind],[u,v,back,kind]);
  }
  return edits;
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
