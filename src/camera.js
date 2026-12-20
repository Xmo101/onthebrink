import * as THREE from 'three'
import { clamp,angleDelta,approach } from './motion.js'
import { halfWidth, halfLength } from './park-layout.js'
import { parkHeight } from './park.js'

const { sin, cos, abs, max, min } = Math
const smooth = THREE.MathUtils.smoothstep

// Follow the ground and the airborne rider separately. A takeoff should
// move up through the frame, a downhill grade should carry the camera with it.
export class FollowCamera {
  constructor(camera) {
    this.camera = camera
  }

  reset(run) {
    this.orbit = this.pitch = this.airDistance = 0
    this.chase = run.angle
    this.grade = run.grade || 0
    this.clearance = this.lift = this.boom = this.bank = this.forward = this.side = this.roll = 0
    this.lastD = null
  }

  update(r,dt,x,y,d,heading,shake) {
    const cam = this.camera
    const portrait = cam.aspect < 1
    const { steer, speed, time } = r
    const base = r.base || 0
    const jump = Math.max(0,y-base)
    const cut = this.lastD === null || abs(this.lastD-d) > 8
    this.lastD = d
    const follow = (v,target,k) => cut ? target : approach(v,target,k,dt)
    // Build speed progressively. Zoom eases back in after a fast line.
    const pace = smooth(speed,3,r.hill ? 26 : 22)
    this.forward = follow(this.forward, pace,4)
    this.boom = follow(this.boom, smooth(speed,15,28),3)
    this.airDistance = follow(this.airDistance, smooth(jump,.15,4),5)
    let look = r.look || 0
    if (!r.park && !r.vert) {
      // Orbit towards open space beside a wall. A full lateral view
      // would otherwise place the lens in the skater's shoulder.
      const margin = (r.hill ? 17.6 : 5.85)-abs(x)
      const outside = Math.sign(x) * (r.direction || 1)
      if (margin < 3.6 && outside*look < 0) {
        const range = Math.asin(clamp(margin/5))
        look = abs(look)>2.3 ? -look : -outside*min(range,abs(look))
      }
    }
    this.orbit += angleDelta(this.orbit,look)*(cut ? 1 : 1-Math.exp(-(look ? 15 : 8)*dt))
    this.pitch = follow(this.pitch,r.lookPitch || 0,12)
    this.bank = follow(this.bank,steer,7)
    this.side = follow(this.side, r.grind ? 1 : r.playerAir ? .42 : 0,6)
    const fov = (r.vert ? 47 : r.park ? 49.5 : 51) + (portrait ? 11 : 0)
      + this.forward * (r.vert ? 2 : 5) + 2*this.boom + 1.5*this.airDistance
    if (abs(cam.fov-fov)>.009) {
      cam.fov=fov
      cam.updateProjectionMatrix()
    }
    const jitter = shake * sin(time*97)
    this.lift = follow(this.lift,jump,r.vert ? 12 : r.playerAir ? 7.2 : 10.5)
    if (r.vert) {
      // Drift round to the landing side as the skater gets above the deck.
      const high = smooth(y,4.3,8)
      const offset = (portrait ? 7.6 : 5.45) + high*.5
      const angle = .31 + .32*sin(this.orbit)
      cam.position.set(x+offset*cos(angle), 2.1 + this.lift*.79 + this.pitch, -d*.79 + offset*sin(angle))
      cam.lookAt(x,.98 + y*.62 + this.lift*.32,-d*.97)
      cam.rotateZ(.02 * r.direction * this.bank)
      return
    }

    const intro = r.hill ? 1-smooth(time,0,1.55) : 0
    const slope = r.grade || 0
    this.grade = follow(this.grade,slope,5.5)
    if (r.park || r.hill) {
      // Ease the arc over a wall air. The lens turns at a more even rate
      // than the body, which snaps to face the transition on re-entry.
      const wall = r.park && r.wall
      const headingTarget = wall ? wall.start+(wall.turn+wall.steer)*r.flight/r.duration :
        r.hill ? r.angle*.78 : r.facing ?? r.angle
      this.chase += angleDelta(this.chase,headingTarget)*(cut ? 1 : 1-Math.exp(-(r.hill ? 8.4 : wall ? 12 : 10)*dt))
    } else this.chase = r.cruise ? -heading : 0

    // Aim past a shoulder so the rider never completely hides the next rail.
    const dx=sin(this.chase+this.orbit), dd=cos(this.chase+this.orbit)
    const behind = (r.hill ? 4.75 : r.park ? 3.48 : 3.68) + (portrait ? 1.05 : 0)
      + (r.hill ? 1.45 : .78)*this.forward + .33*this.boom + intro*1.36 + this.airDistance*.91
    const side = (portrait ? .42 : 1)*(.69+.67*this.side + this.bank*.36)
    let cx = x - dx*behind + dd*side
    let cd = d - dd*behind - dx*side
    const height = (r.hill ? 2.04 : 1.56) + .48*this.forward - .14*this.side + this.pitch*1.04
    let cy = base + height + this.grade*dd*behind + this.lift*.78 + intro*1.28
    const aim = 2.45 + this.forward + intro*1.85
    const ty = base + .94 + jump*.38 + this.lift*.4 - this.grade*dd*aim + intro*.65 - this.pitch*.55
    let overLip = 0
    if (r.park) {
      const deck = max(abs(cx)-halfWidth,abs(cd)-halfLength)
      // Start moving toward the coping before the rider drops below it.
      // Raising a long boom after touchdown leaves the deck in the way.
      overLip = smooth(deck,-1.8,1.4)*(1-smooth(y,2.7,6.5))
      cx += overLip*(clamp(cx,-halfWidth-.4,halfWidth+.4)-cx)
      cd += overLip*(clamp(cd,-halfLength-.4,halfLength+.4)-cd)
      cy = max(cy, .75 + 3.06*smooth(deck,-4.5,.3) + (2.2+.5*max(0,y-1))*overLip)
      // Check the straight line from the skater's hips to the lens. A
      // ramp behind a stopped rider must not cover a low orbiting camera.
      let raise = 0
      for (let i=1; i<=7; i++) {
        const t = i/7
        const top = parkHeight(x+(cx-x)*t,d+(cd-d)*t)
        const line = y+.85+t*(cy-y-.85)
        raise = max(raise,min(3.2,(top+.18-line)/t))
      }
      this.clearance = follow(this.clearance,raise,raise>this.clearance ? 24 : 5)
      cy += this.clearance
    } else if (r.hill) {
      cx=clamp(cx,-17.6,17.6)
      // Test historical terrain along the boom. When a wall or a bus would
      // obscure the athlete, lift the lens before it crosses the obstacle.
      let obstacle = 0
      for (let i=1; i<=8; i++) {
        const t=i/8, px=x+(cx-x)*t, pd=d+(cd-d)*t
        const top = r.course.baseAt(pd) + r.course.surface(px,pd).h
        const line = y + 1 + t*(cy-y-1)
        obstacle=max(obstacle, min(4.4,(top+.37-line)/t))
      }
      this.clearance=follow(this.clearance,obstacle,obstacle ? 15 : 4)
      cy += this.clearance
    } else {
      cx = clamp(cx,-5.85,5.85)
    }
    // A slide towards the wall during an existing side shot can still
    // shorten the boom. Ease upwards and tilt down as a last resort.
    const near = r.park ? overLip*.85 : 1-smooth(Math.hypot(cx-x,cd-d),.7,3.3)
    if (!r.park) cy += 2.8*near
    // Low-amplitude spring on the landing, with no steering lag in the rider.
    const kick = .094 * sin(r.impact*Math.PI)*smooth(r.impactSpeed || 0,1,11) + .09*(r.loadJump || 0)
    const aimSide = .11*side + .36*this.bank
    // At the railings on a narrow course the boom shortens sideways.
    // Keep looking through the rider even when orbiting against a wall.
    const aimX = x + (r.park ? dx : (x-cx+dd*side)/behind)*aim + dd*aimSide
    cam.position.set(cx + jitter,cy - kick + jitter,-cd)
    cam.lookAt(aimX+(x-aimX)*near,ty+(y+.75-ty)*near,-d+(-dd*aim+dx*aimSide)*(1-near))
    this.roll = follow(this.roll, this.bank*(r.park ? -.044 : -.028), 9)
    cam.rotateZ(this.roll+jitter*.12)
  }
}
