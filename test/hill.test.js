import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/run.js'
import { hill, halfWidth, pads, rails, surface, baseAt, gradeAt } from '../src/hill-layout.js'
import { ride, street, rooftops, quad } from './ride.js'
import { campus } from '../src/hill-layout.js'

test('a clean line down the main street makes the pier in time', () => {
  const events = {}
  const run = ride(new Run(5, false, name => events[name] = (events[name] || 0) + 1), street)
  assert.equal(run.won, true)
  assert.equal(run.wipeouts, 0)
  assert.ok(run.finish < hill.limit - 2 && run.finish > 50, 'finished in ' + run.finish)
  assert.ok(run.grinds >= 6 && events.perfect >= 3 && run.score > 15000)
})

test('the rooftop line is a different route that also finishes', () => {
  // Height above the hill shows the two lines really diverge.
  const height = line => {
    let highest = 0
    const run = ride(new Run(5), line, true, r => {
      if (r.d > 165 && r.d < 300 && !r.playerAir) highest = Math.max(highest, r.y)
    })
    assert.equal(run.done, true)
    return highest
  }
  assert.ok(height(rooftops) >= 3.2)
  assert.ok(height(street) < 2.5)
})

test('holding accelerate straight down is too slow, and so is coasting', () => {
  for (const keys of [['push'], []]) {
    const run = new Run(5)
    const held = new Set(keys)
    while (!run.done && run.time < 200) run.step(1 / 120, held)
    assert.ok(run.done && !run.won && run.finish > hill.limit)
  }
})

test('the canal can be crossed by the bridge, a kicker or a rail', () => {
  const at = (x, speed) => {
    const run = new Run(5)
    Object.assign(run, { x, d: 760, speed, angle: 0 })
    const keys = new Set(speed > 10 ? ['push'] : [])
    while (run.d < 815 && run.time < 20) run.step(1 / 120, keys)
    return run
  }
  assert.equal(at(0, 20).wipeouts, 0)      // the bridge
  assert.equal(at(10, 21).wipeouts, 0)     // a kicker at full speed
  assert.equal(at(-6, 20).wipeouts, 0)     // grinding the rail across
  assert.equal(at(-14, 20).wipeouts, 1)    // none of them
  assert.equal(at(10, 8).wipeouts, 1)      // a kicker without the speed
  // Clearing it in the air or on the rail pays the gap. The bridge doesn't.
  assert.ok(at(10, 21).combo.includes('Canal Gap') || at(10, 21).gapCount === 1)
  assert.equal(at(-6, 20).gapCount, 1)
  assert.equal(at(0, 20).gapCount, 0)
})

test('a clean line collects several named gaps, each only once', () => {
  const names = []
  const run = new Run(5)
  const add = run.addMove.bind(run)
  run.addMove = (name, value) => { if (run.course.gaps.some(g => g.name === name)) names.push(name); add(name, value) }
  ride(run, street)
  assert.equal(run.wipeouts, 0)
  assert.ok(names.length >= 3 && names.includes('Canal Gap') && names.includes('Pier Gap'), names.join())
  assert.equal(run.gapCount, names.length)
  assert.ok(run.course.gaps.length >= 9)
})

test('the course data is consistent', () => {
  assert.equal(baseAt(0), 0)
  assert.ok(baseAt(hill.length) < -150 && gradeAt(360) > gradeAt(100))
  for (const f of rails) {
    assert.ok(f.d1 > f.d0 && Math.abs(f.x0) < halfWidth && Math.abs(f.x1) < halfWidth)
    assert.ok(f.d1 <= hill.length)
  }
  for (const p of pads) assert.ok(p.x0 >= -halfWidth && p.x1 <= halfWidth && p.d1 > p.d0)
  assert.equal(surface(halfWidth + 1, 100).h, 99)
  assert.ok(surface(0, 797).h === 0 && surface(8, 797).h < -3)
})

test('random skating stays on the hill and always reaches the pier', () => {
  let seed = 11
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  for (let trial = 0; trial < 4; trial++) {
    const run = new Run(5)
    const keys = new Set()
    for (let frame = 0; !run.done && frame < 120 * 400; frame++) {
      if (frame % 30 === 0) {
        keys.clear()
        if (random() < .85) keys.add('push')
        if (random() < .08) keys.add('brake')
        if (random() < .6) keys.add(random() < .5 ? 'left' : 'right')
        if (random() < .25) run.action('jump')
        if (random() < .25) run.action(['spin', 'grab', 'flip'][Math.floor(random() * 3)])
        if (random() < .2) keys.add('link')
      }
      run.step(1 / 120, keys)
      assert.ok(Number.isFinite(run.x + run.d + run.y + run.speed + run.angle + run.score))
      assert.ok(Math.abs(run.x) <= halfWidth && run.y > -4 && run.y < 20)
    }
    assert.equal(run.done, true)
  }
})

test('a clean line through the campus wins a close race to the gym', () => {
  for (const tricks of [true, false]) {
    const run = ride(new Run(1), quad, tricks)
    assert.equal(run.won, true)
    assert.equal(run.place, 1)
    assert.equal(run.wipeouts, 0)
    // Both racers are still in sight at the line.
    assert.ok(run.rivals.every(o => run.stage.length - o.d < 60))
  }
})

test('the racers hold clear lines and tucking in behind one is faster', () => {
  const run = new Run(1)
  const keys = new Set(['push'])
  while (run.rivals.some(o => !o.finish) && run.time < 200) {
    run.step(1 / 120, keys)
    for (const o of run.rivals) {
      const under = campus.surface(o.x, o.d)
      // Nothing solid is ever above a racer's skates.
      assert.ok(under.h - o.y < .5, 'racer inside ' + under.pad?.kind + ' at ' + o.d.toFixed(0))
      assert.ok(!under.pit || o.y > -1, 'racer in the pool')
    }
  }
  assert.ok(run.rivals.every(o => o.finish))
  // Sit two skate lengths behind a racer on open ground, then alone.
  const speed = behind => {
    const r = new Run(1)
    Object.assign(r, { x: -13.2, d: 302, speed: 16 })
    Object.assign(r.rivals[0], { d: behind ? 307 : 600, speed: 16 })
    r.rivals[1].d = 600
    const events = []
    r.emit = name => events.push(name)
    for (let i = 0; i < 120 * 2.5; i++) r.step(1 / 120, keys)
    return { speed: r.speed, towed: events.includes('draft') }
  }
  const tow = speed(true), alone = speed(false)
  assert.ok(tow.towed && !alone.towed && tow.speed > alone.speed + .3)
})
