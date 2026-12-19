import { approach, clamp, gravity, angleDelta } from './motion.js'
import { parkRamps, parkRails, ground, halfLength, halfWidth, radius } from './park-layout.js'

const { abs, sign, sin, cos, PI } = Math
export function initPark(r) {
  r.d = -31
  r.speed = 7
  r.railLock = r.pawCount = 0
  r.paws = [[0, 1], [21, 18], [-16, 32], [-23, -12], [17, -29]]
    .map(([x,d]) => ({ x, d, used:false }))
}

function collect(r) {
  for (const paw of r.paws) {
    if (paw.used || Math.hypot(paw.x - r.x, paw.d - r.d) > 2.4) continue
    paw.used = true
    r.pawCount++
    r.score += 1000
    r.boost = 1.6
    r.emit('goal', 'Paw ' + r.pawCount + '/5', paw)
  }
}

function catchRail(r) {
  if (r.vy > 0 || r.y > 1.15 || r.speed < 4 || r.hit || r.railLock || r.onRamp) return
  for (const f of parkRails) {
    const x = r.x - f.x, d = r.d - f.d
    const alignment = cos(r.angle - f.angle)
    const along = x*f.sin + d*f.cos
    if (abs(alignment) < .64 || abs(x*f.cos - d*f.sin) > 1.05 ||
        abs(along) > f.length/2 || sign(alignment)*along > f.length/2 - .75) continue
    r.angle += angleDelta(r.angle, f.angle + (alignment < 0 ? PI : 0))
    r.startGrind(f, f.x + along*f.sin, f.d + along*f.cos)
    return
  }
}

function rampAt(r) {
  for (const f of parkRamps) {
    const x = r.x - f.x, d = r.d - f.d
    const v = x*f.sin + d*f.cos
    const u = abs(x*f.cos - d*f.sin)
    if (abs(v) < f.length/2 && u < f.base) {
      const slope = Math.max(2*abs(v)/f.length, (u - f.ridge)/(f.base - f.ridge))
      return { f, v, u, height:f.height * (1-slope) }
    }
  }
}

// Advance by arc length on a transition. A horizontal step near the top
// would otherwise move the skater almost a full metre vertically in one frame.
function roll(p, delta, limit) {
  const edge = limit-radius
  if (abs(p) <= edge) return p+delta
  const angle = Math.asin(clamp((abs(p)-edge)/radius)) + sign(p)*delta/radius
  return sign(p) * (edge + radius*sin(Math.min(PI/2,angle)))
}

// At the coping the wheels leave the transition. Turn in the air, then
// re-enter along the reflected heading, with a little steer into the landing.
function wallAir(r) {
  const side = abs(r.x) >= halfWidth - .05, end = abs(r.d) >= halfLength - .05
  r.x = clamp(r.x, -halfWidth, halfWidth)
  r.d = clamp(r.d, -halfLength, halfLength)
  const dx = side ? -sign(r.x)*Math.max(.25,abs(sin(r.angle))) : sin(r.angle)
  const dd = end ? -sign(r.d)*Math.max(.25,abs(cos(r.angle))) : cos(r.angle)
  const turn = angleDelta(r.angle, Math.atan2(dx,dd))
  r.wall = { start:r.angle, turn, steer:0, side, end, height:Math.max(r.y,radius) }
  r.flight = 0
  r.y = r.wall.height
  r.takeoff(clamp(5.6 + r.speed*.27, 7, 11))
  r.duration = (r.vy + Math.sqrt(r.vy**2 + 2*gravity*(r.y-radius)))/gravity
}

function rideWall(r,dt) {
  const wall = r.wall
  r.flight = Math.min(r.flight + dt,r.duration)
  const t = r.flight / r.duration
  r.y = wall.height + r.vy*r.flight - .5*gravity*r.flight**2
  r.tilt = (1 - 2*t)**3 * PI/2
  const adjust = clamp(wall.steer + r.steer*dt, -.7, .7)
  const exit = wall.start + wall.turn + adjust
  if ((!wall.side || sin(exit)*r.x < -2) && (!wall.end || cos(exit)*r.d < -3)) wall.steer = adjust
  r.angle = wall.start + (wall.turn + wall.steer)*t*t*(3-2*t)
  if (t === 1) {
    r.wall = null
    r.y = radius
    r.land()
  }
}

export function parkStep(r,dt,keys) {
  if (r.wall) return rideWall(r,dt)
  const braking = keys.has('brake')
  r.railLock = Math.max(0, r.railLock - dt)
  if (!r.grind) {
    // Tight pivots at walking speed and a broad carve at full speed.
    const turn = r.playerAir ? .95 : 2.55 - .046*r.speed
    r.angle += r.steer * dt * turn
  }
  const edge = ground(r.x,r.d)
  if (!r.playerAir) {
    if (braking) r.speed = Math.max(0,r.speed - 25*dt)
    else if (r.boost || keys.has('push')) {
      const target = r.rush ? 23 : r.boost ? 19 : 15
      r.speed = approach(r.speed, target, 2.7, dt)
    } else r.speed = Math.max(0,r.speed - dt * (1.3 + .06*r.speed))
    if (edge || r.grind) r.speed = Math.max(8, r.speed)
    if (r.buffer) {
      if (r.grind) {
        r.railLock = .45
        r.angle += r.steer*.42
      }
      r.launch(r.grind ? 7.8 : 6.8)
    }
  }
  r.buffer = Math.max(0,r.buffer - dt)
  const travel = r.speed * dt
  const dx = sin(r.angle)*travel, dd = cos(r.angle)*travel
  const aboveDeck = r.playerAir && r.y >= radius
  r.x = aboveDeck ? r.x + dx : roll(r.x,dx,halfWidth)
  r.d = aboveDeck ? r.d + dd : roll(r.d,dd,halfLength)
  collect(r)
  if (r.grind) {
    const f = r.grind
    r.slide(dt)
    if (abs((r.x-f.x)*f.sin + (r.d-f.d)*f.cos) >= f.length/2) {
      r.launch(4.6)
      r.railLock = .3
    }
    return
  }
  if (abs(r.x) >= halfWidth || abs(r.d) >= halfLength) return wallAir(r)

  const ramp = rampAt(r)
  const floor = ramp ? ramp.height : ground(r.x,r.d)
  const prevY = r.y
  if (r.playerAir) {
    r.tilt = approach(r.tilt,0,8,dt)
    r.y += r.vy*dt - .5*gravity*dt*dt
    r.vy -= gravity*dt
    catchRail(r)
    if (r.grind || r.y > floor) return
    r.y = floor
    r.land()
  } else {
    r.y = floor
    r.tilt = approach(r.tilt, Math.asin(clamp((r.y-prevY)/(travel || 1),-1,1)), 20, dt)
    if (ramp && ramp.u <= ramp.f.ridge && r.onRamp === ramp.f) {
      const delta = dx*ramp.f.sin + dd*ramp.f.cos
      if (delta && ramp.v * (ramp.v - delta) <= 0 && r.speed > 3) {
        r.y = ramp.f.height
        r.takeoff(5.75 + r.speed*.13)
        return
      }
    }
  }
  r.onRamp = ramp?.f ?? null
  catchRail(r)
}
