// Shared canvas projection. The host owns the surface, controls and scale.
export function drawSeaChart(ctx,sea,left,top,width,height){
  ctx.save();
  ctx.translate(left,top);
  const size=Math.min(width/21,height/14),w=21*size,h=14*size;
  ctx.translate((width-w)/2,(height-h)/2);
  ctx.scale(size,size);
  const colors={Meadow:"#83b572",Forest:"#46876d",Dunes:"#d9ac65",Tundra:"#d6e6e4",Sea:"#206481"};
  const fill=(color,x,y,a,b)=>{ctx.fillStyle=color;ctx.fillRect(x,y,a,b);};
  const line=(points,color,weight)=>{
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.stroke();
  };
  const text=(value,x,y,size,color)=>{
    ctx.font="bold "+size+"px system-ui";ctx.textAlign="center";ctx.fillStyle=color;ctx.fillText(value,x,y);
  };
  fill("#0e293b",0,0,21,13);
  for(let i=0;i<21;i++)for(let j=0;j<13;j++){
    fill("#153449",i+.012,j+.012,.976,.976);
    if((i+3*j)%7===0)text("?",i+.5,j+.65,.42,"#395266");
  }
  if(!sea.cells){
    text("THE OUTER SEA",10.5,4.8,1.2,"#ffe2a3");
    text("Research Sailing and launch from a city",10.5,6.2,.65,"#c0eeee");
    text("Trade with three ports · Settle two coasts · Learn Guilds",10.5,7.6,.52,"#c0eeee");
    text("Launching opens rival science and culture victories",10.5,8.6,.48,"#ffca7a");
    ctx.restore();return;
  }
  const water=new Set(sea.cells.filter(p=>p.biome==="Sea").map(p=>p.id));
  for(const {x,y,id,biome} of sea.cells){
    fill(colors[biome],x,y,1,1);
    if(biome==="Sea"){
      if((x+y)%3===0)line([[x+.21,y+.58],[x+.37,y+.5],[x+.58,y+.58],[x+.76,y+.5]],"#448ba2",.04);
    }else{
      for(const [d,a,b,c,e] of [[-1,0,0,0,1],[1,1,0,1,1],[-21,0,0,1,0],[21,0,1,1,1]]){
        if(water.has(id+d))line([[x+a,y+b],[x+c,y+e]],"#f8db9a",.1);
      }
      if(biome==="Forest")text("▲",x+.5,y+.72,.66,"#205847");
      if(biome==="Tundra")text("▲",x+.5,y+.72,.7,"#6f98a9");
      if(biome==="Dunes")text("~",x+.5,y+.68,.76,"#9d703e");
    }
    ctx.strokeStyle="#08243238";ctx.lineWidth=.024;ctx.strokeRect(x,y,1,1);
  }
  const path=ids=>ids.map(id=>[id%21+.5,Math.floor(id/21)+.5]);
  for(const lane of sea.lanes)line(path(lane),"#7fe1c9",.14);
  ctx.setLineDash([.17,.12]);line(path(sea.track),"#ffe2a3",.07);ctx.setLineDash([]);
  for(const p of sea.cells){
    if(!p.fort&&!p.name&&!p.city&&p.id!==sea.coast)continue;
    const gold=p.raid||p.fort?"#ff917a":p.trading||p.city?"#71f6c8":"#ffdb86";
    fill("#112b3c",p.x+.13,p.y+.13,.74,.74);
    text(p.raid?"!":p.fort?"⚑":p.city?"★":p.name?"⚓":"+",p.x+.5,p.y+.71,.59,gold);
    if(p.name||p.fort){
      const name=p.fort??(p.name+(p.ally?" "+p.ally:""));
      const span=name.length*.34+.4,center=Math.min(21-span/2,Math.max(span/2,p.x+.5));
      const row=p.fort?p.y-.8:p.y;
      if(p.fort)line([[center,row],[center,p.y+.15]],gold,.045);
      fill("#0b2538",center-span/2,row-.64,span,.68);
      text(name,center,row-.13,.49,gold);
    }
  }
  const [[sx,sy]]=path([sea.ship]);
  ctx.beginPath();ctx.arc(sx,sy,.48,0,2*Math.PI);ctx.fillStyle="#0c3045";ctx.fill();
  ctx.strokeStyle="#fff0bc";ctx.lineWidth=.055;ctx.stroke();
  ctx.beginPath();ctx.moveTo(sx-.03,sy-.36);ctx.lineTo(sx-.31,sy+.08);ctx.lineTo(sx-.03,sy+.08);
  ctx.fillStyle="#fff1c8";ctx.fill();
  ctx.beginPath();ctx.moveTo(sx+.04,sy-.28);ctx.lineTo(sx+.28,sy+.08);ctx.lineTo(sx+.04,sy+.08);
  ctx.fillStyle="#ff925d";ctx.fill();line([[sx-.3,sy+.16],[sx+.29,sy+.16]],"#fff1c8",.095);
  fill("#0b2538",0,13,21,1);
  text(sea.course+"    ·    "+sea.location,10.5,13.7,.54,"#ffdf96");
  ctx.restore();
}
