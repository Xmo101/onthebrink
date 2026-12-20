import { approach, clamp } from './motion.js'
import { physics, drive, turnRate } from './physics.js'
import { halfWidth } from './hill-layout.js'

const { abs, sin, cos, atan } = Math
const curb = .45   // tallest edge the skates roll up without a jump

export function initHill(r, course) {
  r.course = course
  r.d = 2
  // Venice starts mid-descent. Carry enough speed for a well-timed
  // first kicker to connect to the ledge. Campus retains its race start.
  r.speed = r.index === 1 ? 4 : 17
  r.gravity = physics.gravity
  r.railLock = r.railT = r.lean = r.leanRate = r.wobble = 0
  r.through = null
  r.base = course.baseAt(r.d)
  r.grade = course.gradeAt(r.d)
  r.sprint = {}
  r.gapCount = 0
  r.crossing = null
  for (const zone of course.gaps) zone.used = false
}

function crash(r, cause) {
  r.rush = r.boost = r.wobble = r.lean = r.leanRate = 0
  r.hit = .95
  r.speed = Math.min(r.speed, 4.2)
  r.wipeouts++
  r.lastLanding = -10
  r.clearCombo()
  r.grind = null
  r.emit('hit', cause)
}

function catchRail(r) {
  if (r.vy > 0 || r.speed < 5 || r.hit || r.railLock || r.onRamp) return
  for (const f of r.course.rails) {
    const x = r.x - f.x0, d = r.d - f.d0
    const along = x * f.sin + d * f.cos, off = x * f.cos - d * f.sin
    if (along < 0 || along > f.length - 1 || abs(off) > 1.1) continue
    const line = cos(r.angle - f.angle)
    if (line < .6) continue
    const height = f.h0 + (f.h1 - f.h0) * along / f.length
    if (r.y > height + .6 || r.y < height - 1.05) continue
    f.height = height
    r.railT = along
    // Only the speed along the rail carries on. Coming in off-centre or
    // across it starts the grind leaning.
    r.lean = off * .25
    r.leanRate = r.speed * sin(r.angle - f.angle) * .1
    r.speed *= line
    r.angle = f.angle
    r.startGrind(f, f.x0 + along * f.sin, f.d0 + along * f.cos)
    return
  }
}

export function hillStep(r, dt, keys) {
  const p = physics, g = p.gravity
  const { surface, gradeAt, baseAt } = r.course
  const braking = keys.has('brake')
  const pushing = keys.has('push') && !braking
  r.railLock = Math.max(0, r.railLock - dt)
  const grade = r.grade = gradeAt(r.d)
  // What the rider puts in: a Soul Rush or a landed trick is a burst of power.
  const power = braking || r.hit > .36 ? 0 : r.rush > 0 ? p.rushPower : r.boost > 0 ? p.burstPower :
    pushing ? p.sprintPower*r.push : r.speed < p.cruiseSpeed ? p.cruisePower : 0

  if (r.grind) {
    const f = r.grind, slope = (f.h1 - f.h0) / f.length - grade * f.cos
    r.speed = Math.max(0, r.speed + drive(r.speed, { area: p.tuck, slope, rolling: p.railFriction }) * dt)
    r.railT += r.speed * dt
    r.x = f.x0 + r.railT * f.sin
    r.d = f.d0 + r.railT * f.cos
    r.y = f.h0 + (f.h1 - f.h0) * clamp(r.railT / f.length)
    r.tilt = approach(r.tilt, atan(slope), 14, dt)
    r.slide(dt)
    // Balance is an inverted pendulum. Reflexes hold a small lean and
    // steering adds to it or fights it.
    const sway = .3 * sin(r.time * 7.3) + .2 * sin(r.time * 12.1)
    const reflex = clamp(-14 * r.lean - 5 * r.leanRate, -p.reflex, p.reflex)
    r.leanRate += (g / p.balance * sin(r.lean) + reflex + 3 * r.steer + sway) * dt
    r.lean += r.leanRate * dt
    if (abs(r.lean) > p.fall) {
      crash(r, { type: 'rail' })
      r.playerAir = true
      r.vy = 0
    } else if (r.buffer) {
      r.railLock = .45
      r.angle = clamp(r.angle + r.steer * .42, -1.2, 1.2)
      r.launch(p.jump + 1.15*r.jumpStrength + Math.max(0, r.speed * (f.h1 - f.h0) / f.length))
    } else if (r.railT >= f.length || r.speed < 1.5) {
      r.railLock = .3
      r.launch(2.2)
    }
  } else {
    const dx0 = sin(r.angle), dd0 = cos(r.angle)
    const here = surface(r.x, r.d)
    const rise = here.sx * dx0 + here.sd * dd0
    if (!r.playerAir) {
      // Grip sets the tightest arc for the speed. Braking into the turn
      // breaks the wheels loose for a tighter, slower slide.
      const sliding = braking && abs(r.steer) > .3 && r.speed > 4
      const rate = r.steer * turnRate(r.speed, p.carve * (sliding ? 1.7 : 1) * (r.hit > .45 ? .4 : 1))
      r.angle = clamp(r.angle + rate * dt, -1.2, 1.2)
      if (!r.inputX) r.angle = approach(r.angle, 0, 1.2, dt)
      r.lean = approach(r.lean, Math.atan2(r.speed * rate, g), 10, dt)
      // Tucked in behind another skater there is less air to push.
      const area = (braking || r.hit > .36 ? p.upright : power ? p.stride : p.tuck) * (1 - .3 * r.draft)
      r.speed = Math.max(0, r.speed + dt * drive(r.speed, {
        power, area, slope: rise - grade * dd0, strong: pushing || r.boost > 0 || r.rush > 0,
        braking: r.brake * (p.brake + (sliding ? p.slide : 0)),
      }))
      // Fast and upright, the skates start to hunt. A tuck calms it.
      const over = Math.max(0, r.speed - p.wobble) / 3 * (power || braking ? 1 : 0)
      r.wobble = clamp(r.wobble + (over - .5) * 2 * dt, 0, 1)
      if (r.wobble >= 1) crash(r, { type: 'wobble' })
      else if (r.wobble) r.lean += .1 * r.wobble * sin(r.time * 25)
    } else {
      r.angle = clamp(r.angle + r.steer * dt * .5, -1.2, 1.2)
      r.lean = approach(r.lean, 0, 6, dt)
      r.speed = Math.max(0, r.speed + dt * drive(r.speed, { area: .4, slope: -grade * dd0, rolling: 0 }))
    }
    const dx = sin(r.angle), dd = cos(r.angle)
    const travel = r.speed * dt
    let nx = r.x + dx * travel, nd = r.d + dd * travel
    if (abs(nx) > halfWidth) {
      // The edge of the course is a wall to scrape along.
      nx = clamp(nx, -halfWidth, halfWidth)
      r.angle *= .8
      if (!r.playerAir) r.speed *= 1 - .6 * dt
    }
    let next = surface(nx, nd)
    const o = r.through
    if (o && (nx < o.x0 || nx > o.x1 || nd < o.d0 || nd > o.d1) && next.h - r.y <= curb) r.through = null
    if (r.through) {
      // After a crash, stumble out of whatever was hit by its nearest open side.
      let side = r.x - o.x0 < o.x1 - r.x ? o.x0 - .3 : o.x1 + .3
      if (abs(side) > halfWidth) side = side < 0 ? o.x1 + .3 : o.x0 - .3
      nx = clamp(r.x + Math.sign(side - r.x) * 12 * dt, -halfWidth, halfWidth)
      next = { ...surface(nx, nd), h: r.y }
    } else if (next.h - r.y > curb) {
      const beside = surface(r.x, nd)
      if (beside.h - r.y <= curb) {
        // A glancing hit scrapes along the wall and costs the sideways speed.
        nx = r.x
        next = beside
        if (!r.playerAir) r.speed *= 1 - .5 * abs(dx) * dt * 20
        r.angle *= .5
      } else if (here.pit) {
        // Into the far bank of the canal: fished out on the other side.
        crash(r, { type: 'gap' })
        r.playerAir = false
        r.vy = r.y = 0
        nx = r.x
        nd = here.pit.exit
        next = surface(nx, nd)
      } else {
        // Head-on. On the ground the rider stumbles through. In the air
        // they stop dead and drop.
        if (r.hit <= 0) crash(r, next.pad || { type: 'wall' })
        if (!r.playerAir) r.through = next.pad || beside.pad
        else r.speed = 0
        nx = r.x
        nd = r.d
        next = { ...here, h: r.playerAir ? here.h : r.y }
      }
    }
    r.x = clamp(nx, -halfWidth, halfWidth)
    r.d = nd
    const climb = r.speed * rise
    if (r.playerAir) {
      r.tilt = approach(r.tilt, -atan(grade) * .5, 6, dt)
      r.y += r.vy * dt - .5 * g * dt * dt
      r.vy -= g * dt
      catchRail(r)
      if (!r.grind && r.y <= next.h) {
        // Only the part of the velocity square to the surface is an impact.
        // The rest carries on, so a landing ramp turns a drop into speed.
        const slope = next.sx * dx + next.sd * dd
        const impact = -(r.vy - r.speed * slope) / Math.hypot(1, slope)
        r.speed = Math.max(0, (r.speed + r.vy * slope) / Math.hypot(1, slope))
        r.y = next.h
        if (impact > p.slam && !next.pit) {
          crash(r, { type: 'slam' })
          r.playerAir = false
          r.vy = 0
        } else r.land()
      }
    } else {
      r.tilt = approach(r.tilt, atan(rise - grade * dd), 16, dt)
      if (r.buffer) r.launch(p.jump + 1.15*r.jumpStrength + Math.max(0, climb))
      else if (r.y - next.h > Math.max(curb, travel * 1.3)) {
        // The ground fell away. Whatever the slope was doing to the rider
        // carries on as upward speed, and a timed pump adds a pop.
        if (r.onRamp) r.takeoff(Math.max(0, climb))
        else r.launch(Math.max(0, climb))
      } else {
        r.y = next.h
        r.onRamp = next.pad?.kind === 'ramp' ? next.pad : null
        catchRail(r)
      }
    }
    if (!r.playerAir && next.pit && !r.through) {
      // Short of the far bank: fished out on the other side, well behind.
      crash(r, { type: 'gap' })
      r.d = next.pit.exit
      r.y = 0
    }
  }
  // Gaps: enter one off the ground and stay off it to the far side.
  const flying = r.playerAir || !!r.grind
  if (r.crossing) {
    const zone = r.crossing
    if (!flying || r.hit) r.crossing = null
    else if (r.d >= zone.d1) {
      zone.used = true
      r.crossing = null
      r.gapCount++
      r.addMove(zone.name, zone.points)
      r.emit('trick')
    }
  } else if (flying && !r.hit) {
    r.crossing = r.course.gaps.find(zone => !zone.used && r.d >= zone.d0 - .6 && r.d < zone.d0 + .6 && r.x >= zone.x0 && r.x <= zone.x1) || null
  }
  r.buffer = Math.max(0, r.buffer - dt)
  r.base = baseAt(r.d)
  if (r.d >= r.stage.length) r.finish ??= r.time
  if (r.rivals.length) moveRivals(r, dt)
}

// Speed a sprinting skater settles at on a grade, from the same force model.
function sprintSpeed(r, grade) {
  const key = Math.round(grade * 100)
  if (r.sprint[key]) return r.sprint[key]
  let v = 5
  for (let i = 0; i < 4000; i++) v += .05 * drive(v, { power: physics.sprintPower, area: physics.stride, slope: -grade })
  return r.sprint[key] = v
}

// The X-Bladz racers hold a line down the course and ride whatever is on it.
function moveRivals(r, dt) {
  const { surface, gradeAt, lines } = r.course, g = physics.gravity
  r.drafting = false
  for (const [i, o] of r.rivals.entries()) {
    const lane = i + 1
    let s = o.segment || 0
    while (lines[s + 1] && o.d >= lines[s + 1][0]) s++
    o.segment = s
    const a = lines[s], b = lines[s + 1]
    const t = b ? clamp((o.d - a[0]) / (b[0] - a[0])) : 0
    const across = b ? b[lane] - a[lane] : 0
    o.x = a[lane] + across * t * t * (3 - 2 * t)
    o.steer = b ? across * 6 * t * (1 - t) / (b[0] - a[0]) * 2.3 : 0
    // Each racer skates a little under a clean sprint, and eases off or
    // digs in to keep the race close until the last stretch.
    const lead = o.d - r.d, left = r.stage.length - o.d
    const assist = clamp((left - 60) / 80) * clamp(-.1 * lead, -1.6, 1.6)
    const pace = sprintSpeed(r, gradeAt(o.d)) * (i ? .775 : .79) + assist
    o.speed = o.finish ? approach(o.speed, 0, 2, dt) : approach(o.speed, pace, 1.1, dt)
    o.phase += dt * (5.8 + o.speed * .22)
    const before = surface(o.x, o.d)
    o.d += o.speed * dt
    if (o.d >= r.stage.length) o.finish ??= r.time
    const ground = surface(o.x, o.d)
    if (o.playerAir) {
      o.y += o.vy * dt - .5 * g * dt * dt
      o.vy -= g * dt
      if (o.y <= ground.h) { o.y = ground.h; o.playerAir = false }
    } else if (o.y - ground.h > curb) {
      o.playerAir = true
      // They pump every kicker they ride.
      o.vy = before.sd > 0 ? o.speed * before.sd + 3 : 0
    } else o.y = ground.h
    o.onRamp = !o.playerAir && ground.pad?.kind === 'ramp'
    const gap = o.d - r.d
    if (!o.finish && !r.hit && gap > 1.25 && gap < 12 && abs(o.x - r.x) < 1.65) r.drafting = true
  }
  // Carry the tow through the pass, and chime once per slipstream.
  r.draft = r.hit ? 0 : clamp(r.draft + dt * (r.drafting ? 2.2 : -1.1))
  if (r.draft === 1 && !r.draftCharged) {
    r.draftCharged = true
    r.emit('draft')
  }
  if (r.draft < .2) r.draftCharged = false
}
