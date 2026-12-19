// Normalised Y-up geometry. Each spray grows out from a branch tip.
// Bark and foliage are separate to permit seasonal colour and shadow changes.
export function stream(seed) {
  let n=seed>>>0;
  return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
}

export function branchGeometry(T, species, seed, detailed=true) {
  if (!["oak","elm","fir"].includes(species)) throw new RangeError("Unknown crown");
  const fir=species==="fir", elm=species==="elm", random=stream(seed), detail=stream(seed+731);
  const v=(...p)=>new T.Vector3(...p);
  const radial=(a,r,h)=>v(Math.cos(a)*r,h,Math.sin(a)*r);
  function surface() {
    const p=[], c=[], uv=[];
    return {
      tri(a,b,d,tint,light,coords=[0,0,1,0,1,1]) {
        for(const pt of [a,b,d]){
          p.push(pt.x,pt.y,pt.z);
          const k=light*(.58+pt.y*.53);
          c.push(tint.r*k,tint.g*k,tint.b*k);
        }
        uv.push(...coords);
      },
      geometry(){
        const g=new T.BufferGeometry();
        g.setAttribute("position",new T.Float32BufferAttribute(p,3));
        g.setAttribute("color",new T.Float32BufferAttribute(c,3));
        g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        g.computeVertexNormals();
        g.userData.shared=true;
        return g;
      }
    };
  }
  const wood=surface(), leaves=surface(), bark=new T.Color(0x79583e);
  function limb(start,end,r1,r2,n){
    const axis=end.clone().sub(start).normalize();
    const u=axis.clone().cross(v(0,0,1)).normalize(), w=axis.clone().cross(u);
    const ring=(base,r,i)=>base.clone().addScaledVector(u,r*Math.cos(i*6.283185/n))
      .addScaledVector(w,r*Math.sin(i*6.283185/n));
    for(let i=0;i<n;i++){
      const a=ring(start,r1,i), b=ring(start,r1,i+1), d=ring(end,r2,i+1), e=ring(end,r2,i);
      const light=.63+detail()*.54;
      wood.tri(a,b,d,bark,light);
      wood.tri(a,d,e,bark,light);
    }
  }
  function spray(base,a,width,slope){
    const side=radial(a+Math.PI/2,width*.52,0);
    const tip=base.clone().add(radial(a,width*Math.cos(slope),width*Math.sin(slope)));
    side.y=width*(detail()-.5)*.64;
    const l=base.clone().sub(side),r=base.clone().add(side);
    const x=tip.clone().add(side),y=tip.clone().sub(side);
    const tone=new T.Color(fir?0x548957:elm?0x80ac4a:0x90ad45);
    const value=.74+detail()*.54;
    leaves.tri(l,r,x,tone,value);
    leaves.tri(l,x,y,tone,value,[0,0,1,1,0,1]);
  }
  const radius=fir?.023:elm?.029:.037;
  const stem=t=>v(Math.sin(t*8)*.015,t,Math.sin(t*5)*.022);
  let foot=v(0,-.045,0);
  for(let i=1;i<=7;i++){
    const end=stem(i*.125);
    limb(foot,end,radius*(i===1?1.65:1.14-(i-1)*.15),radius*(1.14-i*.15),detailed?10:5);
    foot=end;
  }
  if(detailed)for(let i=0;i<7;i++)limb(stem(.085),radial(i*.897,.081,-.006),.026,.008,6);
  const count=fir?37:21;
  for(let i=0;i<count;i++){
    const t=i/count,a=i*2.39996+random()*.45;
    const h=fir?.22+.665*t:.315+.49*t;
    const reach=(fir?.235*(1-.85*t):Math.sqrt(1-t*t)*(elm?.195:.29))*(.76+.32*random());
    const rise=fir?-.028:elm?.2-.09*t:.083+random()*.052;
    const start=stem(h), mid=start.clone().add(radial(a-.22,reach*.52,rise*.43));
    const end=start.clone().add(radial(a,reach,rise));
    if(detailed){
      limb(start,mid,.014*(1-.72*t),.007,5);
      limb(mid,end,.007,.002,4);
    }else if(i%2===0)limb(start,end,.011,.002,3);
    const span=fir?.115-.048*t:elm?.15:.169;
    for(let k=0;k<(detailed?5:3);k++){
      const az=a+(k-1)*1.72;
      const base=mid.clone().lerp(end,k===0?.2:.87);
      const tilt=fir?-.38+detail()*.48:detail()*1.08-.4;
      spray(base,az,span*(.77+detail()*.5),tilt);
      if(detailed){
        const offset=radial(az,span*.47,tilt*span*.55);
        if(k%2===1)limb(base,base.clone().add(offset),.004,.001,3);
        spray(base.add(offset),az+.55,span*.75,tilt+.34);
      }
    }
  }
  for(let i=0;i<7;i++)spray(foot,i*2.4,.13,1.05);
  return {bark:wood.geometry(), foliage:leaves.geometry()};
}

// One cutout per species family, independent of the DOM and camera.
export function sprayTexture(T, needles=false) {
  const n=256, pixels=new Uint8Array(n*n*4), rng=stream(612);
  function leaf(x,y,a,length,r,tint){
    const dx=Math.cos(a),dy=Math.sin(a);
    for(let i=0;i<length;i+=.6){
      const w=r*Math.sin(i*Math.PI/length)**.72;
      for(let j=-w;j<w;j+=.6){
        const u=Math.floor(x+dx*i-dy*j),v=Math.floor(y+dy*i+dx*j);
        if(u<0||u>=n||v<0||v>=n)continue;
        const q=(u+v*n)*4;
        const b=Math.min(255,tint+(Math.abs(j)<.75?30:j<0?-17:0));
        pixels[q]=pixels[q+1]=pixels[q+2]=b; pixels[q+3]=255;
      }
    }
  }
  leaf(128,-20,Math.PI/2,260,3,108);
  for(let k=0;k<18;k++){
    const y=14+k*12, side=k%2?1:-1;
    const angle=Math.PI/2+side*(.88+rng()*.52);
    const len=(65+42*rng())*(1-k*.027);
    leaf(128,y,angle,len,2,135);
    for(let i=0;i<(needles?44:15);i++){
      const d=(i+1)/(needles?44:15);
      const x=128+Math.cos(angle)*len*d,h=y+Math.sin(angle)*len*d;
      leaf(x,h,angle+(i%2?1:-1)*(.36+rng()*.96),needles?23:24+rng()*16,needles?1.9:7+rng()*4,154+rng()*98);
    }
  }
  const map=new T.DataTexture(pixels,n,n);
  map.generateMipmaps=true; map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
