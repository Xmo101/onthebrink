import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Run } from '../src/run.js'
import { parkHeight } from '../src/park.js'
import { FollowCamera } from '../src/camera.js'

function setup(r, aspect) {
  const camera = new THREE.PerspectiveCamera(60,aspect,.075,450)
  const follow = new FollowCamera(camera)
  follow.reset(r)
  const draw = dt => {
    const y = r.y+(r.base || 0)
    follow.update(r,dt,r.x,y,r.d,-r.angle,0)
    camera.updateMatrixWorld(true)
    return new THREE.Vector3(r.x,y+.82,-r.d).project(camera)
  }
  return { camera,follow,draw }
}

test('follow camera keeps the rider in the frame on the street, in the bowl and on hills', () => {
  for (const aspect of [16/9,9/19]) {
    for (const [index,free] of [[0,true],[1,true],[2,false],[3,true],[4,false],[1,false],[5,false]]) {
      const r = new Run(index,free)
      const { draw } = setup(r,aspect)
      const keys = new Set(['push'])
      draw(0)
      for (let i=0;i<600 && !r.done;i++) {
        if (r.onRamp && !r.pump) r.action('jump')
        r.step(1/120,keys)
        r.step(1/120,keys)
        const p = draw(1/60)
        assert.ok(Math.abs(p.x)<.8 && Math.abs(p.y)<.84 && p.z>0 && p.z<1,
          `mode ${index} at ${r.time} on ${aspect} -> ${p.toArray()}`)
      }
    }
  }
})

test('field of view and camera springs are consistent across refresh rates and retries', () => {
  function glide(rate) {
    const r = new Run(5)
    const { camera,follow,draw }=setup(r,16/9)
    draw(0)
    const start=camera.position.clone(), speed=r.speed
    Object.assign(r,{speed:23, steer:.5, boost:.4, angle:.4})
    for (let i=0;i<rate;i++) draw(1/rate)
    const pos=camera.position.clone(), fov=camera.fov
    Object.assign(r,{speed,steer:0,boost:0,angle:0})
    follow.reset(r)
    draw(0)
    assert.ok(camera.position.distanceTo(start)<.001)
    return {pos,fov}
  }
  const slow=glide(30), fast=glide(144)
  assert.ok(slow.pos.distanceTo(fast.pos)<.01)
  assert.ok(Math.abs(slow.fov-fast.fov)<.05)
})

test('the deck never blocks the camera during a corner re-entry', () => {
  for (const aspect of [16/9,9/19]) for (const side of [-1,1]) {
    const r = new Run(4,true)
    Object.assign(r,{x:side*24.5,d:43.4,speed:14.7,angle:side*.29})
    const {camera,draw} = setup(r,aspect)
    const keys = new Set(['push'])
    const point = new THREE.Vector3()
    let tookOff = false, landed = false
    draw(0)
    for (let frame=0;frame<168;frame++) {
      if (frame===81) keys.add(side>0 ? 'right' : 'left')
      r.step(1/120,keys)
      r.step(1/120,keys)
      const p = draw(1/60)
      if (r.wall) tookOff = true
      if (!tookOff) continue
      if (!r.playerAir) landed = true
      assert.ok(Math.abs(p.x)<.8 && Math.abs(p.y)<.8 && p.z>0 && p.z<1)
      for (let i=1;i<=48;i++) {
        point.set(r.x,r.y+.8,-r.d).lerp(camera.position,i/48)
        assert.ok(point.y>parkHeight(point.x,-point.z)+.15,
          `deck occlusion at frame ${frame}, side ${side}, aspect ${aspect}`)
      }
    }
    assert.ok(tookOff && landed)
  }
})
