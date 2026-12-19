import { approach, clamp } from './motion.js'

// [metres down the course, red helmet's line, gold helmet's line].
// Give the two skaters different answers to each obstacle so the player
// can see both the safe way through and a faster trick line.
const school = [
  [0, -3.2, 3.2], [14, -1.7, 3.6], [33, -.4, 3.6], [50, -1.1, 2.9],
  [68, -3.5, 3.6], [82, -3.5, 3.6], [104, 0, 2.7], [126, 0, 2.9],
  [147, -2.5, 2.1], [162, -1.4, 3.7], [184, -1.4, 3.7],
  [201, -3.5, 1.7], [226, -3.5, .5], [246, -3.6, 2.3], [260, -3.6, 2.4],
  [284, -3.1, 0], [306, -2.8, 0], [319, -3.7, 3.6], [333, -3.6, 3.6],
  [364, -.7, 2.9], [394, -1.4, 2.8], [408, -1.4, 3.7],
  [432, -3.6, 3.4], [451, -3.4, 3.4], [462, -3.4, 2.5],
  [485, 0, 4], [499, 0, 4], [524, -1.3, 1.3], [550, -4, 4],
]
const canyon = [
  [0, -3.2, 3.2], [24, -2.35, 3.65], [49, -2.35, 3.65], [60, -2.4, 3],
  [90, -3.6, .5], [110, -3.6, 1], [126, -2, 3.8], [170, -1.4, 3.8],
  [204, -3.7, 2.2], [222, -3.8, 2.2], [245, -2.2, 1.3],
  [261, -.4, 3.7], [281, -.4, 3.7], [296, -.4, 4.8], [327, -.4, 3],
  [343, -2.65, 3.2], [362, -2.65, 3.2], [386, -.8, 3.5],
  [405, -3.6, 3.3], [431, -3.6, 2.5], [460, 0, 3.8], [481, 0, 3.8],
  [512, -2.4, 4.5], [544, -3.6, 2.1], [565, -3.6, 2.1],
]

function followLine(r, line, lane) {
  let i = r.segment || 0
  while (line[i+1] && r.d >= line[i+1][0]) i++
  r.segment = i
  const a = line[i], b = line[i+1]
  if (!b) {
    r.x = a[lane]
    r.steer = 0
    return
  }
  const t = Math.max(0, r.d - a[0]) / (b[0] - a[0])
  const dx = b[lane] - a[lane]
  r.x = a[lane] + dx * t*t * (3 - 2*t)
  r.steer = dx * 6*t * (1-t) / (b[0] - a[0]) * 2.3
}

// Decide which obstacles each skater takes once, at the entrance of each
// feature. Drifting sideways in the air mustn't cut a jump short.
function route(features, line, lane) {
  return features.filter(f => {
    const entry = { d: f.d }
    followLine(entry, line, lane)
    return f.type !== 'tape' && Math.abs(entry.x - f.x) <= f.width / 2 + .25
  })
}

function ride(r) {
  r.y = 0
  r.grind = r.onRamp = false
  for (const f of r.route) {
    if (f.d > r.d + 8) break
    const d = r.d - f.d
    if (d > f.length + 24) continue
    if (f.type === 'ramp' && d >= 0) {
      if (d <= f.length) {
        r.onRamp = true
        r.y = f.height * d / f.length
      } else {
        const t = (d - f.length) / 21
        r.y = Math.max(r.y, f.height + 7.7*t - 9*t*t)
      }
    } else if (f.type === 'rail' && d >= -3 && d < f.length + 8) {
      r.grind = d >= 0 && d <= f.length
      const t = (d - f.length) / 16
      if (d < 0) r.y = Math.max(r.y, f.height * (1 - d*d/9))
      else r.y = r.grind ? f.height : Math.max(0, f.height + 3*t - 9*t*t)
    } else if (f.type === 'hurdle' || f.type === 'gravel') {
      r.y = Math.max(r.y, 1.45 * (1 - ((d - f.length/2) / 8) ** 2))
    }
  }
  r.playerAir = r.y > 0 && !r.grind && !r.onRamp
}

function pace(run, r, gold) {
  const d = r.d
  let speed = run.index === 1 ? 19 : 22
  // Red attacks the start, gold counters off the first rail. Each takes
  // one bad landing mid-run and makes a second push before the sprint.
  if (gold) {
    if (d > 28 && d < 95) speed += 3.1
    if (d > 183 && d < 198) speed -= 5
    if (d > 390 && d < 445) speed += 2.2
  } else {
    if (d < 45) speed += 3.8
    if (d > 267 && d < 281) speed -= 5.5
    if (d > 308 && d < 365) speed += 2.3
  }
  // Keep the pack in reach early, then settle the sprint on merit alone.
  const left = run.stage.length - d
  if (left < 80) speed -= gold ? 1.15 : .55
  const assist = clamp((left - 65) / 60)
  // Gold holds a steadier pace at school. Red stays in drafting range
  // after an early wipeout, but repeated misses cost time against gold.
  const lead = d - run.d
  const slowdown = gold && run.index === 1 ? 1.1 + clamp((lead - 23) * .45, 0, 6.3) : 7.4
  return speed + assist * clamp(-.42 * lead, -slowdown, 4.4)
}

export function moveRivals(run, dt) {
  const line = run.index === 1 ? school : canyon
  run.drafting = false
  for (const [i, r] of run.rivals.entries()) {
    r.route ??= route(run.features, line, i + 1)
    // Roll off to the sides and stop short of the gym doors.
    r.speed = r.finish ? approach(r.speed, 0, 2, dt) : approach(r.speed, pace(run, r, i === 1), 3.8, dt)
    r.phase += dt * (5.8 + r.speed * .22)
    r.d += r.speed * dt
    if (r.d >= run.stage.length) r.finish ??= run.time
    followLine(r, line, i + 1)
    ride(r)
    const gap = r.d - run.d
    if (!r.finish && !run.hit && gap > 1.25 && gap < 12 && Math.abs(r.x - run.x) < 1.65) run.drafting = true
  }

  // Carry the tow through the pass. Re-arm the chime only after leaving
  // the slipstream so grazing its edge can't fire it on every frame.
  run.draft = run.hit ? 0 : clamp(run.draft + dt * (run.drafting ? 2.2 : -1.1))
  if (run.draft === 1 && !run.draftCharged) {
    run.draftCharged = true
    run.emit('draft')
  }
  if (run.draft < .2) run.draftCharged = false
}
