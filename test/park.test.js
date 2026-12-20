import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/run.js'
import { angleDelta } from '../src/motion.js'
import { halfWidth, halfLength } from '../src/park-layout.js'

function step(run, seconds, ...keys) {
  const held = new Set(keys)
  for (let i = 0; i < Math.round(120*seconds); i++) run.step(1/120, held)
}

test('park controls can stop, pivot, skate across the bowl and turn back', () => {
  const r = new Run(4, true)
  step(r, .4, 'brake')
  assert.equal(r.speed,0)
  const start = r.d
  step(r, .64, 'right')
  assert.equal(r.d,start)
  step(r, .7, 'push')
  assert.ok(r.x > 5 && Math.abs(r.d-start) < 1)
  step(r, .5, 'brake')
  step(r, 1.24, 'left')
  const x = r.x
  step(r, .5, 'push')
  assert.ok(r.x < x - 2)
})

test('a perfect takeoff can lead into a grind, style change and wheelie', () => {
  const events = []
  const r = new Run(4,false,name => events.push(name))
  step(r,.6,'push')
  r.action('jump')
  step(r,.4,'push')
  assert.ok(r.perfect && r.playerAir)
  r.action('spin')
  step(r,.4,'push')
  r.action('grab')
  step(r,1,'push')
  assert.equal(r.style,'Soul Grind')
  assert.equal(r.score,1000) // A paw scores immediately. The combo is still at risk.
  r.action('flip')
  assert.equal(r.style,'Makio')
  step(r,.3,'push')
  r.action('jump')
  step(r,.1,'push')
  r.action('spin')
  step(r,.8,'push','link')
  assert.ok(r.manual && r.pending > 6000)
  step(r,.01,'push')
  assert.ok(r.score > 7000 && r.rush && r.grinds === 1)
  assert.ok(['perfect','switch','link','bank','rush'].every(event => events.includes(event)))
})

test('the whole park challenge is reachable from spawn using ordinary inputs', () => {
  const r = new Run(4)
  // Aim for the next visible paw and brake for tight turns. Check controls
  // every 150 ms, leaving room to miss a turn and recover.
  while (!r.done && r.time < 80) {
    const paw = r.paws.find(p => !p.used)
    const keys = []
    const turn = paw ? angleDelta(r.angle,Math.atan2(paw.x-r.x,paw.d-r.d)) : 0
    if (Math.abs(turn) > .125) keys.push(turn > 0 ? 'right' : 'left')
    keys.push(Math.abs(turn) > 1 ? 'brake' : 'push')
    if (r.playerAir && r.airTricks.length < 2 && r.trickTime < .015)
      r.action(r.airTricks.length ? 'flip' : 'spin')
    if (r.grind && r.style === 'Soul Grind') r.action('grab')
    step(r,.15,...keys)
    assert.ok(Math.abs(r.x)<=halfWidth && Math.abs(r.d)<=halfLength && r.y>=0)
  }
  assert.ok(r.won && r.pawCount===5 && r.time>=r.stage.seconds)
  assert.ok(r.score>=r.stage.target)
})

test('the opening line alone cannot clear the jam, and practice keeps going', () => {
  for (const free of [true,false]) {
    const r = new Run(4,free)
    step(r,90,'push')
    assert.equal(r.pawCount,free ? 0 : 1)
    assert.equal(r.done,!free)
    assert.ok(!r.won && r.grinds > 2)
  }
})

test('a fresh steer hops off a grind while holding the approach line stays on', () => {
  for (const side of ['left','right']) {
    const r = new Run(4)
    Object.assign(r,{d:-10.2,speed:15})
    step(r,.16,'push',side)
    assert.ok(r.grind)
    step(r,.06,'push')
    step(r,.025,'push',side)
    assert.ok(r.playerAir && !r.grind)
    step(r,.65,'push')
    assert.ok(!r.grind && !r.playerAir)
    assert.ok(side==='left' ? r.x < -3 : r.x > 3)
  }
})

test('a charged rail exit holds the grind until release and launches toward the carve', () => {
  const r = new Run(4,true)
  step(r,2,'push')
  assert.ok(r.grind)
  r.press('jump')
  step(r,.48,'push','right')
  assert.ok(r.grind && r.loadJump===1)
  r.release('jump')
  step(r,.1,'push','right')
  assert.ok(!r.grind && r.playerAir && r.x>.5)
  assert.equal(r.takeoffSpeed,9.8)
  assert.equal(r.jumpStrength,0)
})

test('practice hops onto a rail end, allows skating beside it, and has no paw awards', () => {
  const r = new Run(4,true)
  Object.assign(r,{x:-8,d:-36,speed:15})
  step(r,.1,'push')
  assert.ok(r.playerAir && r.y > 0 && !r.grind)
  step(r,.28,'push')
  assert.ok(r.grind)
  const beside = new Run(4,true)
  Object.assign(beside,{x:.5,d:-3,speed:15})
  step(beside,.45,'push')
  assert.ok(!beside.playerAir && !beside.grind && beside.x===.5)
  assert.equal(beside.score,0)
  assert.equal(beside.pawCount,0)
})

test('short steering corrections keep momentum, brake turns cut tightly and idle never scores', () => {
  const turn = (seconds,button) => {
    const r = new Run(4,true)
    Object.assign(r,{x:5,d:0,speed:15})
    step(r,seconds,button,'left')
    return r
  }
  const tap = turn(.15,'push')
  step(tap,.85)
  assert.ok(tap.angle < -.08 && tap.angle > -.2)
  assert.ok(tap.speed > 14)
  const cut = turn(.45,'brake')
  assert.ok(cut.angle < -1.25 && cut.speed > 5 && cut.speed < 10)
  const idle = new Run(4)
  step(idle,10)
  assert.equal(idle.speed,0)
  assert.equal(idle.score,0)
})

test('ramp lift depends on approach speed across the ridge', () => {
  function pop(speed,angle) {
    const r = new Run(4,true)
    Object.assign(r,{x:-.2*Math.sin(angle),d:-21-.2*Math.cos(angle),speed,angle})
    step(r,.1)
    return r.takeoffSpeed
  }
  const straight = pop(15,0)
  assert.ok(straight>7.5 && straight<7.8)
  assert.ok(pop(8,0)<straight*.6)
  assert.ok(pop(15,Math.PI/3)<straight*.6)
  assert.equal(pop(15,Math.PI*.47),0)
})

test('wall airs carry momentum parallel to the coping, turn at corners and reward a pump', () => {
  function air(angle,x=0,pump=false) {
    const r = new Run(4,true)
    Object.assign(r,{d:46,x,speed:15,angle})
    step(r,1/120,'push')
    if (pump) r.action('jump')
    while (!r.wall && r.time<1) step(r,1/120,'push')
    assert.ok(r.wall)
    const entry = r.x
    while (r.wall && r.time<3) {
      step(r,1/120,'push')
      assert.ok(Math.abs(r.x)<=halfWidth && Math.abs(r.d)<=halfLength)
    }
    assert.ok(!r.wall && !r.playerAir)
    return {carry:r.x-entry,angle:r.angle,speed:r.speed,lift:r.takeoffSpeed}
  }
  const straight = air(0)
  const diagonal = air(Math.PI/4)
  assert.ok(diagonal.carry>6 && diagonal.lift<straight.lift)
  assert.ok(Math.sin(diagonal.angle)>0 && Math.cos(diagonal.angle)<0)
  assert.ok(air(0,0,true).speed > straight.speed)
  const corner = air(Math.PI/4,31)
  assert.ok(Math.sin(corner.angle)<0 && Math.cos(corner.angle)<0)
})

test('an airborne transfer over the coping keeps its arc instead of launching twice', () => {
  let launches = 0
  const r = new Run(4,true,event => { if (event==='jump') launches++ })
  Object.assign(r,{d:47.95,y:4,speed:15})
  r.launch(-1)
  step(r,.1,'push')
  assert.ok(r.wall && r.y<4)
  step(r,.4,'push')
  assert.ok(!r.wall && r.d<halfLength)
  assert.equal(launches,1)
})

test('push and brake respond proportionally to control pressure', () => {
  const speed = (button,pressure) => {
    const r = new Run(4,true)
    const keys = new Set([button])
    for (let i=0; i<18; i++) r.step(1/120,keys,{[button]:pressure})
    return r.speed
  }
  assert.ok(speed('push',1)>speed('push',.5))
  assert.ok(speed('brake',1)<speed('brake',.5))
})

test('a slow approach stalls, pivots and rolls back under gravity in free session', () => {
  const r = new Run(4,true)
  Object.assign(r,{x:10,d:45,speed:5})
  let peak=0, previous=0
  for (let i=0;i<240;i++) {
    step(r,1/120)
    peak = Math.max(peak,r.y)
    assert.ok(!r.wall && r.speed<=5)
    assert.ok(Math.abs(angleDelta(previous,r.facing))<.15)
    previous = r.facing
  }
  assert.ok(peak>1 && peak<1.3)
  assert.ok(r.d<45 && r.y===0 && Math.cos(r.angle)<-.99)
})

test('the skater can push away from a stop at the foot of a curved bank', () => {
  const r = new Run(4,true)
  Object.assign(r,{x:10,d:45.11,speed:0})
  step(r,.2,'brake')
  assert.equal(r.speed,0)
  assert.equal(r.sessionMarker(),null)
  step(r,3,'push')
  assert.ok(r.speed>10 && r.d<45)
})

test('a brake turn on re-entry comes down the wall without repeated launches', () => {
  let count=0
  const r = new Run(4,true,event => { if (event==='jump') count++ })
  Object.assign(r,{x:10,d:47.96,y:2.51,speed:12,angle:1})
  step(r,2,'left','brake')
  assert.equal(count,1)
  assert.ok(!r.wall && !r.playerAir && r.d<48)
})
