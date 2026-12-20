import { icon } from './icons.js'
import { clamp, balanceTime } from './motion.js'
import { halfWidth, halfLength, parkRails, parkRamps } from './park-layout.js'
import './hud.css'

const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits:0 }).format
const moves = { spin:'Z Spin', grab:'X Grab', flip:'C Flip' }
const touchMoves = { spin:'Spin', grab:'Grab', flip:'Flip' }

// The map stays north-up. Mark the actual rails, launches and remaining paws.
function map(r) {
  const feature = f => `<rect x="${-(f.width || 1)/2}" y="${-f.length/2}" width="${f.width || 1}" height="${f.length}"
    transform="translate(${f.x} ${-f.d}) rotate(${f.angle * 180/Math.PI})"/>`
  return `<svg class="radar" viewBox="-${halfWidth} -${halfLength} ${halfWidth*2} ${halfLength*2}" aria-hidden="true">
    <g fill="#ec936d">${parkRamps.map(feature).join('')}</g>
    <g fill="#afcfea">${parkRails.map(feature).join('')}</g>
    ${r.paws.map(paw => `<circle cx="${paw.x}" cy="${-paw.d}" r="3.6" fill="#ffdf16"/>`).join('')}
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
    this.touch = window.matchMedia('(pointer:coarse), (max-width:740px)')
    let pointer, originX, turn
    this.stopDrag = () => { pointer = turn = null }
    const steer = key => {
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
      steer(x < -15 ? 'left' : x > 15 ? 'right' : null)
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
    const target = !free && (park || vert || index === 0) ? stage.target : null
    const event = free ? 'Free skate' : run.trial ? 'Downhill run' : stage.event
    const checkpoint = park ? icon('star') : vert ? icon('bolt') : index === 0 ? icon('skate') : icon('flag')
    this.el.innerHTML = `
      <div class="wash"></div>
      <div class="readout">
        <div class="event">${icon('skate')}${event}</div>
        <div class="location">
          <strong>${stage.name}</strong>
          ${free ? '' : '<span>' + stage.goal + '</span>'}
        </div>
        <div class="score"><strong></strong><span>${target ? '/ ' + fmt(target) : 'PTS'}</span></div>
      </div>
      <div class="clock">
        <div class="task">${checkpoint}<b></b></div>
        <div class="time"></div>
        ${(vert || park) && free ? '' : '<div class="track"><div></div><i></i><i></i></div>'}
      </div>
      <div class="speed"><strong></strong><span>MPH</span></div>
      ${park ? map(run) : ''}
      <div class="energy"></div>
      <div class="found-tape"></div>
      <div class="feedback">
        <div class="balance"><b>Wheelie</b><i></i><span>Jump or release</span></div>
        <div class="callout"></div>
        <div class="notice"></div>
        <div class="combo"><span></span><strong></strong></div>
      </div>
      <div class="hotkeys">
        ${vert ? '' : '<span><kbd>←</kbd><kbd>→</kbd> Steer &nbsp; <kbd>↑</kbd> Push <kbd>↓</kbd> Brake</span>'}
        ${cruise ? '<span><kbd>R</kbd> Turn</span>' : ''}
        <span><kbd>Space</kbd> ${vert ? 'Pump' : 'Jump / Pump'}</span>
        <span><kbd>Z</kbd> Spin <kbd>X</kbd> Grab <kbd>C</kbd> Flip</span>
        ${vert ? '' : '<span><kbd>Shift</kbd> Link</span>'}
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
    for (const selector of ['.score strong','.task b','.time','.track div','.readout','.speed strong','.notice','.found-tape','.hotkeys','.combo','.combo span','.combo strong','.intro','.intro strong','.wash','.callout','.energy','.balance','.balance i','.radar path']) {
      this.refs[selector] = this.el.querySelector(selector)
    }
  }

  event(name, value, label) {
    if (name === 'tape') {
      text(this.refs['.found-tape'], 'VHS  /  ' + value)
      this.tapeUntil = this.run.time + 2.8
    }
    if (name === 'bank') {
      const r = this.run
      const streak = r.chain > 1 ? '  •  Streak ' + r.chain : ''
      this.notify(label + '  +' + fmt(value) + streak)
    }
    if (name === 'goal' && this.run.park) {
      this.tapeUntil = this.run.time + 1.4
      text(this.refs['.found-tape'], value + '  +1,000')
    }
    if (name === 'break') this.notify('Lost balance!', true)
    if (name === 'clear' && !this.run.sponsored) this.notify('Clean line!')
    if (name === 'hit') this.notify(value.type === 'gravel' ? 'Loose gravel!' : 'Wipeout!', true)
    if (name === 'trick' || name === 'switch' || name === 'perfect') this.refs['.combo'].animate?.([{scale:1.25},{scale:1}],180)
  }

  notify(message, bad = false) {
    this.message = message
    this.until = this.run.time + 1.15
    this.refs['.notice'].classList.toggle('bad', bad)
  }

  draw(countdown) {
    const r = this.run, e = this.refs
    const limit = r.vert || r.park ? r.stage.seconds : r.hill || (r.index === 2 && r.sponsored) ? r.stage.limit : 0
    const seconds = limit && !r.free ? Math.max(0, Math.ceil(limit - (r.finish ?? r.time))) : r.time
    text(e['.time'], pad(seconds / 60) + ':' + pad(seconds % 60))
    text(e['.score strong'],fmt(r.score))
    e['.readout'].classList.toggle('rolling', r.time >= 2 || !!r.score || !!r.pending)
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
    e['.found-tape'].hidden = this.tapeUntil < r.time || !this.tapeUntil
    e['.hotkeys'].classList.toggle('faded', r.time > 7 || !!r.pending || !!this.until)
    if (r.park) {
      e['.radar path'].setAttribute('transform', 'translate('+r.x+' '+(-r.d)+') rotate('+r.angle*180/Math.PI+')')
      this.paws.forEach((pip,i) => pip.style.display = r.paws[i].used ? 'none' : '')
    }
    if (e['.track div']) {
      const progress = r.vert || r.park ? 1 - r.time / limit : r.d / r.stage.length
      e['.track div'].style.transform = 'scaleX('+clamp(progress)+')'
      this.pips.forEach((pip,i) => {
        if (!pip.hidden) pip.style.left = (clamp(r.rivals[i].d / r.stage.length)*100) + '%'
      })
    }
    text(e['.speed strong'],String(Math.round(r.speed * 2.237)))
    e['.intro'].hidden = countdown < -.6
    if (countdown > -.6) {
      text(e['.intro strong'],countdown <= 0 ? 'Go!' : String(Math.ceil(countdown)))
    }
    const wash = 'wash' + (r.rush ? ' rushing' : r.boost ? ' boosted' : r.hit > .6 ? ' hurt' : '')
    if (e['.wash'].className !== wash) e['.wash'].className = wash
    e['.balance'].hidden = !r.manual
    if (r.manual) e['.balance i'].style.transform = 'scaleX('+r.manual/balanceTime+')'
    let energy = r.rush ? 'Soul Rush!' : r.drafting ? 'Drafting' : r.boost ? 'Boost' : ''
    if (r.vert && !r.free) {
      const labels = this.touch.matches ? touchMoves : moves
      energy = r.call.map(k => r.airTricks.includes(k) && r.playerAir ? '✓' : labels[k]).join(' + ')
    }
    text(e['.energy'], energy)
    e['.combo'].hidden = !r.pending
    if (r.pending) {
      const line = r.combo.length > 3 ? '… + ' + r.combo.slice(-2).join(' + ') : r.combo.join(' + ')
      const mult = r.multiplier > 1 ? ' ×' + r.multiplier : ''
      text(e['.combo span'], line)
      text(e['.combo strong'], fmt(r.raw) + mult)
    }
    text(e['.notice'], r.time < this.until && !r.pending ? this.message : '')
    const hint = r.manual ? '' :
      r.park && r.speed < 4 && !r.playerAir ? (this.touch.matches ? 'Slide on the bolt to skate' : 'Hold ↑ to skate') :
      r.grind && r.style === 'Soul Grind' ? 'Tap a trick to switch grinds' :
      r.onRamp || (r.vert && !r.playerAir && r.tilt > 0) ? 'Pump now!' :
      r.playerAir && !r.pending && r.score < 1200 ? 'Pull a trick!' :
      r.park && r.time < 8 && !r.playerAir && !r.grind ?
        (this.touch.matches ? 'Slide on the bolt to steer' : 'Follow the gold paws') :
      r.hill && r.playerAir && !r.airTricks.length && !r.hit && r.vy > -3 ? (this.touch.matches ? 'Tap Spin, Grab or Flip!' : 'Z spin, X grab, C flip!') :
      r.hill && r.index === 0 && r.grinds < 2 && r.time > 5 && !r.grind && !r.playerAir ? 'Line up with a rail to grind!' :
      r.index === 1 && r.time > 2 && r.time < 4 && r.speed < 15 ? 'Hold accelerate!' : ''
    text(e['.callout'], (r.grind || !r.pending && r.time >= this.until) && countdown < -.45 ? hint : '')
  }
}
