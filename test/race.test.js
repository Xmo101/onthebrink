import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/run.js'

const push = new Set(['push'])
const left = new Set(['push', 'left'])
const right = new Set(['push', 'right'])
const hazard = f => f.type === 'hurdle' || f.type === 'gravel'

function step(run, keys = push, frames = 12) {
  for (let i = 0; i < frames; i++) run.step(1/120, keys)
}

test('tucking in builds speed once and carries it briefly into the pass', () => {
  const events = []
  // The hallway race lives in Free Skate now. The story races down the campus hill.
  const run = new Run(1, true, name => events.push(name))
  step(run, push, 240)
  assert.equal(run.drafting, true)
  assert.equal(run.draft, 1)
  assert.ok(run.speed > 19)
  step(run, right, 48)
  assert.equal(run.drafting, false)
  assert.ok(run.draft > 0 && run.draft < 1)
  step(run, right, 120)
  assert.equal(run.draft, 0)
  assert.equal(events.filter(name => name === 'draft').length, 1)
})

test('both skaters follow continuous lines over the actual obstacles', () => {
  for (const index of [1, 2]) {
    const run = new Run(index, index === 1)
    const hazards = run.features.filter(hazard)
    assert.equal(run.rivals.length, 2)
    while (!run.done && run.time < 50) {
      const heights = run.rivals.map(r => r.y)
      step(run, push, 1)
      for (const [i, r] of run.rivals.entries()) {
        assert.ok(Math.abs(r.y - heights[i]) < .15)
        for (const f of hazards) {
          if (r.d < f.d || r.d > f.d + f.length || Math.abs(r.x - f.x) > f.width/2) continue
          assert.ok(r.y >= f.height, `Skater ${i} clipped ${f.type} at ${f.d} m`)
        }
      }
    }
    assert.ok(run.rivals.every(r => r.finish < run.finish))
    assert.equal(run.place, 3)
  }
})

test('steering through the gaps wins a close race and both canyon routes', () => {
  for (const [index, sponsored] of [[1, false], [2, false], [2, true]]) {
    const run = new Run(index, index === 1, undefined, sponsored)
    const hazards = run.features.filter(hazard)
    while (!run.done && run.time < 50) {
      // React every tenth of a second. Aim wide of a central obstacle,
      // through paired gates, or into the clear lane on alternating turns.
      const f = hazards.find(f => f.d + f.length > run.d)
      let target = 0
      if (f && Math.abs(f.x) < 3.8) target = f.x === 0 ? 5 : -Math.sign(f.x) * 3.6
      const dx = target - run.x
      step(run, dx > .6 ? right : dx < -.6 ? left : push)
    }
    assert.ok(run.won)
    assert.equal(run.wipeouts, 0)
    if (index === 2) assert.equal(run.cleared, 8)
    else {
      assert.equal(run.place, 1)
      assert.ok(run.d - Math.max(...run.rivals.map(r => r.d)) < 15)
    }
  }
})

test('hugging a wall or mashing jump ten times per second loses both races', () => {
  for (const index of [1, 2]) {
    for (const keys of [left, right, push]) {
      const run = new Run(index, false, undefined, true)
      while (!run.done && run.time < (run.hill ? 400 : 50)) {
        if (keys === push) run.action('jump')
        step(run, keys)
      }
      assert.ok(run.done && !run.won)
    }
  }
})
