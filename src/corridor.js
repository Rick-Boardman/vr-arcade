// Read near to far, then paint back to front. The adapter owns topology,
// facing and hidden passages. A closed front or missing cell ends sight.
export function corridorSvg(read,{depth=4,width=420,height=280,facing="",falloff=0}={}) {
  if(!Number.isSafeInteger(depth)||depth<0||![width,height,falloff].every(Number.isFinite)||
     width<=0||height<=0||falloff<0)throw new RangeError("corridor: invalid view");
  const label=String(facing).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
  const slices=[];
  for(let d=0;d<depth;d++){
    const slice=read(d);
    if(!slice)break;
    slices.push(slice);
    if(slice.front!=="open")break;
  }
  const cx=width/2,cy=height/2;
  const colors={wall:"#c1cfcb",door:"#efc174",hidden:"#86bcff"};
  // Each half-width and half-height shrink with distance from the eye.
  const project=(d,x,y)=>[cx+x*cx/(1+d*.74),cy+y*cy/(1+d*.74)];
  const paths=[];
  function face(points,fill,stroke,weight=1.5){
    paths.push(`<polygon points="${points.map(p=>p.join(",")).join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}" stroke-linejoin="round"/>`);
  }
  function surface(kind,point,shade){
    const box=(x1,y1,x2,y2,fill,edge,weight)=>face([point(x1,y1),point(x2,y1),point(x2,y2),point(x1,y2)],fill,edge,weight);
    box(-1,-1,1,1,shade,colors.wall);
    if(kind!=="door"&&kind!=="hidden")return;
    const color=colors[kind];
    if(kind==="hidden"){
      box(-.55,-.68,.55,1,"#162938",color,2);
      face([point(0,-.16),point(.12,0),point(0,.16),point(-.12,0)],"none",color);
    }else{
      box(-.61,-.78,.61,1,"#392e20",color,2);
      box(-.52,-.68,.52,1,"#231e19",color);
      for(const y of [-.38,.63])box(-.51,y,.5,y+.06,"#815f30",color,1);
      box(.31,.09,.4,.19,color,color);
    }
  }
  for(let d=slices.length-1;d>=0;d--){
    const slice=slices[d];
    if(falloff)paths.push(`<g opacity="${1/(1+d*falloff)}">`);
    face([project(d,-1,1),project(d+1,-1,1),project(d+1,1,1),project(d,1,1)],"#202d30","#445451",1);
    for(const side of [-1,1]){
      const kind=side<0?slice.left:slice.right;
      if(kind!=="open")surface(kind,(x,y)=>project(d+(x+1)/2,side,y),d%2?"#1a2629":"#233034");
      else face([project(d+1,side,-1),project(d+1,side,1),project(d+1,side*3,1),project(d+1,side*3,-1)],"#10191c","#758786");
    }
    if(slice.front!=="open")surface(slice.front,(x,y)=>project(d+1,x,y),"#1c282b");
    if(falloff)paths.push("</g>");
  }
  return `<svg class="view" role="img" aria-label="Corridor facing ${label}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${paths.join("")}</svg>`;
}
