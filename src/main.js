import './style.css'
import sunset from './art/pacific.webp'
import { icon } from './icons.js'
import * as menus from './menus.js'
import { Run } from './run.js'
import { Sound } from './sound.js'
import { HUD } from './hud.js'

const game = document.querySelector('#game')
const screen = document.querySelector('#screen')
const utility = document.querySelector('#utility')
const stage = document.querySelector('#stage')
const sound = new Sound()
const sky = new Image()
sky.src = sunset
const stateKey = 'onthebrink:profile:v2'
const profile = { progress: 0, parkBest: 0, hillBest: 0, records: [0, 0, 0, 0], tapes: [], muted: false, sponsored: false }
try {
  const data = JSON.parse(localStorage.getItem(stateKey))
  if (data && Number.isInteger(data.progress) && data.progress >= 0 && data.progress <= 4 &&
      Array.isArray(data.records) && data.records.length === 4 && data.records.every(Number.isFinite) &&
      Array.isArray(data.tapes) && data.tapes.every(i => Number.isInteger(i) && i >= 0 && i < 4)) {
    Object.assign(profile, data)
  }
} catch { /* A private browsing session still gets an in-memory profile. */ }
function save() {
  try { localStorage.setItem(stateKey, JSON.stringify(profile)) } catch { /* Best effort. */ }
}

let world, run, view, selected, choices, helpOrigin
let countdown, last, frame, record
const held = new Set()
const pressed = new Set()
const hud = new HUD(document.querySelector('#hud'), input)
const bindings = {
  ArrowUp:'push', ArrowDown:'brake', ArrowLeft:'left', ArrowRight:'right',
  KeyW:'push', KeyS:'brake', KeyA:'left', KeyD:'right',
  KeyZ:'spin', KeyX:'grab', KeyC:'flip', Space:'jump', KeyR:'reverse',
  ShiftLeft:'link', ShiftRight:'link', KeyV:'link',
}

sound.setMuted(profile.muted)
sound.setMode('menu')
function tools() {
  const option = (action, name, glyph) =>
    `<button data-utility="${action}" title="${name}" aria-label="${name}">${icon(glyph)}</button>`
  let html = option('sound', profile.muted ? 'Enable audio' : 'Mute audio', profile.muted ? 'mute' : 'sound')
  if (view === 'play') html += option('pause', 'Pause', 'pause')
  else if (document.fullscreenEnabled) html += option('fullscreen', document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
    document.fullscreenElement ? 'shrink' : 'expand')
  utility.innerHTML = html
}

function choose(i, audible = true) {
  if (!choices.length) return
  i = (i + choices.length) % choices.length
  if (i === selected) return
  if (audible) sound.play('move')
  selected = i
  choices.forEach((el, j) => el.classList.toggle('selected', j === i))
}
function show(next, html, focus = 0) {
  view = game.dataset.view = next
  held.clear()
  hud.visible(next === 'play')
  screen.innerHTML = html
  choices = [...screen.querySelectorAll('button[data-action]:not(.return)')]
  selected = -1
  choose(focus, false)
  tools()
}
function mainMenu(i = 0) {
  world?.clear()
  stage.hidden = true
  sound.setMode('menu')
  show('home', menus.title(profile), i)
}
function story() {
  if (profile.progress === 2) show('offer', menus.offer(), Number(profile.sponsored))
  else show('story', menus.brief(profile.progress % 4, profile.sponsored))
}

function action(a) {
  switch (a) {
    case 'sound':
      profile.muted = !profile.muted
      sound.setMuted(profile.muted)
      save()
      tools()
      break
    case 'fullscreen':
      if (document.fullscreenElement) document.exitFullscreen()
      else game.requestFullscreen?.().catch(() => {})
      break
    case 'park': start(4,false); break
    case 'hill': start(5,false); break
    case 'practice': start(4,true); break
    case 'story':
      story()
      break
    case 'tapes':
      show('tapes', menus.tapes(profile.tapes))
      break
    case 'loyal': case 'sponsor':
      profile.sponsored = a === 'sponsor'
      save()
      show('story', menus.brief(2, profile.sponsored))
      break
    case 'start':
      start(profile.progress % 4, false)
      break
    case 'free':
      show('free', menus.selectCourse(profile))
      break
    case 'play-0': case 'play-1': case 'play-2': case 'play-3':
      start(Number(a.slice(-1)), true)
      break
    case 'help':
      helpOrigin = view
      show('help', menus.controls())
      break
    case 'pause': pause(); break
    case 'resume': resume(); break
    case 'end': finish(); break
    case 'retry': start(run.index,run.free); break
    case 'back':
      if (view === 'pause') resume()
      else if (view === 'story' && profile.progress === 2) story()
      else if (view === 'help' && helpOrigin === 'pause') show('pause', menus.paused(run))
      else if (view !== 'loading') mainMenu(view === 'help' ? 3 : view === 'free' ? 2 : view === 'tapes' ? 4 : 1)
      break
    case 'home': mainMenu(); break
  }
}

function input(key, down) {
  if (view !== 'play') return
  if (!down) held.delete(key)
  else {
    held.add(key)
    if (countdown <= 0) run.action(key)
  }
}

window.addEventListener('pointerdown', () => sound.unlock())
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.repeat) {
    if (bindings[e.code] || e.code === 'Enter') e.preventDefault()
    return
  }
  sound.unlock()
  const key = e.code
  if (key === 'KeyM') return action('sound')
  if (key === 'KeyF') return action('fullscreen')
  if (key === 'Escape' || key === 'KeyP') {
    if (view === 'play') pause()
    else if (view === 'pause' || key === 'Escape' && view !== 'home') action('back')
    return
  }
  if (view === 'play') {
    if (key === 'KeyR' && !run.cruise) return action('retry')
    if (bindings[key]) {
      e.preventDefault()
      pressed.add(key)
      input(bindings[key], true)
    }
    return
  }
  if (key === 'ArrowUp' || key === 'ArrowLeft') choose(selected - 1)
  else if (key === 'ArrowDown' || key === 'ArrowRight') choose(selected + 1)
  else if (key === 'Space' || key === 'Enter') {
    e.preventDefault()
    const focused = document.activeElement
    if (focused.matches('button:focus-visible')) focused.click()
    else (choices[selected] ?? screen.querySelector('.return'))?.click()
  } else return
  if (key.startsWith('Arrow')) {
    e.preventDefault()
    document.activeElement?.blur()
  }
})
window.addEventListener('keyup', e => {
  pressed.delete(e.code)
  const binding = bindings[e.code]
  for (const other of pressed) if (bindings[other] === binding) return
  input(binding, false)
})
window.addEventListener('blur', () => { pressed.clear(); pause() })
window.addEventListener('pagehide', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
document.addEventListener('fullscreenchange', tools)
window.addEventListener('resize', () => world?.resize())
for (const type of ['pointermove','focusin']) {
  screen.addEventListener(type, e => {
    const i = choices.indexOf(e.target.closest('button'))
    if (i !== -1) choose(i)
  })
}
game.addEventListener('click', e => {
  const el = e.target.closest('button')
  if (!el || el.dataset.input) return
  el.blur()
  const what = el.dataset.action || el.dataset.utility
  sound.play(['back','home'].includes(what) ? 'back' : 'select')
  action(what)
})

async function start(i, free) {
  cancelAnimationFrame(frame)
  const retry = world?.run?.index === i
  show('loading', '<h2 class="loading">Dropping <em>in…</em></h2>')
  try {
    const { World } = await import('./world.js')
    await Promise.all([document.fonts.ready, sky.decode()])
    world ??= new World(stage,sky)
    run = new Run(i, free, (type, ...data) => {
      if (type === 'tape' && !profile.tapes.includes(i)) {
        profile.tapes.push(i)
        save()
      }
      sound.play(({tape:'win', clear:'coin'})[type] || type, data[0])
      hud.event(type, ...data)
      world.event(type, ...data)
    }, profile.sponsored, profile.tapes.length === 4)
    stage.hidden = false
    world.load(run)
    countdown = retry ? .45 : run.park ? 1 : 1.65
    hud.init(run)
    world.draw(0)
    resume()
    sound.play('tick')
    if (document.hidden) pause()
  } catch (error) {
    console.error(error)
    stage.hidden = true
    show('error', `<article class="sheet recap"><h2>Couldn’t start</h2><p>This game needs WebGL 2. Try a recent browser with hardware acceleration enabled.</p></article><button class="return" data-action="home">Back</button>`)
  }
}

function pause() {
  if (view !== 'play') return
  cancelAnimationFrame(frame)
  sound.setMode('pause')
  show('pause', menus.paused(run))
}
function resume() {
  sound.setMode(run.vert ? 'vert' : 'race')
  show('play','')
  for (const key of pressed) held.add(bindings[key])
  hud.draw(countdown)
  last = performance.now()
  frame = requestAnimationFrame(tick)
}
function finish() {
  cancelAnimationFrame(frame)
  if (run.trial) {
    record = run.finish !== undefined && (!profile.hillBest || run.finish < profile.hillBest)
    if (record) profile.hillBest = run.finish
  } else if (run.park) {
    record = !run.free && run.score > profile.parkBest
    if (record) profile.parkBest = run.score
  } else {
    record = run.score > profile.records[run.index]
    if (record) profile.records[run.index] = run.score
    if (run.won && !run.free) profile.progress = run.index + 1
  }
  save()
  sound.setMode('results')
  sound.play(run.won || run.free ? 'win' : 'loss')
  show('results', menus.results(run, record, run.trial ? { hill: profile.hillBest } : profile.parkBest))
}

// Finish each frame at the display timestamp, including at 90/144 Hz.
// No collision step is longer than 8.34 ms.
function tick(now) {
  const dt = Math.max(0, Math.min(.1,(now - last) * .001))
  last = now
  if (countdown > 0) {
    const prev = Math.ceil(countdown)
    countdown -= dt
    if (Math.ceil(countdown) !== prev) sound.play(countdown <= 0 ? (run.index === 1 ? 'bell' : 'go') : 'tick')
  } else {
    countdown -= dt
    const steps = Math.ceil(dt * 120)
    for (let i=0; i<steps; i++) run.step(dt/steps, held)
    sound.ride(run.speed, !run.playerAir, !!run.grind)
  }
  world.draw(dt)
  hud.draw(countdown)
  if (run.done) finish()
  else frame = requestAnimationFrame(tick)
}

mainMenu()
