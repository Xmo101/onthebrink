import * as THREE from 'three'
import sunset from './art/pacific.webp'

// A horizon at optical infinity. The west-facing arc contains the sun once.
// Continue the headlands around the back without duplicating the bright disc.
export function coast(scene, park = false, panorama, downhill = false) {
  const map = panorama ? new THREE.Texture(panorama) : new THREE.TextureLoader().load(sunset)
  if (panorama) map.needsUpdate = true
  map.colorSpace = THREE.SRGBColorSpace
  const radius = 254
  const positions = [], uvs = [], indices = []
  const rows = [[-1.22,0],[-.35,0],[-.14,.2],[-.012,.35],[.09,.45],[.66,1],[1.32,1]]
  const arcs = [[-Math.PI,.73],[-2.1,.06],[-1.23,0],[1.23,1],[2.43,.55],[Math.PI,.73]]
  // Keep the coastline low when viewed from the water's edge.
  const datum = downhill ? 0 : park ? -.018 : -.026
  const point = (a,u) => {
    for (const [h,v] of rows) {
      positions.push(Math.sin(a)*radius,(h+datum)*radius,-Math.cos(a)*radius)
      uvs.push(u,v)
    }
  }
  for (let k=1; k<arcs.length; k++) {
    const [a,u] = arcs[k-1], [b,v] = arcs[k]
    const count = Math.ceil((b-a)*30)
    for (let i=k===1?0:1; i<=count; i++) {
      const t = i/count
      const index = positions.length/3
      point(a + (b-a)*t, u + (v-u)*t)
      if (!index) continue
      for (let j=0; j<rows.length-1; j++) {
        const q=index+j, p=q-rows.length
        indices.push(p,q,p+1,p+1,q,q+1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2))
  geometry.setIndex(indices)
  const ring = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map, fog:false, depthWrite:false, side:THREE.DoubleSide
  }))
  ring.renderOrder = 10
  scene.add(ring)
  return (x,d,y=0) => ring.position.set(x,y,-d)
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
      o.material.userData.canyonPass?.(shader)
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
