import logo from './art/title.svg'
import './title.css'
import { icon } from './icons.js'
import { savings, stages, chapter } from './courses.js'

const number = n => Math.floor(n).toLocaleString('en-US')
const button = (action, label, glyph = '') =>
  `<button data-action="${action}" class="stroke">
    ${glyph && icon(glyph)}<span>${label}</span>${icon('arrows')}
  </button>`
const deck = list => `<div class="deck">${list.map(args => button(...args)).join('')}</div>`
const back = '<button class="return" data-action="back">' + icon('back') + ' Back</button>'

export function title(profile) {
  const { progress, tapes } = profile
  const options = [
    ['practice', 'Free session'], ['park', 'Park jam'], ['hill', 'Downhill run'],
    ['story', progress > 0 && progress < 4 ? 'Continue story' : 'Story mode'],
    ['free', 'More spots'], ['help', 'How to play'], ['tapes', 'Tape deck'],
  ]
  return `<div class="splash">
    <h1><img draggable="false" alt="On the Brink!" src="${logo}"></h1>
    <nav class="chapters" aria-label="Main menu">
      ${options.map(([action,label]) => `
        <button data-action="${action}">
          <span>${label}</span>
          ${action === 'tapes' ? `<small>${icon('tape')}${tapes.length}/4</small>` : ''}
        </button>`).join('')}
    </nav>
    <aside class="keytips"><kbd>↑</kbd><kbd>↓</kbd> Navigate <kbd>Enter</kbd> Select</aside>
  </div>`
}

export function tapes(found) {
  return `<div class="sheet collection">
    <div class="eyebrow">Soul Skaters &nbsp; / &nbsp; 08.29.98 <b>${found.length} of 4 collected</b></div>
    <h2>Tape deck</h2>
    <div class="sleeves">
    ${stages.map((s,i)=>`<article class="${found.includes(i) ? 'found' : ''}">
      <div>${icon('tape')} 0${i+1} &nbsp; / &nbsp; ${s.name}</div>
      <h3>${found.includes(i) ? s.tape : 'Missing tape'}</h3>
      <p>${found.includes(i) ? s.note : s.hint}</p></article>`).join('')}
    </div>
    <div class="goal">${icon('skate')} ${found.length === 4 ? 'Silver Skates equipped in Free Skate!' : 'Find every tape to unlock Silver Skates in Free Skate.'}</div>
  </div>${back}`
}

export function selectCourse(profile) {
  return `<div class="browse">
    <h2>Free <em>skate</em></h2>
    <div class="courses">${stages.map(({ name, length, kind }, i) =>
      `<button class="course" data-action="play-${i}">
        <div class="print art${i}"></div>
        <small>${kind} &nbsp; / &nbsp; ${i && length ? length+' m' : 'Endless'}</small>
        <strong>${name}</strong>
        <span>Best &nbsp; ${number(profile.records[i])} ${icon(profile.tapes.includes(i) ? 'tape' : 'arrows')}</span>
      </button>`).join('')}
    </div>
    <button class="park-link" data-action="practice">${icon('skate')} Venice Skate Park &nbsp; / &nbsp; Endless ${icon('arrows')}</button>
    ${back}
  </div>`
}

export function offer() {
  return `<article class="sheet offer">
    <div class="eyebrow">The offer <b>House fund &nbsp; $200 / $800</b></div>
    <h2>Pick a team</h2>
    <p>Two hundred bucks a week. All I have to do is wear the X-Bladz jersey and race alone. Dad could use the money. The crew’s got another idea.</p>
    <div class="contracts">
      <button data-action="loyal"><strong>Pup ’n’ Suds</strong>
        <span>Take a double shift. Lead the Soul Skaters down the hill and avoid the gravel.</span>
        <b>Ride together ${icon('arrows')}</b>
      </button>
      <button data-action="sponsor"><strong>X-Bladz</strong>
        <span>Take the contract. Suit up in red and black and beat the downhill cutoff.</span>
        <b>Race the clock ${icon('arrows')}</b>
      </button>
    </div>
  </article>${back}`
}

export function brief(i, sponsored) {
  const stage = chapter(i, sponsored)
  return `<div class="brief sheet">
    <div class="photo"><div class="print art${i}"></div><span>${stage.name}</span></div>
    <article>
      <div class="eyebrow">Chapter 0${i + 1} / 04 <b>House fund &nbsp; $${savings(i)} / $800</b></div>
      <h2>${stage.event}</h2>
      <p>${stage.story}</p>
      <div class="goal">${icon('bolt')} ${stage.goal} <b>+$${stage.prize}</b></div>
      <p class="sub">${stage.tip}</p>
      ${deck([['start', 'Start run', 'bolt']])}
    </article>
  </div>${back}`
}

export function controls() {
  const rows = [
    ['← →', 'A D', 'Steer'], ['↑ ↓', 'W S', 'Accelerate / Brake'], ['Space', '', 'Hold to crouch, release to jump'],
    ['Z', '', '360 spin'], ['X', '', 'Grab + steer for variants'], ['C', '', 'Backflip'],
    ['Shift', 'V', 'Hold to link, release to score'], ['L R', '', 'Set start / retry in the park'], ['Q H', '', 'Look back / toggle HUD'], ['Esc', 'P', 'Pause'],
  ]
  return `<div class="sheet manual">
    <h2>How to <em>play</em></h2>
    <div class="instructions">
      <div class="bindings">${rows.map(([keys, alt, label]) => `<div><span>
        ${(keys + (alt ? ' / ' + alt : '')).split(' ').map(k => k === '/' ? k : '<kbd>'+k+'</kbd>').join(' ')}
        </span>${label}</div>`).join('')}</div>
      <article>
        <h3>Free session</h3>
        <p>Skate a line. On flat ground tap L to mark a start, then R to return at the same speed. Shift + R clears it. Drag to look around.</p>
        <h3>Tricks and grinds</h3>
        <p>Tap a trick on the ground, in the air or on a rail. At the ramp lip, release jump for extra height. Steer off a park rail to exit early.</p>
        <h3>Controller</h3>
        <p>Left stick steers, right stick looks. RT pushes, LT brakes. A jumps, X spins, Y grabs, B flips. LB links. Click the left stick to mark a start, the right to return.</p>
        <h3>Retry</h3>
        <p>R restarts a run or turns you around in Venice Beach free skate.</p>
      </article>
    </div>
  </div>${back}`
}

export function paused(run) {
  const actions = [['resume', 'Resume'], ['retry', run.park && run.free ? 'Back to start' : 'Restart run']]
  if (run.park && run.free) actions.push(['mark', 'Set start here'])
  if (run.free) actions.push(['end', 'End run'])
  else if (run.park) actions.push(['practice', 'Skate untimed'])
  actions.push(['help', 'How to play'], ['home', 'Main menu'])
  return `<div class="pause"><small>${run.stage.name}</small><h2>Paused</h2>${deck(actions)}</div>`
}

export function results(run, record, parkBest) {
  const { free, index, score, time, stage, won, bestCombo } = run
  if (run.trial) {
    const made = run.finish <= stage.limit
    return `<div class="sheet recap">
      <div class="eyebrow">${stage.event} &nbsp; / &nbsp; Best time &nbsp; ${parkBest.hill ? parkBest.hill.toFixed(2) + 's' : 'none yet'}</div>
      <h2>${made ? 'Made the pier!' : 'So close!'}</h2>
      <p>${made ? 'Now try another line. The rooftops and the rail chain score higher, the streets are faster.' : stage.goal + ' ' + stage.tip}</p>
      <div class="results">
        <div>${record ? 'New best!' : 'Time'}<strong>${run.finish.toFixed(2)}s</strong></div>
        <div>Score<strong>${number(score)}</strong></div>
        <div>Best combo<strong>${number(bestCombo)}</strong></div>
      </div>
      ${deck([['hill', 'Run it again'], ['home','Main menu']])}
    </div>`
  }
  if (run.park) {
    const title = free ? 'Session over' : won ? 'Clean sweep!' : 'Time’s up!'
    const info = free ? 'Take the same lines into the 75-second jam.' :
      won ? 'All five paws for Pup ’n’ Suds! Can you beat your best line?' :
      stage.goal + ' Switch tricks on a rail or hold Link when you land to build a bigger combo.'
    return `<div class="sheet recap">
      <div class="eyebrow">${stage.event} &nbsp; / &nbsp; Jam best &nbsp; ${number(parkBest)}</div>
      <h2>${title}</h2>
      <p>${info}</p>
      <div class="results">
        <div>${record ? 'New best!' : 'Score'}<strong>${number(score)}</strong></div>
        <div>${free ? 'Grinds' : 'Paws'}<strong>${free ? run.grinds : run.pawCount + ' / 5'}</strong></div>
        <div>Best combo<strong>${number(bestCombo)}</strong></div>
      </div>
      ${deck([['park', free ? 'Start jam' : 'Retry jam'], ['practice', 'Skate untimed'], ['home','Main menu']])}
    </div>`
  }
  const ending = !free && won && run.vert
  const head = free ? 'Session over' : !won ? 'So close!' : ending ? 'Soul skaters!' : 'Run cleared!'
  let message = free ? stage.name : !won ? stage.goal + ' ' + stage.tip : ending
    ? 'All $800, just in time. Dad’s got the mortgage check. The crew’s got a trophy. Tomorrow morning, we’re meeting at the pier just to skate.'
    : `+$${stage.prize} for the house! We’ve got $${savings(index+1)} of the $800 we need.`
  if (run.tape) message += ' Tape found!'
  const next = free ? ['free','Pick a spot'] : !won ? ['retry','Try again'] : ending ? ['free','Free skate'] : ['story','Next chapter']
  const stat = [
    ['Grinds',run.grinds], ['Place',['1st','2nd','3rd'][run.place-1]],
    ['Clear',run.cleared + ' / 8'], free ? ['Best combo', number(bestCombo)] : ['Crew calls', run.callCount],
  ][index]
  return `<div class="sheet recap">
    <div class="eyebrow">${stage.event} &nbsp; / &nbsp; ${free ? 'Free skate' : 'Story mode'}</div>
    <h2>${head}</h2>
    <p>${message}</p>
    <div class="results">
      <div>${record ? 'New best!' : 'Score'}<strong>${number(score)}</strong></div>
      <div>${stat[0]}<strong>${stat[1]}</strong></div>
      <div>Time<strong>${(run.finish ?? time).toFixed(2)}s</strong></div>
    </div>
    ${deck([next, ...(!free && !won ? [] : [['retry','Replay run']]), ['home','Main menu']])}
  </div>`
}
