import { course, chapter, park } from './courses.js'
import { moveRivals } from './race.js'
import { initPark, parkStep } from './park.js'
import { initHill, hillStep } from './hill.js'
import { sundown, campus } from './hill-layout.js'
import { clamp, approach, gravity, balanceTime } from './motion.js'
import { physics } from './physics.js'
export { clamp } from './motion.js'

const radius = 4.5, flat = 6, lip = flat + Math.PI * radius / 2
const styles = { spin:'Royale', grab:'Mizou', flip:'Makio' }
const calls = [['spin'], ['grab'], ['flip'], ['spin','grab'], ['flip','spin'], ['grab','flip']]
const tricks = {
  spin: ['360 Spin', 220, 'Spin'],
  grab: ['Mute Grab', 180, 'Mute'],
  leftGrab: ['Stale Grab', 260, 'Stale'],
  rightGrab: ['Rocket Air', 260, 'Rocket'],
  flip: ['Backflip', 320, 'Flip'],
}

// Signed arc length keeps velocity continuous along the pipe transitions.
export function pipe(s) {
  const angle = Math.max(0, Math.abs(s) - flat) / radius
  return {
    tilt: Math.sign(s) * angle,
    y: radius * (1 - Math.cos(angle)),
    d: Math.sign(s) * (Math.min(flat, Math.abs(s)) + radius * Math.sin(angle)),
  }
}

export class Run {
  constructor(index, free = false, emit = () => {}, sponsored = false, silver = false) {
    this.index = index
    this.sponsored = sponsored && !free
    this.park = index === 4
    // The downhill is its own time trial and the first chapter of the story.
    this.trial = index === 5
    // The first two chapters of the story are downhills too.
    this.hill = this.trial || (index < 2 && !free)
    const downhill = index === 1 ? campus : sundown
    this.stage = this.park ? park : this.trial ? sundown.stage : chapter(index, this.sponsored)
    if (this.hill && !this.trial) this.stage = { ...this.stage, length: downhill.stage.length }
    this.free = free
    this.silver = free && silver
    this.vert = index === 3
    this.cruise = index === 0 && free
    this.features = this.hill ? [] : course(index)
    this.emit = emit
    this.x = this.y = this.d = this.speed = this.vx = this.vy = 0
    this.score = this.time = this.phase = this.steer = 0
    this.hit = this.boost = this.impact = this.tilt = 0
    this.push = this.brake = this.jumpStrength = this.loadJump = 0
    this.charging = false
    this.session = this.park && this.free
    this.takeoffSpeed = this.impactSpeed = this.rollDirection = 0
    this.rival = { d: -1.2, x: -3.2, speed: 0, y: 0, phase: 2 }
    this.rivals = index === 1 || index === 2 ? [this.rival, { d:-2.6, x:3.2, speed:0, y:0, phase:1 }] : []
    this.drafting = false
    this.draft = this.rush = this.manual = this.switchTime = this.angle = 0
    this.callCount = 0
    this.s = this.flight = this.pump = this.buffer = this.turn = 0
    this.direction = 1
    this.playerAir = this.tape = false
    this.clearCombo()
    this.grind = this.onRamp = null
    this.done = this.won = false
    this.bestCombo = this.grinds = this.cleared = this.wipeouts = 0
    this.lastLanding = -10
    this.chain = this.repeat = 0
    this.previous = ''
    if (this.vert) {
      // The halfpipe runs on the force model. A run starts by dropping in.
      this.gravity = physics.gravity
      this.crouch = this.load = 1
      this.s = -lip
      const start = pipe(this.s)
      this.d = start.d
      this.y = start.y
      this.tilt = start.tilt
    }
    if (this.park) initPark(this)
    if (this.hill) initHill(this, downhill)
  }

  // Only save stable ground starts. Restoring a line resets the live
  // attempt, never the records, other modes or a timed challenge.
  sessionMarker() {
    if (!this.free || !this.park || this.wall || this.grind || this.playerAir ||
        this.onRamp || this.y > 0 || this.hit) return null
    return { x:this.x, d:this.d, angle:this.angle, speed:this.speed, phase:this.phase }
  }

  restoreMarker(mark) {
    if (!this.free || !this.park || !mark) return
    const { x,d,angle,speed,phase } = mark
    Object.assign(this,{ x,d,angle,speed,phase })
  }

  get place() {
    return 1 + this.rivals.filter(other => this.finish === undefined
      ? other.d > this.d : other.finish <= this.finish).length
  }

  get call() { return calls[this.callCount % calls.length] }

  clearCombo() {
    this.combo = []
    this.airTricks = []
    this.raw = this.pending = this.trickTime = this.manual = 0
    this.pose = this.rotation = this.style = ''
    this.rotationDuration = this.queueTime = this.lineRails = this.links = 0
    this.queued = null
    this.grip = null
    this.multiplier = 1
    this.perfect = this.offRamp = false
  }

  addMove(name, value) {
    this.raw += this.combo.includes(name) ? Math.round(value * .35) : value
    this.combo.push(name)
    this.multiplier = Math.min(8, new Set(this.combo).size)
    this.pending = Math.floor(this.raw) * this.multiplier
  }

  bank() {
    if (this.pending) {
      const signature = this.combo.join('|')
      this.repeat = this.previous === signature ? Math.min(3, this.repeat + 1) : 0
      this.previous = signature
      const linked = !this.repeat && this.time - this.lastLanding < 3.25
      this.chain = linked ? Math.min(5,this.chain + 1) : 1
      const points = Math.round(this.pending * (1 + .1 * (this.chain-1)) / (1 + this.repeat))
      this.score += points
      this.lastLanding = this.time
      this.bestCombo = Math.max(this.bestCombo, points)
      this.grinds += this.lineRails
      const varied = this.multiplier >= 2
      const feature = this.lineRails || this.offRamp
      if (!this.vert && !this.session && (feature || (varied && !this.repeat))) {
        this.boost = feature && varied ? 2 : 1.15
        if ((this.multiplier >= 3 && feature && !this.repeat) || (this.links && varied)) {
          this.rush = 1.25
          this.emit('rush')
        }
      }
      const name = this.links ? 'Soul Line' : this.lineRails ? 'Pup ’n’ Grind' :
        this.perfect ? 'Perfect Air' : this.combo[0] === '360 Spin' ? 'Nunya 360' : 'Silver Streak'
      const description = this.session ? this.combo.slice(-2).join(' / ') :
        this.repeat ? 'Repeat' : this.multiplier >= 3 ? name : this.combo.join(' + ')
      this.emit('bank', points, description)
      if (this.vert && new Set(this.airTricks).size >= 3 && !this.tape) this.getTape()
    }
    this.clearCombo()
  }

  getTape() {
    this.tape = true
    this.emit('tape',this.stage.tape)
  }

  launch(velocity) {
    this.takeoffSpeed = velocity
    this.charging = false
    this.loadJump = this.jumpStrength = 0
    this.playerAir = true
    this.grip = null
    this.airTricks = []
    this.vy = velocity
    this.onRamp = this.grind = null
    this.style = ''
    this.buffer = this.manual = this.pump = 0
    this.emit('jump')
  }

  takeoff(velocity) {
    // Holding a crouch through the lip works too, but a timed release
    // near the top gives a stronger extension.
    if (this.charging && this.loadJump > .15 && !this.pump) this.pump = .25
    this.offRamp = true
    if (this.pump > .4) {
      this.perfect = true
      this.addMove('Perfect Pump', 180)
      this.emit('perfect')
      velocity += 2.25
    } else if (this.pump > 0) velocity += 1
    this.launch(velocity)
  }

  startGrind(f, x = f.x, d = this.d) {
    // Lock the physics to the rail immediately. The camera and feet ease in.
    this.catchOffset = { x:this.x-x, y:this.y-f.height, d:this.d-d, time:this.time }
    this.x = x
    this.d = d
    this.grind = f
    this.lineRails++
    this.y = f.height
    this.vy = this.trickTime = this.manual = this.switchTime = 0
    this.playerAir = false
    this.pose = this.rotation = ''
    this.style = 'Soul Grind'
    this.addMove(this.style, 100)
    this.emit('grind')
  }

  slide(dt) {
    this.raw += 245 * dt
    this.pending = Math.floor(this.raw) * this.multiplier
  }

  land() {
    if (this.vert && !this.free) {
      if (this.call.every(key => this.airTricks.includes(key))) {
        this.callCount++
        this.addMove('Crew Call', 260)
        this.emit('goal', 'Crew call')
      }
    }
    this.playerAir = false
    this.impactSpeed = Math.abs(this.vy) || this.takeoffSpeed
    this.impact = 1
    this.vy = this.trickTime = 0
    this.pose = this.rotation = ''
    if (this.linking && !this.vert && this.pending && this.speed > 3) {
      this.manual = balanceTime
      this.links++
      this.addMove('Wheelie', 100)
      this.emit('link')
    } else this.bank()
    this.emit('land')
  }

  reverse() {
    if (!this.cruise || this.turn || this.playerAir || this.grind || this.onRamp) return
    this.direction *= -1
    this.turn = .52
    this.speed = 0
    this.boost = 0
    this.vx = 0
    for (const f of this.features) {
      if (f.type !== 'tape' && (this.d < f.d || this.d > f.d + f.length)) f.used = false
    }
    this.emit('move')
  }

  // Physical buttons track the crouch from press to release. Discrete
  // actions remain available for simulation, remapping, and replay.
  press(key) {
    if (this.done || this.turn || this.hit > .5) return
    if (key === 'jump' && !this.vert && !this.playerAir) {
      this.charging = true
      this.loadJump = 0
      return
    }
    this.action(key)
  }

  release(key) {
    if (key !== 'jump' || !this.charging) return
    this.charging = false
    this.jumpStrength = this.loadJump
    this.loadJump = 0
    if (!this.playerAir) this.action('jump')
  }

  action(key) {
    if (this.done || this.hit > .5 || this.turn) return
    if (key === 'reverse') return this.reverse()
    if (key === 'jump') {
      if (this.vert || this.onRamp || (this.park && !this.playerAir && this.y > .05 && !this.grind)) {
        this.pump = .72
        this.emit('pump')
      } else this.buffer = .15
      return
    }
    if (!tricks[key]) return
    if (this.charging) {
      this.queued = key
      this.queueTime = .5
      return
    }
    if (this.grind && !this.buffer) {
      const style = styles[key]
      if (!this.switchTime && style !== this.style) {
        this.style = style
        this.switchTime = .27
        this.addMove(style, 210)
        this.emit('switch')
      }
      return
    }
    // In free skating a grab can be held through a rotation, or released
    // while the hips are still turning. The angular clock is independent.
    const reach = this.session && key === 'grab'
    const rotating = this.trickTime > .001 && this.rotation !== 'grab'
    if (reach && this.grip) return
    if (!this.playerAir || (this.session ? rotating && !reach : this.trickTime>.001)) {
      if (!this.vert && !this.playerAir && !this.onRamp) this.buffer = .15
      this.queued = key
      this.queueTime = .42
      return
    }
    // Spots on the force model bring their own gravity.
    const g = this.gravity || gravity
    const remaining = this.vert || this.wall
      ? this.duration - this.flight
      : (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 + 2 * g * this.y))) / g
    if (remaining < (this.session && !reach ? .32 : .13)) return
    let move = key
    if (key === 'grab' && Math.abs(this.steer) > .35) move = this.steer < 0 ? 'leftGrab' : 'rightGrab'
    const [name, points, pose] = tricks[move]
    this.airTricks.push(key)
    if (reach) this.grip = { pose, start:this.time }
    if (!reach || !rotating) {
      this.pose = pose
      this.rotation = key
      this.rollDirection = this.inputX < -.15 ? -1 : 1
      const duration = key === 'grab' ? .29 : this.session ? (key==='flip' ? .59 : .54) : .365
      this.trickTime = this.rotationDuration = Math.min(remaining,duration)
    }
    this.addMove(name, points)
    this.emit('trick')
  }

  step(dt, keys, axes) {
    if (this.done) return
    this.time += dt
    this.push = keys.has('push') ? (axes?.push ?? 1) : 0
    this.brake = keys.has('brake') ? (axes?.brake ?? 1) : 0
    this.inputX = axes?.steer ?? (Number(keys.has('right')) - Number(keys.has('left')))
    this.steer = approach(this.steer, this.inputX, 30, dt)
    if (this.charging) {
      if (this.hit || this.playerAir) {
        this.charging = false
        this.loadJump = 0
      } else {
        this.loadJump = Math.min(1,this.loadJump + dt/.42)
        if (this.queued && this.queueTime) this.queueTime = .5
      }
    }
    this.switchTime = Math.max(0, this.switchTime - dt)
    this.rush = Math.max(0, this.rush - dt)
    this.linking = keys.has('link')
    if (this.manual) {
      this.manual -= dt
      if ((!this.linking && !this.buffer) || this.speed < 2) this.bank()
      else if (this.manual <= 0) {
        this.clearCombo()
        this.speed *= .52
        this.hit = .63
        this.chain = this.boost = this.rush = 0
        this.emit('break')
      }
    }
    this.hit = Math.max(0, this.hit - dt)
    this.boost = Math.max(0, this.boost - dt)
    this.impact = Math.max(0, this.impact - 4 * dt)
    this.pump = Math.max(0, this.pump - dt)
    this.trickTime = Math.max(0, this.trickTime - dt)
    if (this.grip && (!this.playerAir || (!keys.has('grab') && this.time-this.grip.start>.28))) this.grip=null
    if (this.session && !this.trickTime && !this.grip) this.pose = ''
    this.queueTime = Math.max(0, this.queueTime - dt)
    if (this.queued && this.queueTime && this.playerAir && !this.trickTime) {
      this.action(this.queued)
      this.queued = null
    }
    this.phase += dt * (5.45 + Math.min(this.speed,19) * .19)
    if (this.park) parkStep(this, dt)
    else if (this.hill) hillStep(this, dt, keys)
    else if (this.vert) this.vertStep(dt, keys)
    else this.streetStep(dt, keys)

    if (this.vert || this.park) {
      if (this.free || this.time < this.stage.seconds || this.playerAir) return
    } else if (this.cruise) {
      if ((this.d >= this.stage.length && this.direction > 0) || (this.d <= 0 && this.direction < 0)) this.reverse()
      return
    } else if (this.d < this.stage.length || this.playerAir) return
    this.bank()
    this.done = true
    this.won = this.free || this.metGoal()
  }

  metGoal() {
    switch (this.index) {
      case 0: return this.grinds >= 2 && this.score >= this.stage.target && (this.finish ?? this.time) <= this.stage.limit
      case 1: return this.place === 1
      case 2: return this.sponsored ? this.finish <= this.stage.limit : this.cleared >= this.stage.target
      case 3: return this.callCount >= 4 && this.score >= this.stage.target
      case 4: return this.pawCount === this.paws.length && this.score >= this.stage.target
      case 5: return this.finish <= this.stage.limit
    }
  }

  streetStep(dt, keys) {
    if (this.turn) {
      this.turn = Math.max(0, this.turn - dt)
      return
    }
    const downhill = this.index === 2
    let target = this.brake ? 13.2 - this.brake*(this.cruise ? 13.2 : 5.2) : 13.2+4.3*this.push
    if (downhill) target += 3.4
    if (!keys.has('brake')) {
      target += 3.5 * this.draft
      if (this.boost > 0) target = downhill ? 25 : 22
      if (this.rush > 0) target = downhill ? 28 : 25
    }
    if (this.hit > .36) target = 6
    if (this.grind || this.onRamp) target = Math.max(11, target)
    this.speed = approach(this.speed, target, this.time < 1 ? 3.2 : 2.15, dt)
    this.d += this.direction * this.speed * dt
    if (this.d >= this.stage.length && !this.cruise) this.finish ??= this.time
    const steering = this.inputX * this.direction * (this.hit > .45 ? 4 : 9.55)
    this.vx = approach(this.vx, steering, this.playerAir ? 16 : 32, dt)
    this.x = clamp(this.x + this.vx * dt, -5.75, 5.75)
    if (this.buffer > 0 && !this.playerAir) this.launch((this.grind ? 7.2 : 6.8) + this.jumpStrength*1.8)
    this.buffer = Math.max(0, this.buffer - dt)
    if (this.playerAir) {
      this.y += this.vy * dt - .5 * gravity * dt * dt
      this.vy -= gravity * dt
      if (this.y <= 0) {
        this.y = 0
        this.land()
      }
    }
    if (this.grind) {
      this.x = this.grind.x
      this.vx = 0
      this.slide(dt)
      if (this.d >= this.grind.d + this.grind.length || this.d < this.grind.d) this.launch(3.75)
    }
    if (this.onRamp) {
      const f = this.onRamp
      this.y = f.height * clamp((this.d - f.d) / f.length)
      if (this.d >= f.d + f.length) this.takeoff(7.7)
      else if (Math.abs(this.x - f.x) > f.width / 2) this.launch(1.5)
    }
    for (const f of this.features) {
      const along = this.d - f.d
      if (along < 0) break
      if (f.used) continue
      if (along > f.length) {
        if (f.type === 'gravel') {
          f.used = true
          this.cleared++
          this.emit('clear')
        }
        continue
      }
      if (Math.abs(this.x - f.x) > f.width / 2) continue
      if (f.type === 'tape' && Math.abs(f.height - this.y - .85) < 1.15) {
        f.used = true
        this.getTape()
      } else if (f.type === 'ramp' && !this.playerAir) {
        // A short kicker on the return side lets you hit the same line both ways.
        if (this.direction < 0) { f.used = true; this.launch(8.5) }
        else if (along < .6) { this.onRamp = f; f.used = true }
      } else if (f.type === 'rail' && this.y < 1.05 && this.vy <= 0 && !this.hit) {
        f.used = true
        this.startGrind(f)
      } else if (['hurdle','gravel'].includes(f.type) && this.y < f.height && this.hit <= 0) {
        f.used = true
        this.rush = this.boost = 0
        this.hit = .95
        this.speed = 4.2
        this.wipeouts++
        this.lastLanding = -10
        this.clearCombo()
        this.emit('hit', f)
      }
    }
    if (this.rivals.length) moveRivals(this,dt)
  }

  vertStep(dt, keys) {
    const p = physics, g = p.gravity
    this.x = clamp(this.x + this.steer * 5 * dt, -8, 8)
    if (this.playerAir) {
      this.flight += dt
      const t = clamp(this.flight / this.duration)
      this.y = radius + this.vy * this.flight - .5 * g * this.flight ** 2
      this.tilt = (1 - 2 * t) ** 3 * Math.PI / 2
      this.d = this.direction * (flat + radius + Math.sin(t * Math.PI) * .5)
      this.crouch = approach(this.crouch, 1, 6, dt)
      if (t >= 1) {
        // Gravity returns the launch speed, so the landing carries it back in.
        // The pop off the lip is absorbed by the legs.
        this.direction *= -1
        this.speed = this.vy - this.pop
        this.d = -this.direction * (flat + radius)
        this.y = radius
        this.land()
      }
      return
    }
    const onFlat = Math.abs(this.s) <= flat
    const v = this.speed
    // The transition presses the rider into the ramp with their weight plus
    // the centripetal load.
    this.load = Math.max(0, Math.cos(this.tilt) + (onFlat ? 0 : v * v / (radius * g)))

    // Pumping: straightening the legs on the curve moves the body toward the
    // centre of the arc, and angular momentum turns that into speed. On the
    // flat it does nothing, so that is where the rider crouches again.
    const height = c => p.standing - (p.standing - p.crouched) * c
    const before = height(this.crouch)
    // Stalling short of the lip is the other free moment to crouch.
    if (onFlat || v < 1.5) this.crouch = Math.min(1, this.crouch + 3 * dt)
    else {
      const want = Math.min(this.crouch, this.pump > 0 ? 0 : p.reflexPump)
      const strength = clamp(1 - (this.load - 1) / (p.legLimit - 1))
      this.crouch = Math.max(want, this.crouch - 4 * strength * dt)
    }
    if (!onFlat) this.speed *= (radius - before) / (radius - height(this.crouch))

    // The rider strides across the flat. Everything else is gravity and loss.
    const braking = keys.has('brake')
    const power = onFlat && !braking ? p.pipePower * (keys.has('push') ? 1.4 : 1) : 0
    this.speed += dt * (-g * Math.sin(this.tilt) + (power ? Math.min(p.pushForce, power / Math.max(v, .5)) / p.mass : 0))
    const loss = p.rolling * g * this.load + .5 * p.air * .5 * v * v / p.mass + (onFlat && braking ? p.brake * g : 0)
    if (this.speed > 0) this.speed = Math.max(0, this.speed - loss * dt)
    if (this.speed < 0 && !onFlat) {
      // Not enough speed for the lip: roll back down the wall.
      this.direction *= -1
      this.speed = -this.speed
    }
    this.speed = Math.max(0, this.speed)
    this.s = clamp(this.s + this.direction * this.speed * dt, -lip, lip)
    const surface = pipe(this.s)
    this.d = surface.d
    this.y = surface.y
    this.tilt = this.direction * surface.tilt
    if (Math.abs(this.s) >= lip && this.direction * this.s > 0) {
      const up = Math.max(.6, this.speed)
      this.flight = 0
      this.takeoff(up)
      this.pop = this.vy - up
      this.duration = 2 * this.vy / g
    }
  }
}
