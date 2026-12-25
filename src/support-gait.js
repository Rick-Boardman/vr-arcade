// Two-link chains in the rest plane. Inputs are offsets in world units.
export function supportGait(chains,{height,direction=1,stride=height*.54}){
 if(!Array.isArray(chains)||!chains.length||![height,stride].every(v=>Number.isFinite(v)&&v>0)||
    ![1,-1].includes(direction))throw new RangeError('Invalid gait dimensions')
 const legs=chains.map(({a,b,phase})=>{
  if(![a.x,a.y,b.x,b.y,phase].every(Number.isFinite))throw new RangeError('Invalid chain')
  const L=Math.hypot(a.x,a.y),M=Math.hypot(b.x,b.y)
  if(!(L>0&&M>0))throw new RangeError('Invalid limb')
  const hip=Math.atan2(a.x,-a.y),shin=Math.atan2(b.x,-b.y)
  const bend=Math.sign(Math.sin(shin-hip))||1
  return {L,M,hip,shin,bend,phase,reach:a.x+b.x,drop:-a.y-b.y,pose:{}}
 })
 const poses=legs.map(l=>l.pose)
 return function pose(distance,amount=1,crouch=0){
  if(![distance,amount,crouch].every(Number.isFinite))throw new RangeError('Invalid step')
  amount=Math.min(1,Math.max(0,amount))
  const cycle=distance/stride
  let squat=height*(.075*Math.min(1,Math.max(0,crouch))+.018*amount*(1+Math.cos(cycle*4*Math.PI)))
   for(const leg of legs){
    const t=cycle+leg.phase-Math.floor(cycle+leg.phase),stance=.57
    const u=Math.max(0,(t-stance)/(1-stance))
    const slide=t<=stance?stance/2-t:stance*(u*u*(3-2*u)-.5)
    leg.x=leg.reach*(1-amount*.8)-direction*slide*stride*amount
    leg.lift=Math.sin(Math.PI*u)**2*height*.085*amount
    const reach=Math.sqrt(Math.max(0,(leg.L+leg.M)**2-leg.x**2))
    squat=Math.max(squat,leg.drop-leg.lift-reach+.001)
   }
   for(const l of legs){
    const down=Math.max(.001,l.drop-l.lift-squat)
    const angle=l.bend*Math.acos(clamp((l.x*l.x+down*down-l.L*l.L-l.M*l.M)/(2*l.L*l.M),-1,1))
    const hip=Math.atan2(l.x,down)-Math.atan2(l.M*Math.sin(angle),l.L+l.M*Math.cos(angle))
    l.pose.upper=hip-l.hip
    l.pose.lower=angle-(l.shin-l.hip)
    l.pose.foot=l.shin-hip-angle
   }
  return poses
 }
}
function clamp(x,min,max){return Math.min(max,Math.max(min,x))}
