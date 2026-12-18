import test from "node:test";
import assert from "node:assert/strict";
import { createRun, restoreRun } from "@rb/arcade/replay";
import { courseMap, waterSurface, plantCommunity, plantBatches } from "@rb/arcade/world";
import { buildCourse } from "@rb/arcade/course";
import { decide, vehicleGuard } from "@rb/arcade/behavior";

const spec = {scene:"training", version:"1", initial:{x:0}, hz:10, every:2,
  rules:{travel:{kind:"move",field:"distance",min:5}, collisions:{kind:"hit",max:0}},
  step(state,input,{emit}) {
    emit("move",{distance:input.dx});
    if (input.hit) emit("hit");
    return {x:state.x+input.dx};
  }
};
test("record, restore, review, branch at a checkpoint and control playback",()=>{
  const run=createRun(spec);
  for (let dx=1;dx<=3;dx++) run.advance({dx,hit:dx===3});
  const saved=run.save();
  const copy=restoreRun(JSON.parse(JSON.stringify(saved)),spec);
  assert.deepEqual(copy.review(),run.review());
  assert.equal(copy.review().scores.collisions.pass,false);
  const other=copy.branch(2);
  other.advance({dx:4});
  assert.equal(other.review().scores.collisions.pass,true);
  assert.equal(other.review().scores.travel.value,7);
  assert.deepEqual(copy.seek(3),{x:6});
  let view;
  const player=copy.playback({present:s=>view=s});
  player.update(.2);
  player.pause();
  player.update(1);
  assert.equal(view.x,3);
  player.jump(1);
  assert.equal(view.x,1);
  player.resume();
  player.update(.2);
  assert.equal(view.x,6);
  assert.throws(()=>restoreRun(saved,{...spec,version:"2"}),/incompatible/);
  saved.records[0].input.dx=6;
  assert.throws(()=>restoreRun(saved,spec),/divergence/);
  assert.throws(()=>run.advance({dx:NaN}),/JSON/);
  assert.equal(run.tick,3);
});
test("rotated projection fits open and closed courses and markers",()=>{
  for (const kind of ["open","circuit"]) {
    const course=buildCourse({kind,seed:7,halfWidth:7});
    const map=courseMap(course,{heading:1,width:200,height:100});
    assert.ok(map.path.every(p=>p.x>=8 && p.y>=8 && p.x<=192 && p.y<=92));
    assert.deepEqual(map.marker(0),map.path[0]);
    if (course.closed) assert.deepEqual(map.marker(course.length),map.marker(0));
    let circles=0;
    map.draw({save(){},restore(){},beginPath(){},lineTo(){},moveTo(){},stroke(){},
      closePath(){},arc(){circles++;},fill(){}},[{distance:0,color:"red"}]);
    assert.equal(circles,1);
  }
});
test("seeded community respects terrain, clearance, minimum spacing and range",()=>{
  const options={seed:44,count:30,bounds:{minX:0,minZ:0,maxX:100,maxZ:100},
    terrain:(x,z)=>({y:0,slope:z<10?1:0,water:4,building:5,road:x})};
  const plants=plantCommunity(options);
  assert.equal(plants.length,30);
  assert.deepEqual(plants,plantCommunity(options));
  for (const p of plants) {
    assert.ok(p.x>=8 && p.z>=10);
    for (const q of plants) if (p!==q) assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=3);
  }
  assert.equal([...plantBatches(plants,plants[0],{range:1,detail:1}).values()].flat().length,1);
});
test("render and buoyancy sample the same disturbed water",()=>{
  const field=waterSurface({level:1,amplitude:0});
  field.disturb(0,0,0,1);
  let y;
  field.deform({count:1,getX:()=>0,getZ:()=>0,setY:(i,h)=>y=h},0);
  assert.equal(y,2);
  assert.equal(field.buoyancy({x:0,z:0,y:1,vy:0},0,10,1),10);
  assert.equal(field.height(0,0,9),1);
});
test("hazard interrupts patrol and needs, steering resumes with retained index",()=>{
  const policy={patrol:[{x:0,z:0},{x:4,z:0}],goals:{food:{x:0,z:5}},follow:"friend"};
  const self={x:0,z:0};
  const {memory}=decide(policy,{self});
  assert.equal(memory.index,1);
  const needs={food:[0,1]};
  const avoid=decide(policy,{self,needs,memory,nearby:[{x:1,z:0,obstacle:true}]});
  assert.equal(avoid.x,-1);
  assert.equal(decide(policy,{self,needs,memory:avoid.memory}).activity,"need:food");
  assert.equal(decide(policy,{self,memory,nearby:[{id:"friend",x:0,z:4}]}).activity,"follow");
  assert.equal(decide(policy,{self,memory:avoid.memory}).x,1);
});
test("guard allows braking and escalates repeated invalid ticks",()=>{
  const check=vehicleGuard({maxSpin:10,maxGain:5,limit:2});
  const state={speed:0,previousSpeed:40,spin:0};
  assert.equal(check(state).action,"accept");
  assert.equal(check({...state,speed:50}).action,"reject");
  assert.equal(check({...state,spin:11,strikes:1}).action,"recover");
  assert.equal(check({...state,speed:NaN}).action,"recover");
});
