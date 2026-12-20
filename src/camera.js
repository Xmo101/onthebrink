import * as THREE from 'three'
import { clamp,angleDelta,approach } from './motion.js'
import { halfWidth, halfLength } from './park-layout.js'

const { sin, cos, abs, max, min } = Math
const smooth = THREE.MathUtils.smoothstep

// Follow the ground and the airborne rider separately. A takeoff should
// move up through the frame, a downhill grade should carry the camera with it.
export class FollowCamera {
  constructor(camera) {
    this.camera = camera
  }

  reset(run) {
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
    this.boom = follow(this.boom,r.rush ? 1 : r.boost ? .53 : r.drafting ? .3 : 0,4)
    this.bank = follow(this.bank,steer,7)
    this.side = follow(this.side, r.grind ? 1 : r.playerAir ? .42 : 0,6)
    const fov = (r.vert ? 49.5 : r.park ? 57 : 53.5) + (portrait ? 15 : 0)
      + this.forward * (r.vert ? 3 : 6) + 4*this.boom
    if (abs(cam.fov-fov)>.009) {
      cam.fov=fov
      cam.updateProjectionMatrix()
    }
    const jitter = shake * sin(time*97)
    this.lift = follow(this.lift,jump,r.vert ? 12 : r.playerAir ? 7.2 : 10.5)
    if (r.vert) {
      // Drift round to the landing side as the skater gets above the deck.
      const high = smooth(y,4.3,8)
      const offset = (portrait ? 8.2 : 6.4) - high*.6
      cam.position.set(x+offset, 2.2 + this.lift*.76, -d*.77 + 1.45)
      cam.lookAt(x,1 + y*.74 + this.lift*.26,-d*.97)
      cam.rotateZ(.02 * r.direction * this.bank)
      return
    }

    const intro = r.hill ? 1-smooth(time,.2,2.35) : 0
    const slope = r.grade || 0
    this.grade = follow(this.grade,slope,5.5)
    if (r.park || r.hill) {
      const headingTarget = r.hill ? r.angle*.74 : r.angle
      this.chase += angleDelta(this.chase,headingTarget)*(cut ? 1 : 1-Math.exp(-(r.hill ? 7.8 : 12)*dt))
    } else this.chase = r.cruise ? -heading : 0

    // Aim past a shoulder so the rider never completely hides the next rail.
    const dx=sin(this.chase), dd=cos(this.chase)
    const behind = (r.hill ? 5.45 : r.park ? 4.8 : 4.6) + (portrait ? 1.1 : 0)
      + (r.hill ? 2.05 : .62)*this.forward + .43*this.boom + intro*1.8
    const side = (portrait ? .43 : 1)*(.42+1.13*this.side + this.bank*.48)
    let cx = x - dx*behind + dd*side
    let cd = d - dd*behind - dx*side
    let height = (r.hill ? 2.52 : r.park ? 2.58 : 2.27) + .34*this.forward - .27*this.side
    let cy = base + height + this.grade*dd*behind + this.lift*.76 + intro*1.77
    const aim = 3.55 + this.forward + intro*2.2
    let ty = base + 1.0 + jump*.36 + this.lift*.42 - this.grade*dd*aim + intro*.82
    if (r.park) {
      const deck = max(abs(cx)-halfWidth,abs(cd)-halfLength)
      cy = max(cy,height + 1.92*smooth(deck,-3.5,0))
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
    // Low-amplitude spring on the landing, with no steering lag in the rider.
    const kick = .09 * sin(r.impact*Math.PI)
    const aimSide = .13*side + .42*this.bank
    cam.position.set(cx + jitter,cy - kick + jitter,-cd)
    cam.lookAt(x+dx*aim+dd*aimSide,ty,-d-dd*aim+dx*aimSide)
    this.roll = follow(this.roll, this.bank*(r.park ? -.044 : -.028), 9)
    cam.rotateZ(this.roll+jitter*.12)
  }
}
