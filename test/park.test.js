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
    assert.equal(r.pawCount,1)
    assert.equal(r.done,!free)
    assert.ok(!r.won && r.grinds > 2)
  }
})
