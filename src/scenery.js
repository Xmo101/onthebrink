import * as THREE from 'three'
import sunset from './art/sunset.png'

// Two copies of the coastal panorama meet at the edges. The second view
// looks back towards the pier after a U-turn on the promenade.
export function coast(scene, park = false, panorama) {
  const map = panorama ? new THREE.Texture(panorama) : new THREE.TextureLoader().load(sunset)
  if (panorama) map.needsUpdate = true
  map.colorSpace = THREE.SRGBColorSpace
  const ring = new THREE.Group()
  const material = new THREE.MeshBasicMaterial({ map, fog:false, depthWrite:false, side:THREE.DoubleSide })
  // Looking across the bowl (especially in portrait) exposes the top of
  // the panorama. Extend just the blue sky, keeping the sun on the horizon.
  function panel(width, segments) {
    const geometry = new THREE.PlaneGeometry(width,270,segments,park ? 8 : 1)
    if (park) {
      const positions = geometry.attributes.position
      for (let i=0; i<positions.count; i++) {
        const y = positions.getY(i)
        if (y>0) positions.setY(i,y+300*(y/135)**5)
      }
    }
    return new THREE.Mesh(geometry, material)
  }
  if (park) ring.scale.setScalar(.65) // Keep all four corners inside the far plane.
  for (const dir of [-1,1]) {
    const plane = panel(648,1)
    plane.position.set(0,54.1,dir*196)
    plane.renderOrder = 10
    ring.add(plane)
    const side = panel(392,2)
    // Mirror the edges so the sun appears only on the ocean side.
    const uv = side.geometry.attributes.uv
    for (let i=0; i<uv.count; i++) {
      uv.setX(i,(dir<0 ? 0 : 1) - dir*(1-Math.abs(2*uv.getX(i)-1))*.19)
    }
    side.rotation.y = Math.PI/2
    side.position.set(324*dir,54.1,0)
    side.renderOrder = 10
    ring.add(side)
  }
  scene.add(ring)
  return (x,d) => ring.position.set(x,0,-d)
}

// The moving coordinate frame follows the rider. The road, signs and all
// the obstacles share the deformation so collisions stay in lane space.
export function bendCanyon(scene) {
  const bend = { value:new THREE.Vector2() }
  scene.traverse(o => {
    if (!o.isMesh || o.userData.fixed) return
    o.frustumCulled = false
    o.material.onBeforeCompile = shader => {
      shader.uniforms.bend = bend
      shader.vertexShader = 'uniform vec2 bend;\n' + shader.vertexShader
        .replace('#include <project_vertex>', `
          vec4 p = modelMatrix * vec4(transformed,1.0);
          float ahead = clamp(-p.z - bend.x, 0.0, 60.0);
          p.xy += vec2(bend.y, -.0012) * ahead * ahead;
          vec4 mvPosition = viewMatrix * p;
          gl_Position = projectionMatrix * mvPosition;
        `)
    }
  })
  return d => bend.value.set(d, .004 * Math.sin(d/46))
}

export function cassette(scene, run) {
  const f = run.features.find(item => item.type === 'tape')
  if (!f) return
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 288
  const c = canvas.getContext('2d')
  c.fillStyle = '#21172b'
  c.fillRect(0,0,512,288)
  for (const x of [92,420]) {
    for (const [r,col] of [[70,'black'], [56,'ivory'],[29,'#2b243c']]) {
      c.beginPath()
      c.arc(x,148,r,0,Math.PI*2)
      c.fillStyle = col
      c.fill()
    }
  }
  c.fillStyle = '#ffe441'
  c.fillRect(0,15,512,22)
  c.fillRect(162,74,188,152)
  c.fillStyle = '#181325'
  c.font = '82px Anton, sans-serif'
  c.textAlign = 'center'
  c.fillText('VHS',256,183)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const face = new THREE.MeshBasicMaterial({map})
  const side = new THREE.MeshBasicMaterial({color:0xffa62e})
  const tape = new THREE.Mesh(new THREE.BoxGeometry(1.06,.6,.19), [side,side,side,side,face,face])
  tape.position.set(f.x,f.height,-f.d)
  scene.add(tape)
  return (time, current) => {
    tape.visible = !current.tape
    tape.position.y = f.height + .12 * Math.sin(time*4)
    tape.rotation.set(0,Math.sin(time*3)*.76,-.15)
  }
}
