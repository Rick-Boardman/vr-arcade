import { stream } from "./grove.js";
import { pointOnCourse } from "./course/layout.js";

function finite(...values) {
  if (!values.every(Number.isFinite)) throw new RangeError("arcade/world: finite values required");
}

// Returns logical canvas coordinates. A positive heading faces toward +X from -Z.
export function courseMap(course, {width = 256, height = 256, padding = 8, heading = 0} = {}) {
  finite(width,height,padding,heading,course.halfWidth);
  if (padding < 0 || Math.min(width,height) <= 2*padding || !course.samples.length || course.disposed)
    throw new RangeError("arcade/world: invalid map");
  const c = Math.cos(heading), s = Math.sin(heading);
  function rotate({x,z}) {
    finite(x,z);
    return {x:x*c + z*s, y:z*c - x*s};
  }
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const sample of course.samples) {
    const {x,y} = rotate(sample);
    left = Math.min(left,x); right = Math.max(right,x);
    top = Math.min(top,y); bottom = Math.max(bottom,y);
  }
  const scale = Math.min((width-2*padding)/(right-left+2*course.halfWidth),
    (height-2*padding)/(bottom-top+2*course.halfWidth));
  function project(point) {
    const {x,y} = rotate(point);
    return {x:width/2+(x-(left+right)/2)*scale, y:height/2+(y-(top+bottom)/2)*scale};
  }
  const marker = (distance, lateral = 0) => project(pointOnCourse(course,distance,lateral).position);
  const path = course.samples.map(project);
  function draw(ctx, markers = []) {
    ctx.save();
    try {
      ctx.beginPath();
      ctx.moveTo(path[0].x,path[0].y);
      for (let i=1; i<path.length; i++) ctx.lineTo(path[i].x,path[i].y);
      if (course.closed) ctx.closePath();
      ctx.lineWidth = 2 * scale * course.halfWidth;
      ctx.lineJoin = "round";
      ctx.stroke();
      for (const {distance,lateral,color,radius = 3} of markers) {
        const {x,y} = marker(distance,lateral);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x,y,radius,0,Math.PI*2);
        ctx.fill();
      }
    } finally { ctx.restore(); }
  }
  return {project,marker,path,draw,scale};
}

// Terrain callback returns elevation, rise/run, and clearances in world units.
export function plantCommunity({seed, bounds, count, terrain, preset = "forest",
    spacing = 3, attempts = count * 12}) {
  const communities = {
    forest: ["fir","fir","oak","elm"], meadow: ["oak","elm"], verge: ["elm","elm","oak"]
  };
  const {minX,maxX,minZ,maxZ} = bounds;
  finite(minX,maxX,minZ,maxZ,spacing);
  if (!Object.hasOwn(communities,preset) || !Number.isSafeInteger(seed) ||
      !Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(attempts) || attempts < 0 ||
      minX >= maxX || minZ >= maxZ || spacing <= 0) throw new RangeError("arcade/world: invalid plants");
  const random = stream(seed), species = communities[preset], plants = [], cells = new Map();
  for (let i=0; i<attempts && plants.length<count; i++) {
    const cluster = preset === "forest" && plants.length && random() < .65
      ? plants[Math.floor(random()*plants.length)] : null;
    const x = cluster ? cluster.x + (random()-.5)*spacing*6 : minX+random()*(maxX-minX);
    const z = cluster ? cluster.z + (random()-.5)*spacing*6 : minZ+random()*(maxZ-minZ);
    if (x<minX || x>maxX || z<minZ || z>maxZ) continue;
    const {y,slope,road,water,building} = terrain(x,z);
    finite(y,slope,road,water,building);
    if (Math.abs(slope)>.65 || road<8 || water<2 || building<4 || (preset==="verge" && road>18)) continue;
    const col=Math.floor(x/spacing), row=Math.floor(z/spacing);
    let blocked = false;
    for (let dx=-1; dx<=1; dx++) for (let dz=-1; dz<=1; dz++) {
      const cell = cells.get([col+dx,row+dz].join());
      if (cell?.some(p=>Math.hypot(x-p.x,z-p.z)<spacing)) blocked=true;
    }
    if (blocked) continue;
    const plant = {x,y,z,species:species[Math.floor(random()*species.length)],
      seed:Math.floor(random()*4294967296), scale:.7+random()*.6, yaw:random()*2*Math.PI};
    plants.push(plant);
    const key = [col,row].join();
    if (!cells.has(key)) cells.set(key,[]);
    cells.get(key).push(plant);
  }
  return plants;
}

// Group transforms for a host's instanced draws. Geometry and disposal stay with the host.
export function plantBatches(plants, viewer, {detail = 30, range = 200} = {}) {
  finite(viewer.x,viewer.z,detail,range);
  if (detail<0 || range<detail) throw new RangeError("arcade/world: invalid range");
  const batches = new Map();
  for (const p of plants) {
    const d = Math.hypot(viewer.x-p.x,viewer.z-p.z);
    if (d>range) continue;
    const key = p.species + (d<=detail ? ":near" : ":far");
    if (!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(p);
  }
  return batches;
}

// A single height field drives both a Y-up mesh and spring/damper float probes.
export function waterSurface({level = 0, amplitude = .2, wavelength = 8, speed = 2,
    current = {x:0,z:0}, capacity = 32} = {}) {
  const {x:vx,z:vz} = current;
  finite(level,amplitude,wavelength,speed,vx,vz);
  if (wavelength<=0 || !Number.isSafeInteger(capacity) || capacity<1)
    throw new RangeError("arcade/world: invalid water");
  const ripples = [], k = 2*Math.PI/wavelength;
  function disturb(x,z,time,strength) {
    finite(x,z,time,strength);
    if (ripples.length===capacity) ripples.shift();
    ripples.push({x,z,time,strength});
  }
  function height(x,z,time) {
    finite(x,z,time);
    const u=x-vx*time, v=z-vz*time;
    let y=level+amplitude*(.7*Math.sin(k*(u-speed*time))+.3*Math.sin(k*(v+speed*time)));
    for (const r of ripples) {
      const age=time-r.time;
      if (age<0 || age>8) continue;
      const offset=Math.hypot(x-r.x-vx*age,z-r.z-vz*age)-Math.abs(speed)*age;
      y+=r.strength*Math.exp(-age-offset*offset)*Math.cos(k*offset);
    }
    return y;
  }
  function deform(positions,time) {
    for (let i=0; i<positions.count; i++) positions.setY(i,height(positions.getX(i),positions.getZ(i),time));
    positions.needsUpdate=true;
  }
  function buoyancy({x,y,z,vy},time,stiffness,damping) {
    finite(y,vy,stiffness,damping);
    if (stiffness<0 || damping<0) throw new RangeError("arcade/world: invalid spring");
    const depth=height(x,z,time)-y;
    return depth<=0 ? 0 : Math.max(0,depth*stiffness-vy*damping);
  }
  return {height,disturb,deform,buoyancy};
}
