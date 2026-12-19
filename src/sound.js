// All music and foley are synthesized locally. Render the band once per song
// so slow graphics frames never affect the rhythm or create a queue of notes.
const RATE = 24000
const TAU = 2 * Math.PI
const pitch = semitones => 2 ** (semitones / 12)
const decay = (t, seconds) => Math.exp(-t / seconds)
const tone = (hz, t) => Math.sin(TAU * hz * t)

function makeKit(ctx) {
  let seed = 98
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  function sample(length, fn) {
    const buffer = ctx.createBuffer(1, Math.round(length * RATE), RATE)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = fn(i / RATE) * Math.min(1, i / 24, (data.length - i) / 180)
    }
    return buffer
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

  let prev = 0, rumble = 0, buzz = 0
  const hiss = () => {
    const a = noise(), h = a - prev
    prev = a
    return h
  }
  return {
    guitar: strings(110, true),
    double: strings(110, true, .994),
    bass: strings(55, false),
    lead: sample(1.15, t => {
      const u = t + .00008 * tone(5, t) * Math.min(1, t * 3)
      return (tone(440, u) + .34 * tone(882, u) + .28 * tone(1320, u) * decay(t, .2))
        * decay(t, .48)
    }),
    kick: sample(.38, t => Math.tanh(1.8 * Math.sin(TAU * (54 * t - 2.5 * decay(t, .019)))
      * decay(t, .1)) + .36 * noise() * decay(t, .006)),
    bell: sample(1.15, t => {
      const clapper = t % .087
      const ring = tone(895,t) + .63*tone(1519,t) + .41*tone(2284,t)
      return .43 * ring * decay(clapper,.11) * decay(Math.max(0,t-.53),.14)
    }),
    snare: sample(.28, t => .75 * noise() * decay(t, .077)
      + .65 * Math.sin(TAU * (188 * t - decay(t, .01))) * decay(t, .05)),
    hat: sample(.15, t => hiss() * decay(t, .026)),
    crash: sample(1.2, t => (hiss() + .15 * tone(3110, t) + .18 * tone(3730, t)) * decay(t, .265)),
    blip: sample(.32, t => (tone(440, t) + .2 * tone(1320, t)) * decay(t, .069)),
    pop: sample(.14, t => noise() * decay(t, .013) + .7 * tone(164, t) * decay(t, .026)),
    air: sample(.53, t => {
      buzz += (noise() - buzz) * (.065 + .18 * t)
      return buzz * Math.sin(t * Math.PI / .53)
    }),
    zip: sample(.46, t => Math.sin(TAU * (160 * t + 840 * t * t)) * decay(t, .19)),
    wheels: sample(2, t => {
      rumble += (noise() - rumble) * .055
      return (rumble + .08 * noise()) * (.89 + .11 * tone(26, t))
        + .27 * tone(108, t) * decay(t % .4, .018)
    }),
    steel: sample(2, t => (.45 * noise() + .14 * tone(913, t) + .095 * tone(1544, t)
      + .14 * tone(473, t)) * (.78 + .22 * tone(14, t))),
    // Short, rounded attack for playable notes above the guitars.
    pluck: sample(.44, t => {
      const u = t - .00034 * decay(t, .012)
      return (.85 * tone(440, u) + .26 * tone(883, u) * decay(t, .067)
        + .24 * noise() * decay(t, .005)) * decay(t, .098)
    }),
    wind: sample(1.83, t => {
      buzz += (noise() - buzz) * .059
      return buzz * (.94 + .06 * tone(2.2, t))
    }),
  }
}

// Roots in semitones relative to A. A middle eight and syncopated fills
// give each venue its own arrangement while staying in the same key.
const tracks = {
  menu: { bpm: 108, roots: [-5, 3, -2, 5, -5, 3, 0, 5, 3, -2, 0, -5, 3, -2, 5, 5] },
  race: { bpm: 172, roots: [-5, -2, 5, 0, -5, -2, 3, 5, 3, -2, 5, -5, 3, -2, 0, 5] },
  vert: { bpm: 144, roots: [-5, 5, 0, 3, -5, 5, 3, 0, -5, -5, 3, 5, -5, -5, 0, 3] },
}

function makeTrack(ctx, kit, mode) {
  const { bpm, roots } = tracks[mode]
  const step = 15 / bpm // sixteenth notes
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

  const race = mode === 'race', menu = mode === 'menu'
  roots.forEach((root, bar) => {
    const b = bar * 16
    const fill = bar % 4 === 3
    const breakdown = bar === 8 || bar === 9
    const kicks = race ? [0, 2, 7, 8, 10] : [0, 3, 6, 10, 11]
    for (const i of kicks) note('kick', b + i, 0, .145)
    for (const i of [4, 12]) note('snare', b + i, 0, .16)
    if (fill) {
      for (const i of [13, 14, 15]) note('snare', b + i, 1 - (i - 13), .06 + .025 * (i - 13))
    } else note('snare', b + 9, 1, .04)
    for (let i = 0; i < 16; i += 2) {
      note('hat', b + i, i % 4 ? 0 : -2, i % 4 ? .06 : .035, 1.5, .24)
    }
    if (bar % 4 === 0) note('crash', b, -2, .075, 12, -.35)
    for (const i of (race ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 3, 6, 8, 11, 14])) {
      const lift = i === 14 ? (fill ? 7 : 12) : 0
      note('bass', b + i, root + lift, .135, i === 0 && !race ? 2.7 : 1.88)
    }
    const strums = menu ? [2, 6, 10, 14] : race ? [0, 2, 4, 7, 8, 10, 12, 14] : [0, 3, 6, 8, 11, 14]
    if (!breakdown) for (const i of strums) {
      const sustain = menu ? 1.2 : (i % 4 ? 1.1 : 1.85)
      const gain = menu ? .026 : (i % 4 ? .04 : .06)
      note('guitar', b + i, root, gain, sustain, -.7)
      note('double', b + i + .14, root, gain, sustain, .7)
    }

    if (bar % 8 < 4 || breakdown) {
      const motif = bar % 2 ? [[2, 7], [5, 0], [8, -2], [12, 0]] :
        [[0, 0], [3, 7], [6, 12], [10, 7], [14, 12]]
      for (const [i, interval] of motif) {
        const n = root + interval - (breakdown ? 12 : 0)
        note('lead', b + i, n, .062, i === 12 ? 4 : 2.4, -.16)
        note('lead', b + i + 3, n, .014, 2.3, .55)
      }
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

export class Sound {
  constructor() {
    this.mode = 'menu'
    this.muted = false
    this.music = {}
    this.combo = 0
    this.lastCue = {}
    // On the title screen prepare samples in idle time, without starting a
    // hardware audio context. An early gesture uses the synchronous fallback.
    globalThis.requestIdleCallback?.(() => {
      if (this.ctx || this.muted || this.disabled || !globalThis.AudioBuffer) return
      const factory = {
        createBuffer: (numberOfChannels, length, sampleRate) =>
          new AudioBuffer({ numberOfChannels, length, sampleRate }),
      }
      this.kit = makeKit(factory)
      requestIdleCallback(() => {
        if (!this.ctx && !this.muted) this.music.menu = makeTrack(factory, this.kit, 'menu')
      })
    })
  }

  unlock() {
    if (this.disabled) return
    if (!this.ctx) {
      try {
        const Context = window.AudioContext || window.webkitAudioContext
        const ctx = this.ctx = new Context()
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -7
        limiter.knee.value = 5
        limiter.ratio.value = 8
        limiter.connect(ctx.destination)
        this.master = gainNode(ctx, limiter, this.muted ? 0 : 1)
        this.kit ??= makeKit(ctx)
        this.wheels = this.loop(this.kit.wheels)
        this.steel = this.loop(this.kit.steel)
        this.wind = this.loop(this.kit.wind)
        this.setMode(this.mode)
      } catch {
        this.disabled = true
        this.ctx = null
        return
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {})
  }

  loop(buffer) {
    const gain = gainNode(this.ctx, this.master, 0)
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(gain)
    source.start()
    return { source, volume: gain.gain }
  }

  setMuted(muted) {
    this.muted = muted
    if (muted) this.combo = 0
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, .016)
  }

  setMode(mode) {
    this.mode = mode
    if (mode === 'menu' || mode === 'results') this.combo = 0
    if (!this.ctx) return
    this.ride(0, false, false)
    const track = mode === 'pause' ? this.track : mode === 'results' ? 'menu' : mode
    const time = this.ctx.currentTime
    if (track && track !== this.track) {
      if (this.song) {
        this.song.volume.setTargetAtTime(0, time, .065)
        this.song.source.stop(time + .38)
      }
      this.track = track
      this.music[track] ??= makeTrack(this.ctx, this.kit, track)
      this.song = this.loop(this.music[track])
    }
    this.song?.volume.setTargetAtTime(mode === 'pause' ? .085 : mode === 'results' ? .32 : .49, time, .12)
  }

  ride(speed, grounded, grinding) {
    if (!this.ctx) return
    if (this.mode !== 'race' && this.mode !== 'vert') speed = 0
    if (!speed && !this.speed) return
    this.speed = speed
    const amount = Math.min(1, speed / 22)
    const wind = Math.min(1, Math.max(0, (speed - 15) / 14))
    const now = this.ctx.currentTime
    this.wheels.volume.setTargetAtTime(grounded && !grinding ? amount * .105 : 0, now, .045)
    this.steel.volume.setTargetAtTime(grinding ? amount * .105 : 0, now, .025)
    this.wind.volume.setTargetAtTime(wind * .145, now, .09)
    this.wind.source.playbackRate.setTargetAtTime(.7 + wind * .66, now, .09)
    this.wheels.source.playbackRate.setTargetAtTime(.3 + Math.min(1.42, speed / 22), now, .035)
    this.steel.source.playbackRate.setTargetAtTime(.7 + amount * .46, now, .06)
  }

  play(name, points = 0) {
    if (!this.ctx || this.muted) return
    const ctx = this.ctx, now = ctx.currentTime
    // Several physics steps can be processed in one rendered frame.
    if (now - this.lastCue[name] < (name === 'draft' ? .72 : .035)) return
    this.lastCue[name] = now
    const play = (sound, n, level, delay = 0) => {
      const s = ctx.createBufferSource()
      s.buffer = this.kit[sound]
      s.playbackRate.value = pitch(n)
      s.connect(gainNode(ctx, this.master, level))
      s.start(now + delay)
    }
    const notes = (pitches, tick, gain) => pitches.forEach((n, i) => play('blip', n, gain, tick * i))
    switch (name) {
      case 'move': play('pop', 13, .12); play('blip', 7, .055); break
      case 'select': notes([2, 9, 14], .047, .17); break
      case 'back': notes([2, -5], .055, .125); break
      case 'jump': play('pop', 1, .29); play('air', 6, .29); break
      case 'land': play('pop', -5, .29); play('pop', -1, .17, .036); break
      case 'coin':
        this.streak = now - this.lastCoin < .52 ? (this.streak + 1) % 5 : 0
        this.lastCoin = now
        notes([7, 14].map(n => n + [0, 3, 5, 7, 10][this.streak]), .053, .155)
        break
      case 'trick':
      case 'link':
      case 'switch': {
        // Walk up the E minor pentatonic scale until the combo resolves.
        const root = [-5, -2, 0, 2, 5, 7][Math.min(5, this.combo++)]
        if (name === 'link') play('pop', 3, .145)
        if (name === 'switch') play('hat', -5, .072)
        play('pluck', root, .135)
        play('pluck', root + (name === 'link' ? 12 : 7), .103, .055)
        break
      }
      case 'bank': {
        // Larger lines fill out the chord, without turning up the volume.
        const big = points >= 2500 || this.combo >= 4
        const linked = points >= 700 || this.combo >= 2
        const chord = big ? [-5, 2, 7, 10, 14] : linked ? [-5, 2, 7] : [2, 7]
        this.combo = 0
        chord.forEach((n, i) => play('pluck', n, big ? .106 : .125, .026 + i * .035))
        if (big) play('lead', 7, .064, .185)
        break
      }
      case 'perfect': play('pluck', 14, .124); play('pluck', 19, .11, .063); break
      case 'rush':
        play('kick', 0, .185)
        play('air', -9, .37)
        play('zip', -6, .084)
        play('air', 5, .22, .14)
        break
      case 'draft': play('air', -1, .27); play('pluck', 2, .094); break
      case 'goal':
        notes([2, 7, 10, 14], .074, .12)
        play('lead', 7, .086, .22)
        break
      case 'pump': play('kick', 6, .16); play('air', 11, .27); break
      case 'break':
        this.combo = 0
        play('snare', -10, .097)
        play('pluck', -5, .124)
        play('pluck', -12, .117, .082)
        break
      case 'boost': play('air', -5, .41); play('zip', -1, .13); break
      case 'grind': play('crash', 8, .095); play('pop', 7, .22); break
      case 'hit':
        this.combo = 0
        play('kick', -3, .22)
        play('crash', -8, .10)
        play('snare', -5, .185)
        break
      case 'bell': play('bell',0,.18); break
      case 'tick': play('blip', 2, .19); break
      case 'go': play('lead', 14, .19); play('crash', 2, .086); break
      case 'win': notes([-5, -2, 2, 7, 10, 14, 19], .095, .205); play('lead', 7, .15, .57); break
      case 'loss': notes([2, -2, -5, -10, -17], .15, .165); break
    }
  }
}
