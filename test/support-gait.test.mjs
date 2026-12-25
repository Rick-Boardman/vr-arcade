import test from 'node:test'
import assert from 'node:assert/strict'
import {supportGait} from '../src/support-gait.js'
test('stance cancels travel, foot orientation stays fixed, replay wraps',()=>{
 const chain={a:{x:0,y:-.4},b:{x:0,y:-.4},phase:0}
 const pose=supportGait([chain,{...chain,phase:.5}],{height:1,stride:.5})
 const x=({upper,lower})=>.4*(Math.sin(upper)+Math.sin(upper+lower))
 const start=x(pose(0)[0])
 const [left,right]=pose(.1)
 assert.ok(Math.abs(x(left)-start-.1)<1e-8)
 assert.ok(Math.abs(left.upper+left.lower+left.foot)<1e-8)
 assert.notEqual(left.upper,right.upper)
 assert.ok(Math.abs(x(pose(-.5)[0])-start)<1e-8)
 assert.throws(()=>pose(NaN))
 assert.throws(()=>supportGait([chain],{height:0}))
})
