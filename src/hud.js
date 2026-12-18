import { icon } from './icons.js'
import { clamp } from './run.js'
import './hud.css'

const fmt = n => Math.floor(n).toLocaleString('en-US')
const pad = n => String(Math.floor(n)).padStart(2,'0')
const control = (key, label, name = label) =>
  `<button data-input="${key}" aria-label="${name}">${label}</button>`
const text = (element, value) => {
  if (element.textContent !== value) element.textContent = value
}
export class HUD {
  constructor(el, input) {
    this.el = el
    el.addEventListener('pointerdown', e => {
      const button = e.target.closest('[data-input]')
      if (!button) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      input(button.dataset.input, true)
      button.classList.add('held')
    })
    el.addEventListener('lostpointercapture', e => {
      if (!e.target.dataset.input) return
      e.target.classList.remove('held')
      input(e.target.dataset.input, false)
    })
    el.addEventListener('contextmenu', e => e.preventDefault())
  }

  visible(on) {
    this.el.hidden = !on
  }

  init(run) {
    this.run = run
    this.message = ''
    this.until = this.tapeUntil = 0
    const { vert, index, free, cruise } = run
    const checkpoint = vert ? icon('bolt') : index === 0 ? icon('skate') : icon('flag')
    this.el.innerHTML = `
      <div class="wash"></div>
      <div class="readout">
        <div class="score"><span>SCORE</span> <strong></strong></div>
        <div class="task">${checkpoint}<b></b></div>
      </div>
      <div class="clock"><div class="time"></div>
        ${vert ? '' : '<div class="track"><div></div><i></i></div>'}
      </div>
      <div class="speed"><strong></strong><span>MPH</span><div class="gauge"><div></div></div></div>
      <div class="found-tape"></div>
      <div class="notice"></div>
      <div class="callout"></div>
      <div class="combo"></div>
      <div class="hotkeys">
        ${vert ? '' : '<span><kbd>←</kbd><kbd>→</kbd> Steer &nbsp; <kbd>↑</kbd> Push</span>'}
        ${cruise ? '<span><kbd>R</kbd> Turn</span>' : ''}
        <span><kbd>Space</kbd> ${vert ? 'Pump' : 'Jump'}</span>
        <span><kbd>Z</kbd> Spin <kbd>X</kbd> Grab <kbd>C</kbd> Flip</span>
      </div>
      <div class="touch move">
        ${control('left','◀︎','Steer left')}${control('right','▶︎','Steer right')}
        ${control('push',icon('bolt'),'Accelerate')}${control('brake','Brake')}
        ${cruise ? control('reverse','Turn') : ''}
      </div>
      <div class="touch moves">
        ${control('spin','Spin')}${control('grab','Grab')}${control('flip','Flip')}
        ${control('jump',vert ? 'Pump' : 'Jump')}
      </div>
      <div class="intro">
        <strong></strong>
        <span>${free ? run.stage.name : run.stage.goal}</span>
      </div>`
    this.refs = {}
    for (const selector of ['.score strong','.task b','.time','.track div','.track i','.speed strong','.gauge div','.notice','.found-tape','.hotkeys','.combo','.intro','.intro strong','.intro span','.wash','.callout']) {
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
    if (name === 'clear' && !this.run.sponsored) this.notify('Clean line!')
    if (name === 'hit') this.notify(value.type === 'gravel' ? 'Loose gravel!' : 'Wipeout!', true)
    if (name === 'trick') this.refs['.combo'].animate?.([{scale:1.25},{scale:1}],180)
  }

  notify(message, bad = false) {
    this.message = message
    this.until = this.run.time + 1.15
    this.refs['.notice'].classList.toggle('bad', bad)
  }

  draw(countdown) {
    const r = this.run, e = this.refs
    const goal = r.stage.target || 0
    const limit = r.vert ? r.stage.seconds : r.index === 2 && r.sponsored ? r.stage.limit : 0
    const seconds = limit && !r.free ? Math.max(0, Math.ceil(limit - (r.finish ?? r.time))) : r.time
    text(e['.time'], pad(seconds / 60) + ':' + pad(seconds % 60))
    text(e['.score strong'],fmt(r.score))
    const place = r.index === 1 && r.metGoal() ? '1ST / 2' : '2ND / 2'
    const task = [
      r.free ? 'FREE SKATE' : (r.grinds ? 'GRIND ✓' : 'GRIND 0/1') + '  •  1,800',
      place,
      r.sponsored ? 'TIME TRIAL' : r.cleared + ' / ' + (r.free ? 8 : 6) + ' CLEAR',
      r.free ? 'FREE SKATE' : 'X-BLADZ  ' + fmt(goal)
    ][r.index]
    text(e['.task b'], task)
    e['.task b'].parentElement.classList.toggle('completed', !r.free && r.index !== 1 && r.metGoal())
    e['.found-tape'].hidden = this.tapeUntil < r.time || !this.tapeUntil
    e['.hotkeys'].classList.toggle('faded',r.time > 8)
    if (!r.vert) {
      e['.track div'].style.transform = 'scaleX('+clamp(r.d/r.stage.length)+')'
      e['.track i'].style.left = (r.index === 1 ? clamp(r.rival.d / r.stage.length)*100 : 100) + '%'
    }
    text(e['.speed strong'],String(Math.round(r.speed * 2.237)))
    e['.gauge div'].style.transform = 'scaleX(' + clamp(r.speed / 25) + ')'
    e['.intro'].hidden = countdown < -.6
    if (countdown > -.6) {
      text(e['.intro strong'],countdown <= 0 ? 'Go!' : String(Math.ceil(countdown)))
      e['.intro span'].hidden = countdown <= 0
    }
    e['.wash'].className = 'wash' + (r.boost ? ' boosted' : r.hit > .6 ? ' hurt' : '')
    const moves = r.combo.length > 3 ? '… + ' + r.combo.slice(-2).join(' + ') : r.combo.join(' + ')
    const mult = r.multiplier > 1 ? ' ×' + r.multiplier : ''
    text(e['.combo'], r.pending ? moves + '   ' + fmt(r.raw) + mult : '')
    text(e['.notice'], r.time < this.until && !r.pending ? this.message : '')
    const hint = r.playerAir && r.score < 1200 ? 'Pull a trick!' :
      !r.free && r.index === 0 && !r.grinds && r.d > 124 && r.d < 155 ? 'Ride the middle rail!' :
      r.index === 1 && r.time > 2 && r.time < 4 && r.speed < 15 ? 'Hold accelerate!' : ''
    text(e['.callout'], !r.pending && r.time >= this.until ? hint : '')
  }
}
