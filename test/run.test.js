import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, pipe } from '../src/run.js'
import { savings, stages } from '../src/courses.js'
import { ride, street, quad } from './ride.js'

const dt = 1 / 120
const empty = new Set()
const push = new Set(['push'])

function step(run, seconds, keys = empty) {
  for (let frame = 0; frame < Math.round(seconds / dt); frame++) run.step(dt, keys)
}

// Play from the start using only inputs available to the rider. React every
// tenth of a second so successful runs don't require frame-perfect jumps.
function play(run) {
  // The first chapter is the downhill, which is steered along a line.
  if (run.hill) return assert.equal(ride(run, run.index ? quad : street).done, true)
  while (!run.done && run.time < 90) {
    const danger = run.features.some(f =>
      ['gravel', 'hurdle'].includes(f.type) && Math.abs(run.x - f.x) <= f.width / 2 &&
      f.d - run.d > 4 && f.d - run.d < 6.6)
    if (!run.playerAir && danger) run.action('jump')
    if (run.playerAir && run.trickTime <= .015 && run.combo.length < (run.vert ? 3 : 2)) {
      run.action(['spin', 'grab', 'flip'][run.combo.length])
    }
    const lane = run.index === 0 && run.d >= 77 && run.d < 116 ? 3.8 : 0
    const keys = Math.abs(lane - run.x) > .55 ? new Set(['push',lane > run.x ? 'right' : 'left']) : push
    step(run, .1, keys)
  }
  assert.equal(run.done, true)
}

test('both story choices lead to a clearable final and a full mortgage payment', () => {
  for (const sponsored of [false, true]) {
    for (const i of stages.keys()) {
      const run = new Run(i, false, undefined, sponsored)
      play(run)
      assert.equal(run.won, true, run.stage.event)
      assert.equal(run.wipeouts, 0)
      assert.equal(savings(i + 1), savings(i) + run.stage.prize)
      if (i === 1) assert.ok(run.finish < run.rival.finish || run.rival.finish === undefined)
      if (i === 2) assert.ok(sponsored ? run.finish <= run.stage.limit : run.cleared === 8)
      if (i === 3) assert.ok(run.time >= run.stage.seconds && run.callCount >= 4 && !run.playerAir)
    }
  }
  assert.equal(savings(4), 800)
})

test('coasting or just holding accelerate cannot win any story event', () => {
  for (const [i, sponsored] of [[0], [1], [2], [2, true], [3]]) {
    for (const keys of [empty, push]) {
      const run = new Run(i, false, undefined, sponsored)
      step(run, run.hill ? 150 : 90, keys)
      assert.ok(run.done && !run.won, run.stage.event)
      if (i === 2) assert.equal(run.cleared + run.wipeouts, 8)
    }
  }
})

test('a Soul Grind links into an air trick and banks only after landing', () => {
  const session = new Run(0, true)
  step(session, .4, new Set(['left', 'push']))
  step(session, .5, push)
  assert.ok(session.grind)
  session.action('jump')
  session.action('grab')
  step(session, .2, push)
  assert.deepEqual(session.combo, ['Soul Grind', 'Mute Grab'])
  assert.equal(session.multiplier, 2)
  const points = session.pending
  assert.equal(session.score, 0)
  step(session, .8, push)
  assert.equal(session.score, points)
  assert.equal(session.grinds, 1)
  assert.ok(session.boost > 0)
})

test('trick buffering rewards varied moves and discounts repeats', () => {
  const run = new Run(0, true)
  run.action('jump')
  run.action('spin')
  step(run, .2)
  run.action('spin')
  step(run, .3)
  assert.equal(run.multiplier, 1)
  assert.equal(run.combo.length, 2)
  assert.ok(run.pending < 2 * 220)
  step(run, .4)
  const single = run.score
  run.action('jump')
  run.action('spin')
  step(run, .25)
  run.action('grab')
  step(run, .55)
  assert.ok(run.score - single > single * 2)
  assert.equal(run.chain, 2)
})

test('every VHS is reachable and each emits one pickup per run', () => {
  for (const i of stages.keys()) {
    const collected = []
    const run = new Run(i, true, (type, value) => {
      if (type === 'tape') collected.push(value)
    })
    if (run.vert) {
      for (let f = 0; f < 300 && !collected.length; f++) {
        // Pump near the top of each wall to build enough air for three tricks.
        if (!run.playerAir && run.tilt > 1 && !run.pump) run.action('jump')
        if (run.playerAir && run.trickTime <= .015 && run.airTricks.length < 3) {
          run.action(['spin', 'grab', 'flip'][run.airTricks.length])
        }
        step(run, .1, push)
      }
    } else {
      step(run, [.4, .2, .5][i], new Set(['push', i === 0 ? 'right' : 'left']))
      step(run, 15, push)
    }
    assert.deepEqual(collected, [stages[i].tape])
  }
  assert.equal(new Run(0, true, undefined, true, true).silver, true)
  assert.equal(new Run(0, false, undefined, true, true).silver, false)
})

test('Venice free skate turns around at both ends and reuses rails', () => {
  const run = new Run(0, true)
  step(run, 45, push)
  assert.equal(run.direction, -1)
  const firstPass = run.grinds
  step(run, 42, push)
  assert.equal(run.direction, 1)
  assert.ok(!run.done && run.grinds > firstPass)
  const rider = new Run(0, true)
  step(rider, 1)
  rider.action('reverse')
  rider.action('reverse')
  assert.equal(rider.direction, -1)
  step(rider, .6)
  rider.action('reverse')
  assert.equal(rider.direction, 1)
})

test('the pipe is symmetric, flat at the base and vertical at each lip', () => {
  const lip = 6 + 4.5 * Math.PI / 2
  for (const side of [-1, 1]) {
    assert.equal(pipe(side * 6).y, 0)
    const edge = pipe(side * lip)
    assert.ok(Math.abs(edge.y - 4.5) < 1e-8)
    assert.equal(edge.d, side * 10.5)
    assert.ok(Math.abs(edge.tilt - side * Math.PI / 2) < 1e-8)
  }
  const run = new Run(3, true)
  step(run, 75)
  assert.ok(!run.done && Number.isFinite(run.y))
})

test('a tap starts a trick, and a held link risks the unbanked points', () => {
  const link = new Set(['push','link'])
  const run = new Run(0, true)
  run.action('flip')
  step(run, .8, link)
  assert.ok(run.manual && run.combo.includes('Backflip'))
  assert.equal(run.score,0)
  run.action('jump')
  run.action('spin')
  step(run,.8,push)
  assert.ok(run.rush && run.score > 1500)
  assert.equal(run.combo.length,0)

  // The flat section in the school is longer than a wheelie.
  const school = new Run(1, true)
  school.action('flip')
  step(school, 3.25, new Set(['link','brake']))
  assert.ok(school.hit && !school.manual)
  assert.equal(school.pending + school.score,0)
})

test('repeating one flat trick loses value and cannot supply a permanent boost', () => {
  const run = new Run(0, true)
  run.action('flip')
  step(run, .8)
  const first = run.score
  run.action('flip')
  step(run, .8)
  assert.ok(run.score > first && run.score < 2*first)
  assert.equal(run.boost,0)
})

test('a repeated jump and flip without steering fails every story challenge', () => {
  for (const i of stages.keys()) {
    const run = new Run(i)
    while (!run.done && run.time < (run.hill ? 200 : 90)) {
      run.action('jump')
      run.action('flip')
      step(run, .1, push)
    }
    assert.ok(run.done && !run.won, run.stage.event)
  }
})

test('steering responds in the first frame and reverses in under 50 ms', () => {
  const run = new Run(0, true)
  const right = new Set(['right'])
  step(run,1/60,right)
  assert.ok(run.x > .04)
  step(run, .065,right)
  assert.ok(run.vx > 8.5)
  step(run, .04,new Set(['left']))
  assert.ok(run.vx < 0)
})
