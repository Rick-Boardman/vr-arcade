import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stepCreature,legPose} from '@rb/arcade/creatures'

const start=()=>({x:0,z:0})
test('pursuit, stopping, moving out of sight and fleeing use live observations',()=>{
 const a=start(),b={x:0,z:2}
 const options={dt:.05,targets:[b],mode:'pursue',stop:.5}
 for(let i=0;i<40;i++)stepCreature(a,options)
 assert.equal(a.activity,'watch')
 assert.equal(a.z,1.5)
 b.z=12
 assert.ok(['wander','rest'].includes(stepCreature(a,options).activity))
 b.z=2
 for(let i=0;i<35;i++)stepCreature(a,{...options,mode:'flee'})
 assert.ok(a.z<1)
})
test('independent deterministic paths and blocked strides',()=>{
 const path=seed=>{
  const a=start()
  for(let i=0;i<200;i++)stepCreature(a,{seed,dt:.05})
  return a
 }
 assert.deepEqual(path(12),path(12))
 assert.notDeepEqual(path(12),path(13))
 const a=stepCreature(start(),{dt:.05,open:()=>false})
 assert.equal(a.travel,0)
 assert.equal(a.activity,'blocked')
 assert.throws(()=>stepCreature(a,{dt:.8}))
})
test('a visible target beyond a post prompts a detour',()=>{
 const a=start()
 let detour=false
 for(let i=0;i<120;i++){
  stepCreature(a,{dt:.05,mode:'pursue',targets:[{x:0,z:3}],open:(x,z)=>Math.hypot(x,z-1)>.24})
  assert.ok(Math.hypot(a.x,a.z-1)>.24)
  if(a.activity==='detour')detour=true
 }
 assert.ok(detour&&a.z>2)
})
test('a crowded retreat keeps clearance through turns and does not stall at a wall',()=>{
 const actors=[.46,.46,.73].map((size,i)=>({size,x:(i*3-3)*.73,z:6.85+i*1.19,angle:i*2.4}))
 let idle=0
 for(let tick=0;tick<1500;tick++){
  for(const [i,a] of actors.entries()){
   stepCreature(a,{dt:.04,seed:i+1,mode:i===2?'flee':'pursue',
    targets:i===2?actors.slice(0,2):[actors[2]],neighbors:actors,
    sight:i===2?3:20,stop:.62,turn:6,speed:2.5,radius:a.size*.46,
    open:(x,z)=>Math.abs(x)<=2.81&&z>=-5&&z<=11.5})
   assert.ok(Math.abs(a.x)+a.size*.46<=2.81)
  }
  idle=actors.every(a=>a.travel<1e-5)?idle+1:0
  assert.ok(idle<100)
 }
})
test('opposite feet swing with constant bone lengths',()=>{
 const pose={swing:.4,lift:.6}
 const leg=s=>legPose(pose,s,.24,.22,.11,.06)
 const {knee,foot}=leg(1)
 assert.ok(Math.abs(Math.hypot(...knee)-.24)<1e-8)
 assert.ok(Math.abs(Math.hypot(...foot.map((v,i)=>v-knee[i]))-.22)<1e-8)
 assert.ok(foot[1]>leg(-1).foot[1])
 assert.ok(foot[2]>0&&leg(-1).foot[2]<0)
})
