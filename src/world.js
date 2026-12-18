import * as THREE from 'three'
import { createSkater } from './skater.js'
import { buildBoardwalk } from './boardwalk.js'
import { buildSchool } from './school.js'
import { buildVert } from './vert.js'
import { addProps } from './props.js'
import { buildCanyon } from './canyon.js'
import { coast, bendCanyon, cassette } from './scenery.js'
import { clamp } from './run.js'

const builders = [buildBoardwalk, buildSchool, buildCanyon, buildVert]
const ease = (v, target, dt, rate = 9) => THREE.MathUtils.lerp(v, target, 1 - Math.exp(-rate * dt))
const { PI, sin, cos } = Math

function createRider(scene, run, rival = false) {
  const rider = createSkater(rival, run.sponsored && run.index === 2, !rival && run.silver)
  rider.root.traverse(o => { if (o.isMesh) o.castShadow = !run.vert })
  const pivot = new THREE.Group()
  const mount = new THREE.Group()
  rider.root.position.y = -.78
  pivot.position.y = .78
  pivot.add(rider.root)
  mount.add(pivot)
  // Use two translucent ellipses per rider for contact on the flat and walls.
  const shadow = new THREE.Group()
  for (const [radius, opacity] of [[.6,.2],[.38,.21]]) {
    const circle = new THREE.Mesh(new THREE.CircleGeometry(radius, 20),
      new THREE.MeshBasicMaterial({ color:0x2d1b3d, transparent:true, opacity, depthWrite:false }))
    circle.rotation.x = -PI/2
    shadow.add(circle)
  }
  scene.add(mount,shadow)
  return { ...rider, pivot, mount, shadow }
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
  function burst(x,y,z,n,colors) {
    for (let i=0; i<n; i++) {
      const a = i*2.4
      bits.push({x,y,z,vx:cos(a)*4,vy:Math.random()*4.5,vz:sin(a)*4,
        life:.25 + Math.random()*.28, c:colors[i%colors.length]})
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
      dummy.rotation.set(p.life*5,p.x,p.z)
      dummy.scale.set(.075,.27,.08).multiplyScalar(p.life)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count,dummy.matrix)
      mesh.setColorAt(mesh.count++,color.set(p.c))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return { burst,update }
}

export class World {
  constructor(el) {
    this.renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' })
    el.append(this.renderer.domElement)
    this.camera = new THREE.PerspectiveCamera(62,1,.075,450)
    this.resize()
  }

  resize() {
    const w = innerWidth, h = innerHeight
    this.camera.aspect = w/h
    this.camera.updateProjectionMatrix()
    this.baseRatio = Math.min(1.6, devicePixelRatio, Math.sqrt(1900000/(w*h)))
    this.samples = this.frameTime = 0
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
    this.scene = this.run = this.player = this.opponent = this.fx = this.animate = this.props = null
    this.sky = this.tape = this.bend = this.sun = this.floor = null
    this.renderer.renderLists.dispose()
  }

  load(run) {
    this.clear()
    this.run = run
    const scene = this.scene = new THREE.Scene()
    const light = this.sun = new THREE.DirectionalLight(0xffd0a0,2.55)
    light.position.set(-45,30,-42)
    scene.add(light, light.target, new THREE.HemisphereLight(0xffe4db,0x9286b2,2))
    this.animate = builders[run.index](scene,run.stage.length)
    this.props = run.vert ? null : addProps(scene,run)
    this.tape = cassette(scene,run)
    if (run.index === 2) this.bend = bendCanyon(scene)
    if (run.index === 0 || run.index === 2) this.sky = coast(scene)
    this.player = createRider(scene,run)
    this.opponent = run.index === 1 ? createRider(scene,run,true) : null

    // Only moving bodies cast dynamic shadows. Track geometry has its own baked light.
    this.renderer.shadowMap.enabled = !run.vert
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    if (!run.vert) {
      light.castShadow = true
      Object.assign(light.shadow.camera, { left:-8,right:8,top:8,bottom:-8,near:47,far:92 })
      light.shadow.camera.updateProjectionMatrix()
      light.shadow.mapSize.set(512,512)
      light.shadow.normalBias = .012
      const floor = this.floor = new THREE.Mesh(new THREE.PlaneGeometry(24,24),
        new THREE.ShadowMaterial({color:0x260939,opacity:.41,depthWrite:false}))
      floor.rotation.x = -PI/2
      floor.receiveShadow = true
      scene.add(floor)
    }
    this.fx = sparks(scene)
    this.grind = this.air = this.shake = this.timer = this.lift = 0
    this.camera.fov = 60
    this.camera.rotation.set(0,0,0)
  }

  event(type,f) {
    const {x,y,d} = this.run
    if (type === 'tape') this.fx.burst(x,y+1,-d,12,[0xffca08,0xffef61,0xffffff])
    if (type === 'hit') {
      this.shake = .23
      this.fx.burst(x,y+.6,-d,23,[0xff5736,0x151622,0xffffff])
    }
    if (type === 'bank' && !this.run.vert) this.fx.burst(x,.25,-d,12,[0xffc35a,0xffffff])
    if (type === 'land' && !this.run.vert) this.fx.burst(x,y+.1,-d,8,[0xfff6e1,0xcebfaf])
  }

  draw(dt) {
    const r = this.run
    const { x, y, d, speed, time, phase, steer, hit, direction } = r
    // Keep controls responsive on integrated and mobile GPUs. Measure a
    // sustained drop before changing resolution to avoid reacting to loading.
    if (dt > 0 && time > 0) {
      this.frameTime += dt
      if (++this.samples === 32) {
        const current = this.renderer.getPixelRatio()
        const min = Math.min(this.baseRatio, Math.max(.55, this.baseRatio*.55))
        if (this.frameTime > 1 && current > min) this.renderer.setPixelRatio(Math.max(min,current*.8))
        if (this.frameTime < .54 && current < this.baseRatio) this.renderer.setPixelRatio(Math.min(this.baseRatio,current*1.1))
        this.samples = this.frameTime = 0
      }
    }
    this.timer += dt
    this.animate?.(this.timer,d,r.turn ? 0 : direction)
    this.sky?.(x,d)
    this.bend?.(d)
    this.tape?.(this.timer)
    if (this.floor) {
      this.sun.position.set(x-53,38,-d-21)
      this.sun.target.position.set(x,0,-d)
      this.floor.position.set(x,.013,-d)
    }
    this.props?.(this.timer,d)
    this.shake = Math.max(0, this.shake - dt)
    this.grind = ease(this.grind, Number(!!r.grind), dt, 22)
    this.air = ease(this.air, Number(r.playerAir), dt, 19)
    if (r.grind) this.fx.burst(x,y,-d,4,[0xff9800,0xffff85,0xffffff])
    this.fx.update(dt)

    const {mount, pivot, shadow} = this.player
    const flight = r.vert && r.playerAir ? r.flight/r.duration : 0
    const turn = clamp((flight-.12)/.76)
    const yaw = (direction === -1 ? PI : 0) + PI * turn * turn * (3 - 2*turn)
    const turnRatio = r.turn/.52
    const turnSide = x > 0 ? -1 : 1
    const heading = yaw + direction * turnSide * PI * turnRatio**2 * (3 - 2*turnRatio)
    const pitch = r.vert ? r.tilt : r.onRamp ? .25 : 0
    mount.position.set(x,y,-d)
    mount.rotation.set(pitch,heading - steer * (r.vert ? .1 : .28),0,'YXZ')
    const progress = r.trickTime > 0 ? 1 - r.trickTime / r.rotationDuration : 0
    const spin = progress * Math.PI * 2
    pivot.rotation.set(r.rotation === 'flip' ? spin : 0, r.rotation === 'spin' ? spin : 0,0)
    this.player.pose({time:this.timer,phase,speed,steer,air:this.air,
      trick:r.pose,grind:this.grind,hit:clamp(hit * 1.9),stumble:clamp(sin(PI*hit/.95)*1.35),
      crouch:Math.max(r.impact*.85,r.pump > 0 ? 1 : r.boost > 0 ? .6 : 0)})
    const height = r.vert ? y - 4.5 : y
    shadow.visible = !r.playerAir && !r.grind
    shadow.position.set(x,r.vert || r.onRamp ? y+.04 : .03,-d)
    shadow.rotation.x = pitch * direction
    shadow.position.z += sin(pitch)*direction*.045
    shadow.scale.set(.74,1,1.05).multiplyScalar(1 - .12 * clamp(height,0,4))
    if (this.opponent) {
      const o = this.opponent, a = r.rival
      o.mount.position.set(a.x,a.y,-a.d)
      o.shadow.position.set(a.x,.025,-a.d)
      o.shadow.scale.setScalar(.72)
      o.mount.visible = o.shadow.visible = a.d > d - 3.5 && (Math.abs(a.x-x)>.75 || a.d>d+.8 || a.d<d-2)
      o.pose({ time, speed:a.speed, phase:a.phase, air:clamp(a.y*1.4), steer:-.21*cos(a.d*.06) })
    }
    const cam = this.camera
    const portrait = cam.aspect < 1
    const fov = 58 + (portrait ? 14 : 0) + (r.boost > 0 ? 5 : 0)
    cam.fov = ease(cam.fov, fov, dt, 5)
    cam.updateProjectionMatrix()
    if (r.vert) {
      // Broadcast angle keeps both take-off and return visible without reversing the camera.
      const offset = (portrait ? 7.5 : 5.6) - .95 * THREE.MathUtils.smoothstep(y,4.5,8.5)
      this.lift = ease(this.lift,y,dt,11)
      cam.position.set(x + offset,2.3 + this.lift*.69, -d*.8 + 1.2)
      cam.lookAt(x,.87 + y*.76 + this.lift*.24, -d*.94)
    } else {
      this.lift = ease(this.lift, y, dt, 7.7)
      const jitter = this.shake * sin(time * 130)
      const rotation = r.cruise ? heading : 0
      const behind = portrait ? 5.4 : 4.4
      cam.position.set(x*.94 + jitter + sin(rotation)*behind,2.43 + this.lift*.73 + jitter, -d + cos(rotation)*behind)
      cam.lookAt(x*.87 + .32*steer*direction - sin(rotation)*3.6, .91 + this.lift*.68, -d - cos(rotation)*3.6)
      cam.rotateZ(-steer*.029 + jitter*.1)
    }
    this.renderer.render(this.scene,cam)
  }
}
