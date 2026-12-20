import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/run.js'
import { GamepadInput, axis } from '../src/gamepad.js'

function advance(r, frames, ...buttons) {
  const held = new Set(buttons)
  for (let i=0;i<frames;i++) r.step(1/120, held)
}

test('a sustained crouch loads a higher jump, and takeoff waits for the release',()=>{
  function jump(frames) {
    const r = new Run(4,true)
    Object.assign(r,{ x:5,d:0,speed:0 })
    r.press('jump')
    advance(r,frames,'jump')
    assert.equal(r.playerAir,false)
    r.release('jump')
    advance(r,1)
    assert.equal(r.playerAir,true)
    return r
  }
  const tap = jump(1), held = jump(53)
  assert.ok(held.vy>tap.vy+1.8)
  assert.equal(held.loadJump,0)
  assert.equal(held.jumpStrength,0)
})

test('free-session grip is independent of rotation and landing a line does not add engine power',()=>{
  const r = new Run(4,true)
  Object.assign(r,{x:-5,d:0,speed:9})
  r.press('jump')
  advance(r,30,'jump')
  r.release('jump')
  advance(r,1)
  r.press('spin')
  advance(r,9)
  const remaining = r.trickTime
  r.press('grab')
  assert.equal(r.rotation,'spin')
  assert.equal(r.grip.pose,'Mute')
  assert.equal(r.trickTime,remaining)
  advance(r,65,'grab')
  assert.equal(r.trickTime,0)
  assert.equal(r.grip.pose,'Mute')
  advance(r,1)
  assert.equal(r.grip,null)
  advance(r,60)
  assert.ok(!r.playerAir && r.score>0)
  assert.equal(r.boost,0)
  assert.equal(r.rush,0)
  assert.ok(r.speed<=9)
})

test('line marker saves the approach and never copies a score into a new attempt',()=>{
  const run = new Run(4,true)
  advance(run,22,'push','left')
  const mark = run.sessionMarker()
  assert.ok(mark)
  run.press('flip')
  advance(run,13)
  assert.equal(run.sessionMarker(),null)
  const retry = new Run(4,true)
  retry.restoreMarker(mark)
  assert.deepEqual(retry.sessionMarker(),mark)
  assert.equal(retry.score,0)
  const jam = new Run(4)
  jam.restoreMarker(mark)
  assert.equal(jam.d,-31)
  assert.equal(jam.sessionMarker(),null)
})

test('a timed first pump links the opening downhill jump directly into the ledge',()=>{
  const events = []
  const r = new Run(5,false,name=>events.push(name))
  advance(r,260,'push')
  r.press('jump')
  advance(r,30,'push','jump')
  r.release('jump')
  advance(r,38,'push')
  r.press('spin')
  advance(r,188,'push')
  assert.ok(r.grind)
  assert.ok(r.perfect)
  assert.ok(r.pending>0)
  assert.ok(!events.includes('bank') && !events.includes('land'))
})

test('a standard controller has a center dead zone, continuous triggers, and discrete button edges',()=>{
  const events = []
  const input = new GamepadInput((...event)=>events.push(event))
  const pad = {axes:[.08,.08,-.38,.5],buttons:[]}
  pad.buttons[7] = {value:.52}
  pad.buttons[0] = {pressed:true}
  input.update(pad)
  input.update(pad)
  assert.equal(input.steer,0)
  assert.ok(Math.abs(input.push-.5)<1e-12)
  assert.ok(input.lookX<0 && input.lookY>0)
  assert.equal(axis(-1),-1)
  assert.equal(axis(1),1)
  input.update(null)
  assert.deepEqual(events,[['jump',true],['push',true],['jump',false],['push',false]])
  assert.equal(input.down.size,0)
  assert.equal(input.push,0)
})
