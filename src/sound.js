// Small, locally synthesized foley bank. Wheel motion, rail contact and air
// have independent envelopes so that a change of surface has an audible edge.
import { halfWidth, halfLength, radius } from './park-layout.js'

const RATE = 24000
const TAU = 2 * Math.PI
const pitch = n => 2 ** (n / 12)
const decay = (t, seconds) => Math.exp(-t / seconds)
const tone = (hz, t) => Math.sin(TAU * hz * t)
const unit = x => Math.max(0, Math.min(1, x))

// A small bank of resonators gives a piece of material its own modes of
// vibration. Feed in a short impact, or continuous friction for a rail.
function mode(hz, seconds) {
  const r = decay(1 / RATE, seconds)
  const angle = TAU * hz / RATE
  const a = 2 * r * Math.cos(angle), b = -r * r
  const gain = Math.sin(angle) * Math.sqrt(1 - r*r)
  let last = 0, prev = 0
  return input => {
    const next = gain*input + a*last + b*prev
    prev = last
    last = next
    return next
  }
}

function makeKit(ctx) {
  let seed = 98
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  function sample(seconds, fn, loop = false) {
    const length = Math.round(seconds * RATE), tail = loop ? 1200 : 0
    const buffer = ctx.createBuffer(1, length, RATE)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length+tail; i++) {
      const v = fn(i/RATE,i)
      if (!loop) data[i] = v * Math.min(1, i/8, (length-i)/180)
      else if (i < length) data[i] = v
      else {
        // Join the two ends with constant power. Fading to silence here
        // would put a periodic hitch in a long uninterrupted glide.
        const k = i-length
        data[k] = v*Math.sqrt(1-k/tail) + data[k]*Math.sqrt(k/tail)
      }
    }
    return buffer
  }

  function band(low, high) {
    // Difference of two low passes. Cut DC out of wind and contact noise.
    const a = 1 - Math.exp(-TAU*low/RATE), b = 1 - Math.exp(-TAU*high/RATE)
    let slow = 0, fast = 0
    return input => {
      slow += (input-slow)*a
      fast += (input-fast)*b
      return fast-slow
    }
  }

  // Four contacts follow the same strip of pavement, spaced 76 mm apart
  // at the sample's reference speed of 12 m/s. The frame damps the highs.
  const road = new Float32Array(512)
  const rubber = band(62, 590), bearing = mode(334,.0032)
  const wheels = sample(2.47, (t,i) => {
    const x = road[i&511] = noise() * (.7 + .27*noise())
    const v = x + .81*road[(i-152)&511] + .65*road[(i-304)&511] + .88*road[(i-456)&511]
    return rubber(v) + .072*bearing(v)
  }, true)
  const grit = band(480,3300), edge = band(250,4800)
  const slide = mode(1190,.0045), chatter = mode(661,.002)
  const steel = [mode(492,.018),mode(926,.014),mode(1974,.007)]
  const scrape = band(720,5500), air = band(57,560), gust = band(23,170)
  const shell = mode(278,.018), hinge = mode(1745,.007), boot = mode(126,.025)
  const edgeTick = band(580,4300)
  const knock = sample(.19,t => {
    const x = noise()*decay(t,.006)
    return .38*edgeTick(x) + .44*shell(x) + .33*hinge(x)
      + 1.36*boot(x) + .34*tone(103,t)*decay(t,.029)
  })
  const kit = {
    wheels, knock,
    grain: sample(1.91, () => grit(noise())*(.48+.5*noise()), true),
    scuff: sample(1.52, t => {
      const x = noise()*(.65 + .18*tone(34,t) + .09*tone(91,t))
      return .63*edge(x) + .33*slide(x) + .48*chatter(x)
    }, true),
    steel: sample(1.67, t => {
      const x = noise()*(.77+.23*tone(11,t)+.14*tone(7.4,t))
      return .75*scrape(x) + .42*steel[0](x) + .31*steel[1](x) + .28*steel[2](x)
    }, true),
    rail: sample(.42, t => {
      const x = noise()*decay(t,.011)
      return .53*scrape(x) + 1.24*steel[0](x) + .83*steel[1](x)
        + .68*steel[2](x) + (.22*tone(520,t) + .1*tone(1295,t))*decay(t,.086)
    }),
    wood: sample(.32,t => {
      const x = noise()*decay(t,.012)
      return .46*edge(x) + .63*shell(x) + 1.37*boot(x)
        + (.3*tone(79,t)+.16*tone(191,t))*decay(t,.056)
    }),
    air: sample(.44,t => air(noise())*Math.sin(t*Math.PI/.44)),
    wind: sample(3.21,t => (.7*air(noise()) + gust(noise()))*(1+.13*tone(.8,t)+.11*tone(3.7,t)),true),
    cloth: sample(.2,t => edge(noise())*Math.sin(t*Math.PI/.2)*decay(t,.09)),
    bell: sample(.94, t => {
      const clapper = t % .087
      const ring = tone(895,t) + .63*tone(1519,t) + .41*tone(2284,t)
      return .43 * ring * decay(clapper,.11) * decay(Math.max(0,t-.53),.14)
    }),
    latch: sample(.07,t => edgeTick(noise())*decay(t,.006)+shell(noise())*decay(t,.009)),
  }
  // Plucked strings with a short pitch transient through a saturating amp
  // and a pair of low-pass stages to tame the top end of the distortion.
  function strings(root, chord, detune = 1) {
    const strings = chord ? [root, root * 1.5, root * 2] : [root]
    let mid = 0, low = 0
    return sample(chord ? .57 : 1.1, t => {
      let x = 0
      for (let i = 0; i < strings.length; i++) {
        const u = t - i * .004
        if (u < 0) continue
        const hz = strings[i] * detune
        const phase = hz * (u + .00065 * (1 - decay(u, .033)))
        const saw = 2 * (phase % 1) - 1
        x += (.72 * Math.sin(TAU * phase) + .4 * saw + .3 * Math.sin(2 * TAU * phase))
          * decay(u, 1.1) * (1 - i * .2)
      }
      x += .35 * noise() * decay(t, .009)
      mid += (Math.tanh(x * (chord ? 2.4 : 1.65)) - mid) * (chord ? .48 : .22)
      low += (mid - low) * .65
      return low * decay(t, 1.2)
    })
  }

  // The title instruments are optional and built separately. A quick start
  // should never synthesize an entire backing track on the input thread.
  kit.band = () => ({
    guitar: strings(110, true),
    double: strings(110, true, .994),
    bass: strings(55, false),
    kick: sample(.38, t => Math.tanh(1.8 * Math.sin(TAU * (54 * t - 2.5 * decay(t, .019)))
      * decay(t, .1)) + .36 * noise() * decay(t, .006)),
    snare: sample(.28, t => .75 * noise() * decay(t, .077)
      + .65 * Math.sin(TAU * (188 * t - decay(t, .01))) * decay(t, .05)),
    hat: sample(.15, t => edgeTick(noise()) * decay(t, .026)),
  })
  return kit
}

function titleMusic(ctx, kit) {
  const step = 15 / 108
  const roots = [-5,3,-2,5,-5,3,0,5]
  const length = Math.round(roots.length * 16 * step * RATE)
  const track = ctx.createBuffer(2, length, RATE)
  const left = track.getChannelData(0), right = track.getChannelData(1)

  // Wrap releases and echo taps around the end of the loop.
  function note(sound, start, semitones, gain, duration = 16, pan = 0) {
    const data = kit[sound].getChannelData(0)
    const rate = pitch(semitones)
    const count = Math.min(Math.floor((data.length - 1) / rate), Math.round(duration * step * RATE))
    let index = Math.round(start * step * RATE) % length
    for (let i = 0; i < count; i++) {
      const a = i * rate, k = Math.floor(a)
      const value = (data[k] + (data[k + 1] - data[k]) * (a - k)) * gain * Math.min(1, (count - i) / 320)
      left[index] += value * (1 - pan)
      right[index] += value * (1 + pan)
      if (++index === length) index = 0
    }
  }
  roots.forEach((root, bar) => {
    const b = bar * 16
    for (const i of [0,3,6,10,11]) note('kick', b+i, 0, .145)
    for (const i of [4,12]) note('snare', b+i, 0, .16)
    for (let i=0; i<16; i+=2) note('hat',b+i,i%4 ? 0 : -2,i%4 ? .065 : .035,1.5,.24)
    for (const i of [0,3,6,8,11,14]) note('bass', b+i, root, .143, i===0 ? 2.7 : 1.88)
    for (const i of [2,6,10,14]) {
      note('guitar', b+i, root, .031, 1.2,-.7)
      note('double', b+i+.14, root, .031, 1.2,.7)
    }
  })
  return track
}

function gainNode(ctx, out, value) {
  const gain = ctx.createGain()
  gain.gain.value = value
  gain.connect(out)
  return gain
}

function panNode(ctx,out,pan) {
  if (!pan || !ctx.createStereoPanner) return out
  const node = ctx.createStereoPanner()
  node.pan.value = pan
  node.connect(out)
  return node
}

// Avoid filling the render thread's automation queue during a steady glide.
function drive(layer, now, gain, rate, fade = .036) {
  if (gain !== layer.gain && (gain===0 || Math.abs(gain-layer.gain)>.001)) {
    layer.gain = gain
    layer.volume.setTargetAtTime(gain,now,fade)
  }
  if (gain && Math.abs(rate-layer.rate)>.003) {
    layer.rate = rate
    layer.source.playbackRate.setTargetAtTime(rate,now,.044)
  }
}

// Place joint sounds at the expansion cuts drawn under the wheels. For
// a halfpipe use the arc, otherwise the spacing changes with the slope.
function seam(run) {
  if (run.park) return Math.floor((run.d+halfLength-radius)/4)*64
    + Math.floor((run.x+halfWidth-radius)/4)
  if (run.vert) return Math.floor(run.s/3)
  if (run.hill) return run.index===1 ? Math.floor(run.d/3) : 0
  if (run.index===0) return Math.floor(run.d/4)
  return run.index===1 ? Math.floor(run.d*3/8) : 0
}

const idle = fn => globalThis.requestIdleCallback ? requestIdleCallback(fn) : setTimeout(fn, 45)

export class Sound {
  constructor() {
    this.mode = 'menu'
    this.muted = false
    this.lastCue = {}
    // Prepare the waveforms in idle time without opening an audio device.
    idle(() => {
      if (this.ctx || this.muted || this.disabled || !globalThis.AudioBuffer) return
      const factory = {
        createBuffer: (numberOfChannels, length, sampleRate) =>
          new AudioBuffer({ numberOfChannels, length, sampleRate }),
      }
      this.kit = makeKit(factory)
      this.prepareMusic(factory)
    })
  }

  prepareMusic(factory) {
    if (this.preparing || this.music) return
    this.preparing = true
    idle(() => {
      if (!this.muted && (this.mode==='menu' || this.mode==='results')) {
        const band = this.kit.band()
        idle(() => {
          this.preparing = false
          if (this.muted || (this.mode!=='menu' && this.mode!=='results')) return
          this.music = titleMusic(factory,band)
          if (this.ctx) this.startMusic()
        })
      } else this.preparing = false
    })
  }

  startMusic() {
    if (!this.music) return this.prepareMusic(this.ctx)
    this.song ??= this.loop(this.music,this.master)
    drive(this.song,this.ctx.currentTime,this.mode==='menu' ? .29 : .22,1,.18)
  }

  unlock() {
    if (this.disabled || this.muted) return
    if (!this.ctx) {
      try {
        const Context = window.AudioContext || window.webkitAudioContext
        const ctx = this.ctx = new Context({ latencyHint:'interactive' })
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -7
        limiter.knee.value = 5
        limiter.ratio.value = 8
        limiter.connect(ctx.destination)
        this.master = gainNode(ctx,limiter,1)
        this.dry = gainNode(ctx,this.master,1)
        // Two short wall reflections. The wind and title music bypass them.
        this.room = gainNode(ctx,this.master,0)
        for (const [delay,pan] of [[.032,-.84],[.057,.74]]) {
          const node = ctx.createDelay(.1)
          node.delayTime.value = delay
          this.dry.connect(node)
          node.connect(panNode(ctx,this.room,pan))
        }
        this.kit ??= makeKit(ctx)
        this.wheels = this.loop(this.kit.wheels,this.dry,-.18)
        this.grain = this.loop(this.kit.grain,this.dry,.23)
        this.steel = this.loop(this.kit.steel,this.dry)
        this.scuff = this.loop(this.kit.scuff,this.dry)
        this.wind = this.loop(this.kit.wind,this.master)
        this.setMode(this.mode)
      } catch {
        this.disabled = true
        this.ctx = null
        return
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {})
  }

  loop(buffer,out,pan) {
    const gain = gainNode(this.ctx,panNode(this.ctx,out,pan),0)
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(gain)
    source.start()
    return { source, volume:gain.gain, gain:0, rate:1 }
  }

  setMuted(muted) {
    const wasMuted = this.muted
    this.muted = muted
    if (wasMuted && !muted) {
      this.unlock()
      if (this.ctx && (this.mode==='menu' || this.mode==='results')) this.startMusic()
    }
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 1,this.ctx.currentTime,.012)
  }

  setMode(mode) {
    this.mode = mode
    this.rolling = false
    this.fall = 0
    if (!this.ctx) return
    this.ride(0,false,false)
    const now = this.ctx.currentTime
    if (mode==='menu' || mode==='results') {
      this.startMusic()
    } else if (this.song) {
      drive(this.song,now,0,1,.072)
      this.song.source.stop(now+.48)
      this.song = null
    }
  }

  ride(speed,grounded,grinding,run) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    if (this.mode!=='race' && this.mode!=='vert') speed = 0
    const pace = unit(speed/22)
    const rolling = grounded && !grinding && speed>.25
    const level = rolling ? Math.sqrt(pace) : 0
    const indoor = run?.index===1 && !run.hill
    const asphalt = run?.index===2 || (run?.hill && run.index!==1)
    const timber = run?.vert || run?.onRamp ||
      (asphalt && run.course?.pits?.length && run.d>=run.course.pits.at(-1).d1)
    const scrape = Math.abs(run?.steer || 0)
    const braking = run?.brake || 0
    const wind = unit((speed-4)/24)
    const pressure = run?.vert ? unit(run.load/4) : 0
    const surface = timber ? .91 : indoor ? .59 : asphalt ? 1.3 : 1
    const room = indoor ? .31 : run?.vert ? .115 : .043
    if (room!==this.reverb) {
      this.reverb = room
      this.room.gain.setTargetAtTime(room,now,.1)
    }

    drive(this.wheels,now,level*(.205+.064*pressure),(.42+speed*.045)*(timber ? .78 : 1),.021)
    drive(this.grain,now,level*.105*surface,.5+speed*.041,.019)
    drive(this.steel,now,grinding ? .18*Math.sqrt(pace) : 0,.85+pace*.24,.015)
    drive(this.scuff,now,level*unit(.94*braking+.43*scrape*scrape)*.24,.68+.38*pace+.13*scrape,.029)
    drive(this.wind,now,wind*(indoor ? .092 : .18)*(grounded ? 1 : 1.48),.63+.6*wind,.083)
    if (!run) return
    if (!grounded) this.fall = Math.abs(run.vy)
    this.timber = timber
    const cut = seam(run), step = Math.floor(run.phase/Math.PI)
    if (rolling && this.rolling && !this.muted) {
      // Roll over the same cut twice, with a small fore/aft foot offset.
      if (cut!==this.cut && !run.onRamp && now-this.lastJoint>.065) {
        this.lastJoint = now
        const gain = level*(indoor ? .046 : .089)*(.8+.27*Math.random())
        this.one(timber ? 'wood' : 'knock',4,gain,0,-.22)
        this.one('knock',5,gain*.64,.22/Math.max(3,speed),.22)
      }
      // Match the skate rig. Crossing a half-cycle plants the recovery foot.
      if (step!==this.step && run.push && !run.manual && !run.vert && !braking && !run.loadJump) {
        const side = step%2 ? -.42 : .42
        const gain = .17*run.push*(1-unit((speed-17)/7))*(1-.75*scrape)
        this.one('knock',2,gain,0,side)
        this.one('cloth',-6,gain*1.7,.015,-side)
      }
    }
    this.step = step
    this.cut = cut
    this.lastJoint ??= now
    this.rolling = rolling
  }

  one(key, semitones, level, delay=0, pan=0) {
    if (level<.001) return
    const ctx = this.ctx
    const source = ctx.createBufferSource()
    source.buffer = this.kit[key]
    source.playbackRate.value = pitch(semitones + Math.random()*1.15 - .575)
    source.connect(gainNode(ctx,panNode(ctx,this.dry,pan),level))
    source.start(ctx.currentTime+delay)
  }

  play(name, points = 0) {
    if (!this.ctx || this.muted) return
    const now = this.ctx.currentTime
    // Several physics steps can be processed in one rendered frame.
    if (now-this.lastCue[name] < (name==='draft' ? .72 : .035)) return
    this.lastCue[name] = now
    switch (name) {
      case 'move': this.one('latch',7,.11); break
      case 'back':
      case 'select':
        this.one('latch',name==='back' ? -5 : 2,.32)
        this.one('knock',5,.09,.028)
        break
      case 'jump':
        this.one(this.timber ? 'wood' : 'knock',2,.21)
        this.one('cloth',0,.25)
        this.one('air',4,.18)
        break
      case 'land': {
        const impact = unit(this.fall/10)
        const gain = .25+.41*impact
        this.one(this.timber ? 'wood' : 'knock',-4*impact,gain,0,-.26)
        this.one('knock',2,gain*.78,.031-.019*impact,.26)
        this.one('cloth',-7,gain*.58,.015)
        this.fall = 0
        break
      }
      case 'trick': this.one('cloth',-4,.34); this.one('air',8,.18); break
      case 'link': this.one('knock',4,.15); break
      case 'switch':
      case 'grind': this.one('rail',name==='switch' ? 4 : 0,.38); break
      case 'bank': if (points>=2000) this.one('air',-6,.21); break
      case 'rush':
      case 'draft':
      case 'boost': this.one('air',-7,.31); break
      case 'pump': this.one('cloth',-5,.32); break
      case 'break':
      case 'hit':
        this.one('wood',-7,.66)
        this.one('knock',-5,.57,.08,.38)
        this.one('cloth',-18,.68,.05,-.3)
        this.one('knock',-1,.35,.26,-.24)
        break
      case 'bell': this.one('bell',0,.15); break
      case 'tick': this.one('latch',-2,.19); break
      case 'go': this.one('knock',-4,.28); this.one('air',9,.16); break
      case 'goal':
      case 'win': this.one('latch',-5,.23); this.one('air',0,.28); break
      case 'loss': this.one('knock',-9,.27); break
    }
  }
}
