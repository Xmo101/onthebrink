import { course, chapter } from './courses.js'

export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const approach = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const radius = 4.5, flat = 6, lip = flat + Math.PI * radius / 2
const gravity = 18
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
    this.stage = chapter(index, this.sponsored)
    this.free = free
    this.silver = free && silver
    this.vert = index === 3
    this.cruise = index === 0 && free
    this.features = course(index)
    this.emit = emit
    this.x = this.y = this.d = this.speed = this.vx = this.vy = 0
    this.score = this.time = this.phase = this.steer = 0
    this.hit = this.boost = this.impact = this.tilt = 0
    this.rival = { d: -1.2, x: -3.2, speed: 0, y: 0, phase: 2 }
    this.s = this.flight = this.pump = this.buffer = this.turn = 0
    this.direction = 1
    this.playerAir = this.tape = false
    this.clearCombo()
    this.grind = this.onRamp = null
    this.done = this.won = false
    this.bestCombo = this.grinds = this.cleared = this.wipeouts = 0
    this.lastLanding = -10
    this.chain = 0
  }

  clearCombo() {
    this.combo = []
    this.raw = this.pending = this.trickTime = this.queueTime = 0
    this.pose = this.rotation = ''
    this.rotationDuration = 0
    this.queued = null
    this.multiplier = 1
  }

  addMove(name, value) {
    this.raw += this.combo.includes(name) ? Math.round(value * .4) : value
    this.combo.push(name)
    this.multiplier = new Set(this.combo).size
    this.pending = Math.floor(this.raw) * this.multiplier
  }

  bank() {
    if (this.pending) {
      const linked = this.time - this.lastLanding < 3.25
      this.chain = linked ? Math.min(5,this.chain + 1) : 1
      const points = Math.round(this.pending * (1 + .1 * (this.chain-1)))
      this.score += points
      this.lastLanding = this.time
      this.bestCombo = Math.max(this.bestCombo, points)
      if (this.combo.includes('Soul Grind')) this.grinds++
      if (!this.vert) this.boost = this.combo.length > 1 ? 1.7 : .85
      const signature = this.combo.includes('Soul Grind') ? 'Pup ’n’ Grind' :
        this.combo[0] === '360 Spin' ? 'Nunya 360' :
        this.combo[0] === 'Backflip' ? 'Silver Streak' : 'Soul Skater'
      this.emit('bank', points, this.multiplier >= 3 ? signature : this.combo.join(' + '))
      if (this.vert && this.multiplier >= 3 && !this.tape) this.getTape()
    }
    this.clearCombo()
  }

  getTape() {
    this.tape = true
    this.emit('tape',this.stage.tape)
  }

  launch(velocity) {
    this.playerAir = true
    this.vy = velocity
    this.onRamp = this.grind = null
    this.buffer = 0
    this.emit('jump')
  }

  land() {
    this.bank()
    this.playerAir = false
    this.impact = 1
    this.vy = 0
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

  action(key) {
    if (this.done || this.hit > .5 || this.turn) return
    if (key === 'reverse') return this.reverse()
    if (key === 'jump') {
      if (this.vert || this.onRamp) this.pump = .85
      else this.buffer = .16
      return
    }
    if (!tricks[key] || this.combo.length >= 5) return
    // A short input buffer keeps rapid sequences responsive at takeoff.
    if (!this.playerAir || this.trickTime > .001) {
      this.queued = key
      this.queueTime = .24
      return
    }
    const remaining = this.vert
      ? this.duration - this.flight
      : (this.vy + Math.sqrt(this.vy ** 2 + 2 * gravity * this.y)) / gravity
    if (remaining < .13) return
    let move = key
    if (key === 'grab' && Math.abs(this.steer) > .35) move = this.steer < 0 ? 'leftGrab' : 'rightGrab'
    const [name, points, pose] = tricks[move]
    this.pose = pose
    this.rotation = key
    this.trickTime = this.rotationDuration = Math.min(remaining, key === 'grab' ? .29 : .365)
    this.addMove(name, points)
    this.emit('trick')
  }

  step(dt, keys) {
    if (this.done) return
    this.time += dt
    this.hit = Math.max(0, this.hit - dt)
    this.boost = Math.max(0, this.boost - dt)
    this.impact = Math.max(0, this.impact - 4 * dt)
    this.pump = Math.max(0, this.pump - dt)
    this.trickTime = Math.max(0, this.trickTime - dt)
    this.queueTime = Math.max(0, this.queueTime - dt)
    if (this.queued && this.queueTime && this.playerAir && !this.trickTime) {
      this.action(this.queued)
      this.queued = null
    }
    this.steer = approach(this.steer, Number(keys.has('right')) - Number(keys.has('left')), 15, dt)
    this.phase += dt * (5.8 + this.speed * .22)
    if (this.vert) this.vertStep(dt, keys)
    else this.streetStep(dt, keys)

    if (this.vert) {
      if (this.free || this.time < this.stage.seconds || this.playerAir) return
    } else if (this.cruise) {
      if ((this.d >= this.stage.length && this.direction > 0) || (this.d <= 0 && this.direction < 0)) this.reverse()
      return
    } else if (this.d < this.stage.length || this.playerAir) return
    this.done = true
    this.won = this.free || this.metGoal()
  }

  metGoal() {
    switch (this.index) {
      case 0: return this.grinds > 0 && this.score >= this.stage.target
      case 1: return this.finish === undefined ? this.d > this.rival.d : this.rival.finish === undefined || this.finish < this.rival.finish
      case 2: return this.sponsored ? this.finish <= this.stage.limit : this.cleared >= this.stage.target
      case 3: return this.score >= this.stage.target
    }
  }

  streetStep(dt, keys) {
    if (this.turn) {
      this.turn = Math.max(0, this.turn - dt)
      return
    }
    const downhill = this.index === 2
    let target = keys.has('brake') ? (this.cruise ? 0 : 8) : keys.has('push') ? 17.5 : 13.2
    if (downhill) target += 3.4
    if (this.boost > 0 && !keys.has('brake')) target = downhill ? 25 : 22
    if (this.hit > .36) target = 6
    if (this.grind || this.onRamp) target = Math.max(11, target)
    this.speed = approach(this.speed, target, this.time < 1 ? 3.2 : 2.15, dt)
    this.d += this.direction * this.speed * dt
    if (this.d >= this.stage.length && !this.cruise) this.finish ??= this.time
    const steering = this.steer * this.direction * (this.hit > .45 ? 4 : 8.8)
    this.vx = approach(this.vx, steering, this.playerAir ? 9 : 16, dt)
    this.x = clamp(this.x + this.vx * dt, -5.75, 5.75)
    if (this.buffer > 0 && !this.playerAir) this.launch(this.grind ? 7.2 : 6.8)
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
      this.raw += 245 * dt
      this.pending = Math.floor(this.raw) * this.multiplier
      if (this.d >= this.grind.d + this.grind.length || this.d < this.grind.d) this.launch(3.75)
    }
    if (this.onRamp) {
      const f = this.onRamp
      this.y = f.height * clamp((this.d - f.d) / f.length)
      if (this.d >= f.d + f.length) this.launch(this.pump ? 9.3 : 7.7)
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
        this.grind = f
        this.y = f.height
        this.vy = 0
        this.playerAir = false
        this.addMove('Soul Grind', 100)
        this.emit('grind')
      } else if (['hurdle','gravel'].includes(f.type) && this.y < f.height && this.hit <= 0) {
        f.used = true
        this.boost = 0
        this.hit = .95
        this.speed = 4.2
        this.wipeouts++
        this.lastLanding = -10
        this.clearCombo()
        this.emit('hit', f)
      }
    }
    if (this.index === 1) this.moveRival(dt)
  }

  moveRival(dt) {
    const r = this.rival
    const delta = clamp(this.d - r.d, -12, 12)
    const pace = 15.95 + Math.sin(this.time * .8) * .65 + .06 * delta
    r.speed = approach(r.speed, pace, 3.8, dt)
    r.phase += dt * (5.8 + r.speed * .22)
    r.d += r.speed * dt
    if (r.d >= this.stage.length) r.finish ??= this.time
    r.x = -2.6 - 1.4 * Math.sin(r.d * .06)
    r.y = 0
    for (const f of this.features) {
      if (f.d > r.d + 7) break
      const d = r.d - f.d
      const path = -2.6 - 1.4 * Math.sin(f.d * .06)
      if (Math.abs(f.x - path) > f.width / 2 + .32) continue
      if (f.type === 'hurdle' && Math.abs(d) < 6) r.y = Math.max(r.y, 1.52 * (1 - (d / 6) ** 2))
      if (f.type === 'ramp' && d >= 0 && d < 24)
        r.y = d < f.length ? f.height * d / f.length : Math.max(0, 2.34 - .019 * (d - 12) ** 2)
      if (f.type === 'rail' && d >= 0 && d < f.length) r.y = f.height
    }
  }

  vertStep(dt, keys) {
    this.x = clamp(this.x + this.steer * 5 * dt, -8, 8)
    if (this.playerAir) {
      this.flight += dt
      const t = clamp(this.flight / this.duration)
      this.y = radius + this.vy * this.flight - .5 * gravity * this.flight ** 2
      this.tilt = (1 - 2 * t) ** 3 * Math.PI / 2
      this.d = this.direction * (flat + radius + Math.sin(t * Math.PI) * .5)
      if (t >= 1) {
        this.direction *= -1
        this.speed = this.vy
        this.d = -this.direction * (flat + radius)
        this.y = radius
        this.land()
      }
      return
    }
    if (Math.abs(this.s) <= flat) {
      const target = keys.has('brake') ? 14.1 : keys.has('push') ? 16.8 : 15.5
      this.speed = approach(this.speed, target, 4.6, dt)
    }
    this.speed -= gravity * Math.sin(this.tilt) * dt
    this.s = clamp(this.s + this.direction * this.speed * dt, -lip, lip)
    const surface = pipe(this.s)
    this.d = surface.d
    this.y = surface.y
    this.tilt = this.direction * surface.tilt
    if (Math.abs(this.s) >= lip) {
      const v = clamp(this.speed + (this.pump > 0 ? 2.1 : 0), 7, 13.75)
      this.flight = 0
      this.duration = 2 * v / gravity
      this.launch(v)
      this.pump = 0
    }
  }
}
