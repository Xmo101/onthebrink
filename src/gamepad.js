import { clamp } from './motion.js'

// A small dead zone filters worn sticks. Keep the first third of their
// travel gentle enough to make a one-skate-width correction onto a rail.
export function axis(value = 0) {
  const n = clamp((Math.abs(value)-.14)/.86)
  return Math.sign(value) * n*(.52+.48*n) || 0
}

const actions = ['jump','flip','spin','grab','link','lookBack','brake','push','hud','pause','marker','reset']
export class GamepadInput {
  constructor(send) {
    this.send = send
    this.down = new Set()
    this.steer = this.lookX = this.lookY = this.push = this.brake = 0
  }

  update(pad) {
    const button = i => pad?.buttons[i]
    this.steer = axis(pad?.axes[0])
    this.lookX = axis(pad?.axes[2])
    this.lookY = axis(pad?.axes[3])
    this.push = clamp(((button(7)?.value || 0)-.04)/.96)
    this.brake = clamp(((button(6)?.value || 0)-.04)/.96)
    for (let i=0;i<actions.length;i++) {
      const key = actions[i]
      this.set(key, i===6 || i===7 ? this[key]>0 : !!button(i)?.pressed)
    }
    const vertical = pad?.axes[1] || 0
    this.set('up',vertical < -.6 || button(12)?.pressed)
    this.set('down',vertical > .6 || button(13)?.pressed)
    this.set('left',button(14)?.pressed)
    this.set('right',button(15)?.pressed)
    this.set('previous',this.steer < -.64)
    this.set('next',this.steer > .64)
  }

  set(key, pressed) {
    if (this.down.has(key) === !!pressed) return
    if (pressed) this.down.add(key)
    else this.down.delete(key)
    this.send(key,!!pressed)
  }
}

// Reading restricted gamepad state can throw in an embedded browser.
export function pollGamepad(pad, disconnected) {
  let id = null
  const poll = () => {
    let active
    try {
      active = Array.from(navigator.getGamepads?.() || []).find(p=>p?.connected && p.mapping==='standard')
    } catch { /* keyboard, pointer and touch stay available */ }
    const lost = id != null && !active
    id = active?.index
    pad.update(active)
    if (lost) disconnected()
    if (active) requestAnimationFrame(poll)
  }
  window.addEventListener('gamepadconnected',()=>{ if (id == null) poll() })
  poll()
}
