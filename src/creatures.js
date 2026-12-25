import {walkCycle,solveStride} from './gait.js'

// No scene or global clock. The caller owns positions, objectives and replay state.
export function stepCreature(a,{dt,seed=1,mode='wander',targets=[],neighbors=[],open=()=>true,
 speed=1,stride=.65,radius=.2,sight=4,stop=.65,turn=5}){
 if(![a.x,a.z,a.angle??0,seed,dt,speed,stride,radius,sight,stop,turn].every(Number.isFinite)||
    dt<0||dt>.1||speed<0||stride<=0||radius<=0||sight<0||stop<0||turn<=0||
    !['wander','pursue','follow','flee'].includes(mode))throw new RangeError('Invalid creature step')
 a.angle??=0
 a.random??=Math.imul(seed,2654435761)>>>0
 function random(){
  a.random=(Math.imul(1664525,a.random)+1013904223)>>>0
  return a.random/4294967296
 }
 if(a.timer===undefined){
  a.phase??=random()*6.283
  a.wish=a.angle
  a.timer=.3+random()
 }
 a.timer-=dt
 if(a.timer<=0){
  a.rest=random()<.28
  a.timer=a.rest ? .35+random() : 1+random()*2
  a.wish=a.angle+(random()-.5)*4
 }
 let target,range=Infinity
 if(mode!=='wander')for(const b of targets){
  if(b===a)continue
  const d=Math.hypot(b.x-a.x,b.z-a.z)
  if(d<=sight&&d<range){target=b;range=d}
 }
 let angle=a.wish
 let step=speed*dt
 a.activity=a.rest?'rest':'wander'
 if(target){
  angle=Math.atan2(target.x-a.x,target.z-a.z)
  a.activity=mode
  if(mode==='flee')angle+=Math.PI
  else{
   step=Math.min(step,Math.max(0,range-stop))
   if(!step)a.activity='watch'
  }
 }else if(a.rest)step=0
 if(a.detour>0&&step>0){
  a.detour-=dt
  angle=a.escapeAngle
  a.activity='detour'
 }
 let dx=Math.sin(angle),dz=Math.cos(angle)
 for(const b of a.activity==='detour'?[]:neighbors){
  if(b===a)continue
  const d=Math.hypot(a.x-b.x,a.z-b.z)
  const space=radius+(b.radius??radius)
  if(d>0&&d<space*1.5){
   const weight=(1.5-d/space)*2/d
   dx+=(a.x-b.x)*weight
   dz+=(a.z-b.z)*weight
  }
 }
 const steer=Math.atan2(dx,dz)-a.angle
 const delta=Math.atan2(Math.sin(steer),Math.cos(steer))
 a.angle+=Math.max(-turn*dt,Math.min(turn*dt,delta))
 // Use a fixed footprint. Rotating side probes can strand a turning actor
 // closer to a wall than its radius, even on unobstructed return paths.
 step*=Math.max(0,Math.cos(delta))
 let travel=0
 if(step>0){
  const u=Math.sin(a.angle),v=Math.cos(a.angle)
  const x=a.x+step*u,z=a.z+step*v
  const clear=(x,z)=>open(x,z)&&open(x+radius,z)&&open(x-radius,z)&&open(x,z+radius)&&open(x,z-radius)
  if(clear(x,z)){
   a.x=x;a.z=z;travel=step
  }else{
   a.activity='blocked'
   if(!(a.detour>0)){
    const side=random()<.5?-1:1
    // Prefer an open arc away from the obstacle. A random quarter-turn
    // can repeatedly face the wall when a pursuer cuts off one side.
    const probe=radius+speed*dt
    let escape=a.angle+Math.PI
    for(const offset of [1.95,-1.95,2.5,-2.5,1.2,-1.2]){
     const candidate=a.angle+side*offset
     if(clear(a.x+probe*Math.sin(candidate),a.z+probe*Math.cos(candidate))){
      escape=candidate
      break
     }
    }
    a.escapeAngle=a.wish=escape
    a.timer=a.detour=.45+2/turn
   }
  }
 }
 a.travel=travel
 walkCycle(a,travel,dt,stride)
 return a
}

// Relative to hip. Local +Z is forward. Reverse phase for the other foot.
export function legPose(a,side,upper,lower,reach,clearance){
 if(![upper,lower,reach,clearance].every(Number.isFinite)||![-1,1].includes(side)||
    reach>=upper+lower)throw new RangeError('Invalid leg')
 const {hip,shin}=solveStride((a.swing??0)*side,(a.lift??0)*side,reach,upper,lower,clearance)
 const y=-upper*Math.cos(hip),z=upper*Math.sin(hip)
 return {knee:[0,y,z],foot:[0,y-lower*Math.cos(shin),z+lower*Math.sin(shin)],
  height:Math.sqrt((upper+lower)**2-reach**2)-.003}
}
