import { physics } from './physics.js'
import { approach, clamp, gravity, angleDelta } from './motion.js'
import { parkRamps, parkRails, ground, halfLength, halfWidth, radius } from './park-layout.js'

const { abs, sign, sin, cos, PI } = Math
export function initPark(r) {
  r.d = -31
  r.speed = 7
  r.railLock = r.pawCount = 0
  r.carve = r.railEntry = 0
  r.paws = r.free ? [] : [[0, 1], [21, 18], [-16, 32], [-23, -12], [17, -29]]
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
    const lateral = x*f.cos - d*f.sin
    if (r.free && !r.playerAir) {
      // In practice only an aligned approach to the rail's end initiates
      // a hop. Skating beside a rail keeps both feet on the ground.
      const ahead = -f.length/2 - sign(alignment)*along
      if (r.charging || abs(alignment) < .96 || ahead < 0 || ahead > .25*r.speed*abs(alignment)) continue
      const pop = Math.sqrt(2*gravity*(f.height+.07))
      const landing = lateral + sin(r.angle-f.angle)*r.speed*pop/gravity
      if (abs(landing) > .55) continue
      r.launch(pop)
      return
    }
    if (abs(alignment) < .64 || abs(lateral) > 1.05 ||
        abs(along) > f.length/2 || sign(alignment)*along > f.length/2 - .75) continue
    r.angle += angleDelta(r.angle, f.angle + (alignment < 0 ? PI : 0))
    r.railEntry = abs(r.inputX) >= .1 ? sign(r.inputX) : 0
    r.startGrind(f, f.x + along*f.sin, f.d + along*f.cos)
    return
  }
}

function rampAt(x0,d0) {
  for (const f of parkRamps) {
    const x = x0 - f.x, d = d0 - f.d
    const v = x*f.sin + d*f.cos
    const u = abs(x*f.cos - d*f.sin)
    if (abs(v) < f.length/2 && u < f.base) {
      const slope = Math.max(2*abs(v)/f.length, (u - f.ridge)/(f.base - f.ridge))
      return { f, v, u, height:f.height * (1-slope) }
    }
  }
}

export function parkHeight(x,d) {
  return rampAt(x,d)?.height ?? ground(x,d)
}

// Advance by arc length on a transition. A horizontal step near the top
// would otherwise move the skater almost a full metre vertically in one frame.
function roll(p, delta, limit) {
  const edge = limit-radius
  if (abs(p) <= edge) return p+delta
  const angle = Math.asin(clamp((abs(p)-edge)/radius)) + sign(p)*delta/radius
  return sign(p) * (edge + radius*sin(Math.min(PI/2,angle)))
}

// The quarter pipe redirects the normal component upward while carrying
// the skater along the coping. A glancing approach makes a long, low air.
function wallAir(r) {
  const side = abs(r.x) >= halfWidth, end = abs(r.d) >= halfLength
  r.x = clamp(r.x, -halfWidth, halfWidth)
  r.d = clamp(r.d, -halfLength, halfLength)
  const dx = sin(r.angle), dd = cos(r.angle)
  const normal = side && end ? 1 : abs(side ? dx : dd)
  const tangent = side && end ? 0 : side ? dd : dx
  const along = side ? 'd' : 'x'
  const pumped = r.pump > 0 || (r.charging && r.loadJump > .15)
  const transfer = r.playerAir && r.y > radius
  r.flight = 0
  r.y = Math.max(r.y,radius)
  // Clearing the coping in an existing jump carries its arc through the
  // re-entry. Only riders who actually ride up the wall get a launch.
  const lift = (r.free ? .92 : .65)*r.speed*normal
  if (!transfer) r.takeoff(clamp(lift, 2.2, 11))
  r.duration = (r.vy + Math.sqrt(r.vy**2 + 2*gravity*(r.y-radius)))/gravity
  const travel = tangent*r.speed*r.duration
  const room = (side ? halfLength : halfWidth) - sign(travel)*r[along]
  // If the path runs out, arc back along the lip without crossing the deck.
  const corner = abs(travel) >= room
  const shift = corner ? sign(travel)*Math.min(room,abs(travel)/PI) : travel
  const exit = Math.atan2(side || corner ? -dx : dx,end || corner ? -dd : dd)
  r.wall = {
    start:r.angle, turn:angleDelta(r.angle,exit), steer:0, side, end, height:r.y, vy:r.vy,
    pitch:Math.asin(normal), along, from:r[along], shift, corner, transfer,
    loss:pumped ? 0 : .03*normal*normal,
  }
}

function rideWall(r,dt) {
  const wall = r.wall
  r.flight = Math.min(r.flight + dt,r.duration)
  const t = r.flight / r.duration
  r[wall.along] = wall.from + wall.shift * (wall.corner ? sin(t*PI) : t)
  r.vy = wall.vy - gravity*r.flight
  r.y = wall.height + wall.vy*r.flight - .5*gravity*r.flight**2
  r.tilt = (wall.transfer ? -(t**3) : (1 - 2*t)**3) * wall.pitch
  const adjust = clamp(wall.steer + r.steer*dt, -.7, .7)
  const exit = wall.start + wall.turn + adjust
  const inward = r.session ? .3 : .0625
  if ((!wall.side || sin(exit)*r.x < -halfWidth*inward) &&
      (!wall.end || cos(exit)*r.d < -halfLength*inward)) wall.steer = adjust
  r.angle = wall.start + (wall.turn + wall.steer)*t*t*(3-2*t)
  if (t === 1) {
    r.wall = null
    r.y = radius
    r.speed *= 1 - wall.loss
    r.land()
  }
}

// Apply gravity only across the transition. The component along the
// coping carries through a turn, even if the rider stalls on the way up.
function transitionGravity(r,dt) {
  const side = halfWidth - abs(r.x) < halfLength - abs(r.d)
  const pos = side ? r.x : r.d
  const slope = clamp(1 - ((side ? halfWidth : halfLength) - abs(pos))/radius)
  // Use Earth gravity on wheels. Midair gravity is tuned separately
  // for short, responsive jumps.
  const pull = sign(pos)*physics.gravity*slope*dt
  const dx = sin(r.angle)*r.speed - (side ? pull : 0)
  const dd = cos(r.angle)*r.speed - (side ? 0 : pull)
  r.speed = Math.hypot(dx,dd)
  if (r.speed > .0001) r.angle += angleDelta(r.angle,Math.atan2(dx,dd))
}

export function parkStep(r,dt) {
  const facing = r.facing ?? r.angle
  move(r,dt)
  // When the wheels roll backwards at a stall, let the shoulders and
  // camera follow a short pivot. Steering below this rate is immediate.
  const maxTurn = (7 + r.speed*2)*dt
  r.facing = r.session && !r.playerAir && !r.grind
    ? facing + clamp(angleDelta(facing,r.angle),-maxTurn,maxTurn)
    : r.angle
  if (r.session) {
    let roll = 0
    if (!r.playerAir && r.y && !r.grind && !r.onRamp) {
      // Resolve the bank under both feet through a pivot, including at rest.
      const side = halfWidth - abs(r.x) < halfLength - abs(r.d)
      const normal = side ? sign(r.x)*PI/2 : r.d < 0 ? PI : 0
      const bank = Math.acos(clamp(1-r.y/radius))
      r.tilt = bank*cos(normal-r.facing)
      roll = bank*sin(normal-r.facing)*(1-clamp((r.speed-3)/5))
    }
    r.transitionRoll = approach(r.transitionRoll || 0,roll,24,dt)
  }
}

function move(r,dt) {
  if (r.wall) return rideWall(r,dt)
  const { brake:braking, push } = r
  const edge = ground(r.x,r.d)
  const turn = sign(r.inputX)
  r.railLock = Math.max(0, r.railLock - dt)
  if (!r.grind) {
    // A tap lines up a rail. Keep steering to dig into a full carve, or
    // brake for a tight cut that trades some of your forward speed.
    if (sign(r.carve) !== turn) r.carve = 0
    r.carve += turn*dt
    const pace = clamp(r.speed/8)
    const pressure = 1 - .62*pace*(1 - clamp(abs(r.carve)/.27))
    const carve = (2.55 - .046*r.speed)*pressure
    const rate = carve + (2.55 + .85*pace - carve)*braking
    // Set the re-entry angle in the air. On the steepest section the
    // skates must come down the wall before they can carve back up it.
    const grip = r.session ? .12 + .88*(1-edge/radius)**2 : 1
    r.angle += r.steer * dt * (r.playerAir ? .95 : rate*grip)
  }
  if (!r.playerAir) {
    if (r.free && r.grind) {
      r.speed = Math.max(3, r.speed - (.64 + 4.2*braking)*dt)
    } else if (braking) r.speed = Math.max(0,r.speed - (turn ? 17 : 25)*braking*dt)
    else if (r.free && edge && (!push || edge > .08)) {
      // Coast on the curved wall. Pressing through the lip is a pump.
      r.speed = Math.max(0,r.speed - Math.min(r.speed,.38)*dt)
    } else if (r.free && push) {
      // Power peaks during the middle of each stroke and falls away as
      // the feet come back together. Carving and crouching carry momentum.
      const stroke = sin(r.phase + .26)**2
      const effort = push*(1-.68*abs(r.steer))*(1-.5*r.loadJump)
      r.speed = approach(r.speed, 15, (1.8+1.8*stroke)*effort, dt)
    } else if (r.boost || push) {
      const target = r.rush ? 23 : r.boost ? 19 : 15
      r.speed = approach(r.speed, target, 2.7*(r.boost ? 1 : push), dt)
    } else {
      // Carry momentum between obstacles, then roll to a stop at low speed.
      const drag = .55 + .025*r.speed + clamp((10-r.speed)/3)
      r.speed = Math.max(0,r.speed - dt * drag)
    }
    if (r.free && edge && (!braking || r.speed > 0)) transitionGravity(r,dt)
    if (!r.free && (edge || r.grind)) r.speed = Math.max(8, r.speed)
    if (r.grind) {
      // Holding the approach direction through a catch is safe. A fresh
      // direction hops off that side. Jump still gives the full launch.
      if (abs(r.inputX) < .1) r.railEntry = 0
      if (r.buffer || (!r.charging && abs(r.inputX) > .3 && turn !== r.railEntry)) {
        r.railLock = .5
        r.angle += (r.buffer ? r.steer : turn)*.42
        r.launch(r.buffer ? 7.8 + 2*r.jumpStrength : 3.8)
      }
    } else if (r.buffer) r.launch(6.8 + 2*r.jumpStrength)
  }
  r.buffer = Math.max(0,r.buffer - dt)
  const travel = r.speed * dt
  const dx = sin(r.angle)*travel, dd = cos(r.angle)*travel
  const aboveDeck = r.playerAir && r.y >= radius
  r.x = aboveDeck ? r.x + dx : roll(r.x,dx,halfWidth)
  r.d = aboveDeck ? r.d + dd : roll(r.d,dd,halfLength)
  if (!r.free) collect(r)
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

  const ramp = rampAt(r.x,r.d)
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
      const f = ramp.f
      const delta = dx*f.sin + dd*f.cos
      const across = abs(delta)/dt
      if (delta && ramp.v * (ramp.v - delta) <= 0 && across > 3) {
        // Only speed across the ridge carries upward. A faster approach or
        // steeper face adds height, with a small extension from the legs.
        const slope = 2*f.height/f.length
        const lift = across*slope/Math.hypot(1,slope)
        r.y = f.height
        r.takeoff(Math.min(10.5,lift + Math.min(3.25,across*.24)))
        return
      }
    }
  }
  r.onRamp = ramp?.f ?? null
  catchRail(r)
}
