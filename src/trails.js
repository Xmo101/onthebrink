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
