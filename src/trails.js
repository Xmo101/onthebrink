import * as THREE from 'three'

// Two strips in a single mesh, with a thin white core and colored falloff.
const crossSection = [-1, -.5, -.16, .16, .5, 1]
const stride = 2 * crossSection.length
const rows = 32
const rush = { color: new THREE.Color(0xff790c), width: .135, life: .16 }
const boost = { color: new THREE.Color(0x0089ff), width: .103, life: .125 }
const manual = { color: new THREE.Color(0xffc000), width: .076, life: .105 }
const draft = { color: new THREE.Color(0x21dcff), width: .083, life: .11 }

export function createTrails(scene, rider = scene) {
  const boots = [rider.getObjectByName('Boot-1'), rider.getObjectByName('Boot1')]
  const history = Array.from({ length: rows }, () => ({
    wheels: [new THREE.Vector3(), new THREE.Vector3()],
  }))
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(rows * stride * 3, 3)
  const color = new THREE.Float32BufferAttribute(rows * stride * 4, 4)
  geometry.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color', color.setUsage(THREE.DynamicDrawUsage))
  const indices = []
  for (let i = 0; i < (rows - 1) * stride; i++) {
    if ((i + 1) % crossSection.length === 0) continue
    indices.push(i, i + 1, i + stride, i + 1, i + stride + 1, i + stride)
  }
  geometry.setIndex(indices)
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, toneMapped: false,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 1
  scene.add(mesh)

  let time = 0, head = 0, count = 0, emitting = false
  return function update(run, dt, heading = 0) {
    if (run.vert || run.turn || !run.time) {
      mesh.visible = emitting = false
      count = 0
      return
    }
    time += dt
    const style = !run.grind && !run.hit && (run.rush > 0 ? rush : run.manual ? manual :
      run.boost > 0 ? boost : run.drafting ? draft : null)
    if (style && dt > 0) {
      if (!emitting || time - history[head].time > style.life) count = 0
      head = (head + 1) % rows
      count = Math.min(rows, count + 1)
      const sample = history[head]
      sample.time = time
      sample.style = style
      sample.dx = Math.cos(heading)
      sample.dz = -Math.sin(heading)
      for (let i = 0; i < 2; i++) {
        const p = sample.wheels[i]
        // Follow the rear wheel through each push, grab and flip.
        if (boots[i]) boots[i].localToWorld(p.set(0, -.12, .098))
        else {
          const side = i ? .16 : -.16
          p.set(run.x + side * sample.dx, run.y + .05, -run.d + side * sample.dz)
        }
      }
    }
    emitting = !!style
    if (count < 2) {
      mesh.visible = false
      return
    }
    // Keep a final, fully transparent row to taper the ends at low frame rates.
    let vertex = 0
    for (let i = 0; i < count; i++) {
      const sample = history[(head - i + rows) % rows]
      const { life, width, color: tint } = sample.style
      const fade = Math.max(0, 1 - (time - sample.time) / life)
      if (!fade) count = i + 1
      for (const p of sample.wheels) {
        for (const t of crossSection) {
          const offset = t * width * fade
          const core = Math.abs(t) < .2
          const opacity = Math.abs(t) === 1 ? 0 : core ? .98 : .89
          position.setXYZ(vertex, p.x + offset * sample.dx, p.y, p.z + offset * sample.dz)
          color.setXYZW(vertex++, core ? 1 : tint.r, core ? 1 : tint.g, core ? 1 : tint.b, opacity * fade)
        }
      }
    }
    mesh.visible = count > 1
    geometry.setDrawRange(0, (count - 1) * (stride - 2) * 6)
    position.needsUpdate = color.needsUpdate = true
  }
}

// Rear wheels leave short scuffs during slides and hard carves. Each sample
// stores world coordinates so they follow the old line as the camera turns.
export function createScuffs(scene, rider) {
  const wheels = [-1,1].map(side => rider.getObjectByName('Boot'+side))
  const capacity = 48, life = 1.05
  const marks = Array.from({length:capacity}, () => ({
    left:new THREE.Vector3(), right:new THREE.Vector3(), time:-Infinity
  }))
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(capacity*4*3,3)
  const color = new THREE.Float32BufferAttribute(capacity*4*4,4)
  geometry.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color',color.setUsage(THREE.DynamicDrawUsage))
  const indices = []
  for (let i=0; i<capacity-1; i++) {
    for (const j of [i*4,i*4+2]) indices.push(j,j+1,j+4,j+1,j+5,j+4)
  }
  const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    forceSinglePass:true, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
  }))
  mesh.frustumCulled = mesh.visible = false
  scene.add(mesh)
  let head=0, count=0, lastSpeed=0, line=false
  return (r,dt,heading) => {
    if (r.vert || !r.time || r.turn) {
      count = 0
      line = mesh.visible = false
      lastSpeed = r.speed
      return
    }
    const braking = dt>0 && lastSpeed-r.speed>6*dt
    lastSpeed = r.speed
    const grip = braking ? 1 : Math.abs(r.steer)*Math.min(1,r.speed/16)
    const touch = !r.playerAir && !r.onRamp && !r.grind && !r.hit && r.y<.035 && r.speed>4
    if (touch && grip>.31 && dt>0 && r.time-marks[head].time>.018) {
      if (!line) count=0
      count=Math.min(capacity,count+1)
      const prev=marks[head]
      head=(head+1)%capacity
      const s=marks[head]
      s.time=r.time
      s.opacity=count===1 ? 0 : grip*.32
      const w=.015+.023*grip
      s.dx=Math.cos(heading)*w
      s.dz=-Math.sin(heading)*w
      for (let i=0;i<2;i++) {
        const p=i ? s.right : s.left
        wheels[i].localToWorld(p.set(0,-.14,.098))
        if (p.y-(r.base||0)>.22) s.opacity*=.65
        p.y=.014+(r.hill ? r.course.baseAt(-p.z) : 0)
      }
      if (count>1 && s.left.distanceToSquared(prev.left)>10) count=1
      line=true
    } else if (!touch || grip<=.31) line=false
    mesh.visible=count>1 && r.time-marks[head].time<life
    if (!mesh.visible) return
    let vertex=0
    for (let i=0;i<count;i++) {
      const s=marks[(head-i+capacity)%capacity]
      const fade=Math.max(0,1-(r.time-s.time)/life)
      for (const p of [s.left,s.right]) {
        position.setXYZ(vertex,p.x+s.dx,p.y,p.z+s.dz)
        position.setXYZ(vertex+1,p.x-s.dx,p.y,p.z-s.dz)
        for (let j=0;j<2;j++) color.setXYZW(vertex++,.012,.008,.026,s.opacity*fade)
      }
    }
    geometry.setDrawRange(0,(count-1)*12)
    position.needsUpdate=color.needsUpdate=true
  }
}
