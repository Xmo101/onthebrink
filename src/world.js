import * as THREE from 'three'
import { createSkater } from './skater.js'
import { buildBoardwalk } from './boardwalk.js'
import { buildSchool } from './school.js'
import { buildVert } from './vert.js'
import { addProps } from './props.js'
import { buildCanyon } from './canyon.js'
import { coast, bendCanyon, cassette } from './scenery.js'
import { clamp } from './motion.js'
import { createRiderShadow } from './rider-shadow.js'
import { parkHeight } from './park.js'
import { buildParkEnvironment } from './park-environment.js'
import { buildParkSurfaces } from './park-surfaces.js'
import { createOptics } from './optics.js'
import { FollowCamera } from './camera.js'
import { buildHill } from './hill-view.js'
import { createScuffs } from './trails.js'
import { createPaws } from './paws.js'

const builders = [buildBoardwalk, buildSchool, buildCanyon, buildVert]
const ease = (v, target, dt, rate = 9) => THREE.MathUtils.lerp(v, target, 1 - Math.exp(-rate * dt))
const { PI, sin, cos } = Math

function createRider(scene, run, rival = false, alternate = false) {
  const sponsored = run.index === 1 ? rival : run.index === 2 && run.sponsored
  const rider = createSkater(rival, sponsored, !rival && run.silver, alternate)
  const pivot = new THREE.Group()
  const mount = new THREE.Group()
  rider.root.position.y = -.78
  pivot.position.y = .78
  pivot.add(rider.root)
  mount.add(pivot)
  scene.add(mount)
  const actor = { ...rider,pivot,mount }
  actor.shadow = createRiderShadow(scene,actor)
  return actor
}

function sparks(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial(), 96)
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const bits = []
  const axis = new THREE.Vector3(0,1,0), tangent = new THREE.Vector3()
  const hot = [0xffac38,0xffde71,0xffffd8]
  let residue = 0
  function scrape(r,x,y,z,dt) {
    // Emit per metre. A lower frame rate still leaves a continuous streak.
    residue += Math.min(6,r.speed*dt*3.2)
    const dx = Math.sin(r.angle), dz = -Math.cos(r.angle)
    while (residue>=1) {
      residue--
      const behind = Math.random()*dt*r.speed
      const spray = (Math.random()-.5)*4.6
      const v = 1+4*Math.random()
      bits.push({x:x-behind*dx,y:y+.04,z:z-behind*dz,
        vx:dz*spray - dx*v, vy:Math.random()*2.9, vz:-dx*spray - dz*v,
        life:.09+Math.random()*.23, c:hot[Math.floor(3*Math.random())]})
    }
  }
  function update(dt) {
    mesh.count = 0
    for (let i=bits.length-1; i>=0; i--) {
      const p = bits[i]
      p.life -= dt
      if (p.life < 0 || mesh.count >= 96) { bits.splice(i,1); continue }
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= 10 * dt
      dummy.position.set(p.x,p.y,p.z)
      tangent.set(p.vx,p.vy,p.vz).normalize()
      dummy.quaternion.setFromUnitVectors(axis,tangent)
      dummy.scale.set(.047,.42,.047).multiplyScalar(p.life)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count,dummy.matrix)
      mesh.setColorAt(mesh.count++,color.set(p.c))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return { scrape,update }
}

export class World {
  constructor(el, sky) {
    this.panorama = sky
    this.renderer = new THREE.WebGLRenderer({ antialias:false, powerPreference:'high-performance' })
    el.append(this.renderer.domElement)
    this.camera = new THREE.PerspectiveCamera(62,1,.075,450)
    this.follow = new FollowCamera(this.camera)
    this.render = createOptics(this.renderer)
    this.resize()
  }

  resize() {
    const w = innerWidth, h = innerHeight
    this.camera.aspect = w/h
    this.camera.updateProjectionMatrix()
    this.baseRatio = Math.min(1.6, Math.max(1,devicePixelRatio), Math.sqrt(1650000/(w*h)))
    this.minRatio = Math.min(this.baseRatio, Math.max(.5, Math.min(.8,Math.sqrt(420000/(w*h)))))
    this.samples = this.frameTime = this.fastSamples = 0
    this.effects = true
    this.renderer.setPixelRatio(this.baseRatio)
    this.renderer.setSize(w,h,false)
    if (this.scene) this.draw(0)
  }

  clear() {
    if (!this.scene) return
    const assets = new Set()
    this.scene.traverse(object => {
      if (object.isInstancedMesh || object.isLight) object.dispose()
      if (object.skeleton) assets.add(object.skeleton)
      if (object.geometry) assets.add(object.geometry)
      if (!object.material) return
      for (const mat of [object.material].flat()) {
        assets.add(mat)
        for (const value of Object.values(mat)) if (value?.isTexture) assets.add(value)
      }
    })
    for (const resource of assets) resource.dispose()
    this.scene = this.run = this.player = this.opponents = this.scuffs = this.paws = this.fx = this.animate = this.props = null
    this.sky = this.tape = this.bend = this.sun = null
    this.renderer.renderLists.dispose()
  }

  load(run) {
    // Restarts reuse the scene, textures and compiled programs.
    const previous = this.run
    if (previous && previous.index === run.index && !previous.hill === !run.hill && previous.silver === run.silver &&
        previous.free === run.free && previous.sponsored === run.sponsored) {
      this.run = run
      this.fx.update(1)
      this.resetView()
      return
    }
    this.clear()
    this.run = run
    const scene = this.scene = new THREE.Scene()
    const light = this.sun = new THREE.DirectionalLight(0xffd49e,3.0)
    light.position.set(-45,38,-36)
    scene.add(light, light.target, new THREE.HemisphereLight(0xf0f3ff,0xc09b9a,1.76))
    if (run.park) {
      this.animate = buildParkEnvironment(scene)
      buildParkSurfaces(scene)
      if (!run.free) this.paws = createPaws(scene,run)
    } else if (run.hill) {
      this.animate = buildHill(scene,run.course,this.panorama)
    } else {
      this.animate = builders[run.index](scene,run.stage.length)
      if (!run.vert) this.props = addProps(scene,run)
      this.tape = cassette(scene,run)
      if (run.index === 2) this.bend = bendCanyon(scene)
    }
    if ((run.index === 0 && !run.hill) || run.index === 2 || run.park) this.sky = coast(scene,run.park,this.panorama)
    this.player = createRider(scene,run)
    this.scuffs = createScuffs(scene,this.player.root)
    this.opponents = run.rivals.map((_,i) => createRider(scene,run,true,i===1))

    this.fx = sparks(scene)
    this.resetView()
  }

  resetView() {
    this.follow.reset(this.run)
    this.grind = this.air = this.pitch = this.shake = this.timer = 0
    this.camera.fov = 60
    this.camera.updateProjectionMatrix()
    this.camera.rotation.set(0,0,0)
  }

  event(type) {
    if (type === 'hit' || type === 'break') this.shake = .13
  }

  draw(dt) {
    const r = this.run
    const { speed, time, phase, steer, hit, direction } = r
    let { x, y, d } = r
    if (r.hill) y += r.base
    const offset = r.catchOffset
    if (offset && time < offset.time+.105) {
      const remaining = 1 - THREE.MathUtils.smoothstep(time-offset.time,0,.105)
      x += offset.x * remaining
      y += offset.y * remaining
      d += offset.d * remaining
    }
    // Keep controls responsive on integrated and mobile GPUs. Measure a
    // sustained drop before changing resolution to avoid reacting to loading.
    if (dt > 0 && time > 0) {
      this.frameTime += dt
      if (++this.samples === 18) {
        const current = this.renderer.getPixelRatio()
        const avg = this.frameTime / this.samples
        // Require sustained headroom before reallocating a larger buffer.
        this.fastSamples = avg < .0169 ? this.fastSamples+1 : 0
        // If resolution alone cannot recover smooth play, draw directly
        // to the canvas. Keep the horizon, reflections and cast shadows.
        if (current === this.minRatio && avg > .033) this.effects = false
        if (avg > .023 && current > this.minRatio) {
          const scale = clamp(Math.sqrt(.017/avg),.72,.93)
          this.renderer.setPixelRatio(Math.max(this.minRatio,current*scale))
        } else if (this.fastSamples >= 5 && !this.effects) {
          this.fastSamples = 0
          this.effects = true
        } else if (this.fastSamples >= 5 && current < this.baseRatio) {
          this.fastSamples = 0
          this.renderer.setPixelRatio(Math.min(this.baseRatio,current*1.07))
        }
        this.samples = this.frameTime = 0
      }
    }
    this.timer += dt
    this.animate?.(this.timer,d,r.turn || Math.abs(r.look || 0)>1 ? 0 : direction)
    this.sky?.(x,d)
    this.bend?.(d)
    this.tape?.(this.timer,r)
    this.paws?.(this.timer,r)
    this.props?.(this.timer,d,r)
    this.shake = Math.max(0, this.shake - dt)
    this.grind = ease(this.grind, Number(!!r.grind), dt, 22)
    this.air = ease(this.air, Number(r.playerAir), dt, 19)
    if (r.grind) this.fx.scrape(r,x,y,-d,dt)
    this.fx.update(dt)

    const {mount, pivot} = this.player
    const flight = r.vert && r.playerAir ? r.flight/r.duration : 0
    const turn = clamp((flight-.12)/.76)
    const yaw = (direction === -1 ? PI : 0) + PI * turn * turn * (3 - 2*turn)
    const turnRatio = r.turn/.52
    const turnSide = x > 0 ? -1 : 1
    const heading = r.park || r.hill ? -(r.facing ?? r.angle) : yaw + direction * turnSide * PI * turnRatio**2 * (3 - 2*turnRatio)
    const pitch = r.vert || r.park || r.hill ? r.tilt : r.onRamp ? .25 : 0
    mount.position.set(x,y,-d)
    this.pitch = r.vert || r.park || r.hill ? pitch : ease(this.pitch,pitch,dt,19)
    const turnIn = r.park || r.hill ? -.04 * steer : r.vert ? -.1 * steer
      : -Math.atan2(r.vx * r.direction,Math.max(7,speed)) * .72
    const roll = r.hill && r.grind ? -r.lean : r.transitionRoll || 0
    mount.rotation.set(this.pitch,heading + turnIn,roll,'YXZ')
    const progress = r.trickTime > 0 ? 1 - r.trickTime / r.rotationDuration : 0
    // A short load into the trick, a fast tuck and a slower opening out.
    const spin = (progress - .11*sin(progress*2*PI))*PI*2
    const tuck = sin(progress*PI)
    pivot.rotation.set(r.rotation === 'flip' ? spin : -.13*tuck,
      r.rotation === 'spin' ? (r.rollDirection || 1)*spin : .19*tuck, (r.rotation === 'spin' ? -.26 : .16)*tuck,'YXZ')
    const gravity = r.gravity || 18
    const floor = r.hill ? r.course.surface(x,d).h : r.park ? parkHeight(x,d) : 0
    const hang = r.vert || r.wall ? r.duration-r.flight :
      (r.vy + Math.sqrt(Math.max(0,r.vy*r.vy + 2*gravity*(r.y-floor))))/gravity
    const touchdown = r.playerAir ? 1 - THREE.MathUtils.smoothstep(hang,0,.22) : 0
    const pushing = r.grind ? 0 : r.push || (r.speed < 10 && !r.park && !r.brake && !r.vert ? .65 : 0)
    this.player.pose({time:this.timer,phase,speed,steer,air:this.air,
      push:pushing, brake:r.brake, loadJump:r.loadJump, touchdown, landing:r.playerAir ? 0 : r.impact,
      bank:r.hill && !r.grind ? r.lean : 0,
      trick:r.playerAir && r.grip ? r.grip.pose : r.pose,grind:this.grind,manual:Number(!!r.manual),style:r.style,hit:clamp(hit * 1.9),stumble:clamp(sin(PI*hit/.95)*1.35),
      crouch:r.crouch ?? (r.pump > 0 ? .78 : r.boost > 0 ? .26 : 0)})
    this.scuffs(r,dt,heading)
    this.player.shadow(r,r,dt)
    for (let i=0; i<this.opponents.length; i++) {
      const o = this.opponents[i], a = r.rivals[i]
      const ahead = a.d - d
      const visible = ahead > -3.4 && ahead < 72 && (Math.abs(a.x-x)>.88 || ahead>.86)
      o.mount.visible = visible
      if (!visible) {
        o.shadow.mesh.visible = false
        continue
      }
      const bend = this.bend ? clamp(ahead,0,60)**2 : 0
      const px = a.x + .004*sin(d/46)*bend, py = a.y - .0012*bend + (r.hill ? r.course.baseAt(a.d) : 0)
      o.mount.position.set(px,py,-a.d)
      o.mount.rotation.set(r.hill ? -Math.atan(r.grade) : a.onRamp ? .25 : 0,-.27*(a.steer || 0),0,'YXZ')
      o.pose({ time, speed:a.speed, phase:a.phase, air:Number(!!a.playerAir),
        steer:a.steer || 0, grind:Number(!!a.grind) })
      o.shadow(r,a,dt)
    }
    this.follow.update(r,dt,x,y,d,heading,this.shake)
    this.render(this.scene,this.camera,r,this.effects)
  }
}
