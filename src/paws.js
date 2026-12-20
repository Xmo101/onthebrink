import * as THREE from 'three'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { paint, seed } from './boardwalk.js'

// A two-colour paint stencil. The four breaks hold the centre of the
// physical template in place, and the worn paint lets the deck show through.
function stencil(c) {
  const rand = seed(483)
  const tau = Math.PI*2
  const sand = '#f5db9e', yellow = '#edaa36', navy = '#1c2a2c'
  c.translate(256,256)
  for (let i=0; i<4; i++) {
    const from = tau*i/4+.035
    const to = from + tau/4-.07
    for (const [radius,width,paint] of [[224,36,navy],[224,21,yellow],[198,4,sand]]) {
      c.strokeStyle = paint
      c.lineWidth = width
      c.beginPath()
      c.arc(0,0,radius,from,to)
      c.stroke()
    }
  }
  c.rotate(-.2)
  c.strokeStyle = navy
  c.lineWidth = 18
  c.lineJoin = 'round'
  c.fillStyle = sand
  for (const side of [-1,1]) {
    for (const [x,y,w,h,tilt] of [[45,-107,30,44,.16],[125,-41,26,38,.44]]) {
      c.beginPath()
      c.ellipse(x*side,y,w,h,side*tilt,0,tau)
      c.stroke()
      c.fill()
    }
  }
  c.beginPath()
  c.moveTo(0,114)
  c.bezierCurveTo(-42,114,-76,148,-99,109)
  c.bezierCurveTo(-121,60,-58,34,-39,-1)
  c.bezierCurveTo(-17,-33,17,-33,39,-1)
  c.bezierCurveTo(58,34,121,60,99,109)
  c.bezierCurveTo(76,148,42,114,0,114)
  c.stroke()
  c.fill()
  c.globalCompositeOperation = 'destination-out'
  c.fillStyle = '#00000092'
  for (let j=0; j<8900; j++) {
    c.fillRect(rand()*512-256,rand()*512-256,1+rand()*2,1+rand()**6*15)
  }
}

// Clip the mark against the same faces the skater rides. Some targets cross
// a ramp's corner, and a flat billboard would either float or cut through it.
function markGeometry(surfaces,paw) {
  const centre = new THREE.Vector3(paw.x,1,-paw.d)
  const down = new THREE.Euler(-Math.PI/2,0,0)
  const size = new THREE.Vector3(4.8,4.8,4)
  const pos = [], uv = []
  for (const surface of surfaces) {
    const piece = new DecalGeometry(surface,centre,down,size)
    pos.push(...piece.attributes.position.array)
    uv.push(...piece.attributes.uv.array)
    piece.dispose()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  return geo
}

export function createPaws(scene,run) {
  if (!run.paws?.length) return () => {}
  const surfaces = ['park-floor','park-decks'].map(name=>scene.getObjectByName(name))
  const material = new THREE.MeshBasicMaterial({
    map:paint(512,512,stencil), transparent:true, opacity:.91, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2,
    side:THREE.DoubleSide, forceSinglePass:true
  })
  const marks = run.paws.map(paw=>{
    const mesh = new THREE.Mesh(markGeometry(surfaces,paw),material)
    scene.add(mesh)
    return mesh
  })
  return (time,current=run)=>{
    for (let i=0; i<marks.length; i++) marks[i].visible = !current.paws[i].used
  }
}
