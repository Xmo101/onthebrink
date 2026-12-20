import { icon } from './icons.js'
import { clamp, balanceTime } from './motion.js'
import { halfWidth, halfLength, parkRails, parkRamps } from './park-layout.js'
import './hud.css'

const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits:0 }).format
const moves = { spin:'Z Spin', grab:'X Grab', flip:'C Flip' }
const padMoves = { spin:'X Spin', grab:'Y Grab', flip:'B Flip' }
const touchMoves = { spin:'Spin', grab:'Grab', flip:'Flip' }

// The map stays north-up. Mark the actual rails, launches and remaining paws.
function map(r) {
  const feature = f => `<rect x="${-(f.width || 1)/2}" y="${-f.length/2}" width="${f.width || 1}" height="${f.length}"
    transform="translate(${f.x} ${-f.d}) rotate(${f.angle * 180/Math.PI})"/>`
  return `<svg class="radar" viewBox="-${halfWidth} -${halfLength} ${halfWidth*2} ${halfLength*2}" aria-hidden="true">
    <g fill="#ec936d">${parkRamps.map(feature).join('')}</g>
    <g fill="#afcfea">${parkRails.map(feature).join('')}</g>
    ${r.paws.map(paw => `<circle cx="${paw.x}" cy="${-paw.d}" r="3.6" fill="#ffdf16"/>`).join('')}
    <line class="guide" hidden/>
    <path d="M0 -6L4 4L0 2L-4 4Z" fill="#5bffec" stroke="#091328" stroke-width="1"/>
  </svg>`
}
const pad = n => String(Math.floor(n)).padStart(2,'0')
const control = (key, label, name = label) =>
  `<button data-input="${key}" aria-label="${name}">${label}</button>`
const text = (element, value) => {
  if (element.textContent !== value) element.textContent = value
}
export class HUD {
  constructor(el, input) {
    this.el = el
    this.touch = window.matchMedia('(pointer:coarse)')
    let pointer, originX, turn
    this.stopDrag = () => { pointer = turn = null; this.analog = 0 }
    const steer = (key, amount = 0) => {
      this.analog = amount
      if (turn === key) return
      if (turn) input(turn,false)
      turn = key
      if (turn) input(turn,true)
      for (const direction of ['left','right']) {
        el.querySelector('[data-input="'+direction+'"]')?.classList.toggle('held',key === direction)
      }
    }
    el.addEventListener('pointerdown', e => {
      const button = e.target.closest('[data-input]')
      if (!button) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      if (button.dataset.input === 'push') {
        pointer = e.pointerId
        originX = e.clientX
      }
      input(button.dataset.input, true)
      button.classList.add('held')
    })
    // Drag on the accelerator to carve without lifting your thumb.
    el.addEventListener('pointermove', e => {
      if (pointer !== e.pointerId) return
      const x = e.clientX - originX
      const amount = Math.sign(x)*clamp((Math.abs(x)-8)/48)
      steer(amount < 0 ? 'left' : amount > 0 ? 'right' : null, amount)
    })
    el.addEventListener('lostpointercapture', e => {
      if (e.pointerId === pointer) {
        steer(null)
        pointer = null
      }
      if (!e.target.dataset.input) return
      e.target.classList.remove('held')
      input(e.target.dataset.input, false)
    })
    el.addEventListener('contextmenu', e => e.preventDefault())
  }

  visible(on) {
    this.el.hidden = !on
    if (!on) this.stopDrag()
    if (!on) this.el.querySelectorAll('.held').forEach(button => button.classList.remove('held'))
  }

  init(run) {
    this.run = run
    this.message = ''
    this.until = this.tapeUntil = 0
    const { vert, index, free, cruise, park, stage } = run
    this.practice = park && free
    this.nextPaw = null
    this.el.classList.toggle('practice',this.practice)
    const target = !free && (park || vert || index === 0) ? stage.target : null
    const event = this.practice ? 'Free session' : free ? 'Free skate' : run.trial ? 'Downhill run' : stage.event
    const checkpoint = park ? icon('star') : vert ? icon('bolt') : index === 0 ? icon('skate') : icon('flag')
    this.el.innerHTML = `
      <div class="readout">
        <div class="event">${icon('skate')}${event}</div>
        <div class="location">
          <strong>${stage.name}</strong>
          ${free ? '' : '<span>' + stage.goal + '</span>'}
        </div>
        <div class="score"><strong></strong><span>${target ? '/ ' + fmt(target) : 'PTS'}</span></div>
      </div>
      ${this.practice ? '' : `<div class="clock">
        <div class="task">${checkpoint}<b></b></div>
        <div class="time"></div>
        ${(vert || park) && free ? '' : '<div class="track"><div></div><i></i><i></i></div>'}
      </div>`}
      <div class="speed"><strong></strong><span>mph</span></div>
      ${park && !free ? map(run) : ''}
      <div class="energy"></div>
      <div class="found-tape"></div>
      <div class="feedback">
        <div class="balance"><b>Wheelie</b><i></i><span>Jump or release</span></div>
        <div class="notice"></div>
        <div class="combo"><span></span><strong></strong></div>
      </div>
      <div class="hotkeys">
        ${vert ? '' : '<span><kbd>↑</kbd> Push</span><span><kbd>←</kbd><kbd>→</kbd> Steer</span>'}
        ${cruise ? '<span><kbd>R</kbd> Turn</span>' : ''}
        <span><kbd>Space</kbd> ${vert ? 'Pump' : 'Jump'}</span>
        <span><kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd> Tricks</span>
        ${vert ? '' : '<span><kbd>Shift</kbd> Link</span>'}
      </div>
      <div class="hotkeys padkeys">
        ${vert ? '' : '<span><kbd>RT</kbd> Push</span><span><kbd>L</kbd> Steer</span>'}
        <span><kbd>A</kbd> ${vert ? 'Pump' : 'Jump'}</span>
        <span><kbd>X</kbd><kbd>Y</kbd><kbd>B</kbd> Tricks</span>
        ${vert ? '' : '<span><kbd>LB</kbd> Link</span>'}
      </div>
      <div class="touch move">
        ${control('left',icon('arrows'),'Steer left')}${control('right',icon('arrows'),'Steer right')}
        ${control('push',icon('bolt'),'Accelerate')}${control('brake','Brake')}
        ${cruise ? control('reverse','Turn') : ''}
      </div>
      <div class="touch moves">
        ${control('spin','Spin')}${control('grab','Grab')}${control('flip','Flip')}
        ${vert ? '' : control('link','Link','Hold to link tricks')}
        ${control('jump',vert ? 'Pump' : 'Jump')}
      </div>
      <div class="intro"><strong></strong></div>`
    this.pips = [...this.el.querySelectorAll('.track i')]
    this.pips.forEach((pip,i) => pip.hidden = !run.rivals[i])
    this.paws = [...this.el.querySelectorAll('.radar circle')]
    this.refs = {}
    for (const selector of ['.score strong','.task b','.time','.track div','.readout','.speed strong','.notice','.found-tape','.hotkeys','.combo','.combo span','.combo strong','.intro','.intro strong','.guide','.energy','.balance','.balance i','.radar path']) {
      this.refs[selector] = this.el.querySelector(selector)
    }
  }

  event(name, value, label) {
    if (name === 'tape') {
      text(this.refs['.found-tape'], 'VHS  /  ' + value)
      this.tapeUntil = this.run.time + 2.8
    }
    if (name === 'bank') {
      this.notify(label + '   +' + fmt(value))
    }
    if (name === 'goal' && this.run.park && !this.practice) {
      this.tapeUntil = this.run.time + 1.4
      text(this.refs['.found-tape'], value + '  +1,000')
    }
    if (name === 'break') this.notify('Lost balance!', true)
    if (name === 'hit') this.notify(value.type === 'gravel' ? 'Loose gravel!' : 'Wipeout!', true)
  }

  notify(message, bad = false) {
    this.message = message
    this.urgent = bad
    this.until = this.run.time + 1.15
    this.refs['.notice'].classList.toggle('bad', bad)
  }

  // Keep the hint on the map. Retain a nearby target between two close
  // calls so the heading does not flick back and forth as you skate.
  guide(r) {
    const e = this.refs
    e['.radar path'].setAttribute('transform', 'translate('+r.x+' '+(-r.d)+') rotate('+r.angle*180/Math.PI+')')
    let distance = Infinity, closest
    this.paws.forEach((pip,i) => {
      const p = r.paws[i]
      pip.style.display = p.used ? 'none' : ''
      if (p.used) return
      const meters = Math.hypot(p.x-r.x,p.d-r.d) - (this.nextPaw === p ? 1.5 : 0)
      if (meters < distance) { closest = p; distance = meters }
    })
    this.nextPaw = closest
    const line = e['.guide']
    line.toggleAttribute('hidden',!closest || !r.pawCount)
    if (closest && r.pawCount) {
      line.setAttribute('x1',r.x)
      line.setAttribute('y1',-r.d)
      line.setAttribute('x2',closest.x)
      line.setAttribute('y2',-closest.d)
    }
  }

  progress(r,e) {
    const limit = r.vert || r.park ? r.stage.seconds : r.hill || (r.index === 2 && r.sponsored) ? r.stage.limit : 0
    const seconds = limit && !r.free ? Math.max(0, Math.ceil(limit - (r.finish ?? r.time))) : r.time
    text(e['.time'], pad(seconds / 60) + ':' + pad(seconds % 60))
    e['.time'].classList.toggle('urgent', !!limit && !r.free && seconds <= 10)
    let task
    if (r.trial) task = fmt(Math.max(0,r.stage.length - r.d)) + ' m to pier'
    else if (r.park) task = 'Paws ' + r.pawCount + '/' + r.paws.length
    else if (r.index === 0) task = r.free ? 'Free skate' : 'Rails ' + Math.min(2,r.grinds) + '/2'
    else if (r.index === 1) task = ['1st','2nd','3rd'][r.place-1] + ' / 3'
    else if (r.index === 2) task = r.sponsored ? 'Time trial' : r.cleared + ' / ' + (r.free ? 8 : 6) + ' clear'
    else task = r.free ? 'Free skate' : 'Calls ' + Math.min(4,r.callCount) + '/4'
    text(e['.task b'], task)
    e['.task b'].parentElement.classList.toggle('completed', !r.free && r.index !== 1 && r.metGoal())
    if (r.park) this.guide(r)
    if (e['.track div']) {
      const progress = r.vert || r.park ? 1 - r.time / limit : r.d / r.stage.length
      e['.track div'].style.transform = 'scaleX('+clamp(progress)+')'
      this.pips.forEach((pip,i) => {
        if (!pip.hidden) pip.style.left = (clamp(r.rivals[i].d / r.stage.length)*100) + '%'
      })
    }
  }

  draw(countdown) {
    const r = this.run, e = this.refs
    if (!this.practice) this.progress(r,e)
    text(e['.score strong'],fmt(r.score))
    const moving = r.time >= 2 || !!r.score || !!r.pending
    e['.readout'].classList.toggle('rolling',moving)
    e['.found-tape'].hidden = this.tapeUntil < r.time || !this.tapeUntil
    if (r.time > 3 || r.pending || r.inputX || this.until || (this.practice && r.speed > 10))
      e['.hotkeys'].classList.add('faded')
    text(e['.speed strong'],String(Math.round(r.speed * 2.237)))
    e['.intro'].hidden = countdown <= 0 || this.practice
    if (countdown > 0) text(e['.intro strong'],String(Math.ceil(countdown)))
    e['.balance'].hidden = !r.manual
    if (r.manual) e['.balance i'].style.transform = 'scaleX('+r.manual/balanceTime+')'
    let energy = r.rush ? 'Soul Rush' : r.drafting ? 'Draft' : r.boost ? 'Boost' : ''
    if (r.vert && !r.free) {
      const labels = this.el.classList.contains('gamepad') ? padMoves : this.touch.matches ? touchMoves : moves
      energy = r.call.map(k => r.airTricks.includes(k) && r.playerAir ? '✓' : labels[k]).join(' + ')
    }
    text(e['.energy'], energy)
    e['.combo'].hidden = !r.pending
    if (r.pending) {
      const line = r.combo.slice(-2).join('  /  ')
      const mult = r.multiplier > 1 ? ' ×' + r.multiplier : ''
      text(e['.combo span'], line)
      text(e['.combo strong'], fmt(r.raw) + mult)
    }
    text(e['.notice'], r.time < this.until && (this.urgent || !r.pending) ? this.message : '')
  }
}
