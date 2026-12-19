import * as THREE from 'three'
import { Block, seed, paint, palm, crowd, store, pier, ocean, coastAtlas, shopAtlas } from './boardwalk.js'
import { halfWidth, halfLength, radius } from './park-layout.js'

const ink = '#231a32', metal = '#664253', rim = '#ffb865', cream = '#fff1be'
const flags = ['#ef5242', '#ffcb44', '#41bcac', '#ffefd1']

// Four vinyl banners on a single, mipmapped sheet. All coordinates in Block
// use a 2048-square grid, independent of the actual canvas resolution.
function branding(c) {
  const rand = seed(113)
  const label = (text, x, y, width, height, color, brush = false) => {
    c.save()
    c.translate(x, y)
    c.font = brush ? '160px "Permanent Marker", "DejaVu Sans", sans-serif'
      : '900 160px "Barlow Condensed", "DejaVu Sans", sans-serif'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    const bounds = c.measureText(text)
    c.transform(width/bounds.width, 0, -.19, height/(bounds.actualBoundingBoxAscent + bounds.actualBoundingBoxDescent), 0, 0)
    const mid = (bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent)*.5
    c.lineJoin = 'round'
    c.strokeStyle = ink
    c.lineWidth = 20
    c.strokeText(text, 0, mid + 7)
    c.fillStyle = color
    c.fillText(text, 0, mid)
    c.restore()
  }
  const stripe = (x,y,w,h,color) => {
    c.fillStyle = color
    c.fillRect(x,y,w,h)
  }
  const banners = [
    ['SOUL SKATERS', 'VENICE  BEACH   •   CA', '#147d80', '#2ac2ae', '#ffda50'],
    ['X-BLADZ', 'PRO   •   INLINE   •   TOUR', '#782247', '#de3130', '#ff6842'],
    ['PUP ’N’ SUDS', 'DOG WASH   •   VENICE', '#216b85', '#319aaf', '#ffca3b'],
    ['SKATE FOR FUN', 'BOARDWALK   •   98', '#b45833', '#f48b42', '#6be6d5']
  ]
  banners.forEach(([title, sub, dark, light, accent], i) => {
    c.save()
    c.translate(0, 512*i)
    c.beginPath()
    c.rect(0,0,2048,512)
    c.clip()
    stripe(0,0,2048,512,ink)
    c.save()
    c.transform(1, -.035, -.28, 1, 120, 30)
    stripe(54,65,1750,407,dark)
    for (let j = 0; j < 55; j++) {
      stripe(33 + rand()*200, 67 + rand()*376, 1430 + rand()*380, 1 + rand()*37, light)
    }
    for (const x of [-104, 1690]) {
      for (let j=0; j<5; j++) {
        for (let k=0; k<7; k++) {
          if ((j+k)%2) stripe(x + j*62, k*62 + 42, 62, 62, j%3 ? cream : accent)
        }
      }
    }
    stripe(298,379,1330,63,ink)
    stripe(123,66,991,11,accent)
    c.restore()
    if (i===2) {
      for (const x of [328, 1720]) {
        c.fillStyle = accent
        for (const [u,v,r] of [[0,0,65],[-78,-67,28],[-29,-104,30],[30,-105,29],[78,-65,27]]) {
          c.beginPath()
          c.arc(x+u, 265+v, r, 0, Math.PI*2)
          c.fill()
        }
      }
    }
    label(title, 1024, 212, [1400,1190,1110,1390][i], 234, i===0 ? accent : cream, i===0 || i===3)
    label(sub, 1010, 400, 820, 67, cream)
    for (let k=0; k<8000; k++) {
      stripe(rand()*2048,rand()*512,1+rand()*11,rand()*5,k%2 ? '#ffcc8330' : '#231a3236')
    }
    c.restore()
  })
}

const banner = i => [5, i*512+5, 2038, 502]

// Reuse the boardwalk artwork at half resolution here: every storefront
// and palm tree is beyond the rim of the bowl.
function atlas(draw, cutout = false) {
  const map = paint(1024,1024,c => { c.scale(.5,.5); draw(c) })
  return new THREE.MeshBasicMaterial({
    map, vertexColors: true, side: THREE.DoubleSide, alphaTest: cutout ? .32 : 0
  })
}

function parkAtlas(c) {
  coastAtlas(c)
  // Reserve half the beach tile for lighter, finer concrete on the deck.
  c.fillStyle = '#ecc2a8d1'
  c.fillRect(1024,1024,1024,1024)
}

function beach(m, leaves, rand) {
  for (let d=-132; d<132; d+=24) {
    leaves.mapped([-39,0,d],[-39,0,d+24],[-51,-.82,d+24],[-51,-.82,d],[4,1030,1008,1008])
  }
  // Silhouettes on the water. A pair of asymmetric sails and a narrow keel.
  for (const [x,d,h] of [[-84,-39,12],[-97,-4,8],[-112,-93,9],[-74,63,7]]) {
    const pt = (s,t) => [x + s*h*.38, t*h-.58, d + s*h]
    m.face(pt(-.32,0),pt(.23,0),pt(.36,.09),pt(-.36,.09),ink,metal)
    m.pole(pt(0,.05),pt(0,1),.04,ink)
    m.triangle(pt(-.02,.12),pt(-.34,.2),pt(-.02,1), '#db8155',cream)
    m.triangle(pt(.02,.12),pt(.28,.12),pt(.02,.86), '#9e4451','#ef9e68')
  }
  for (const side of [-1,1]) {
    for (let j=-4; j<=4; j++) {
      const d = 12*j + rand()*4
      const x = side*(38+rand()*.8)
      palm(m,leaves,x,d,9+rand()*7,rand)
      if (j%3===1 || j===-3) palm(m,leaves,x+.68,d+2.7,8+rand()*5,rand)
      m.oval(x,.013,d,.84,.89,'#664455')
      m.face([x-.3,.01,d],[x+.3,.01,d],[x+4,.01,d-5],[x+3.7,.01,d-5],'#6d4850','#996662')
    }
  }
}

function skyline(m, rand) {
  // Even the farthest peaks and hotel silhouettes are in the static batch.
  for (let layer=0; layer<2; layer++) {
    const r = 154-layer*30
    const point = i => {
      const a = i*.032
      const h = 16+9*Math.sin(a*6)+3*Math.cos(a*22)+rand()*5-layer*9
      return [r*Math.cos(a), h*Math.min(1,(62-Math.abs(i))/8), r*Math.sin(a)]
    }
    let p = point(-62)
    for (let i=-61; i<=62; i++) {
      const q = point(i)
      m.face([p[0],-6,p[2]],[q[0],-6,q[2]],q,p,'#644665',layer ? '#765268' : '#86638a')
      p=q
    }
  }
  for (let i=0; i<44; i++) {
    const a = -1.77+i*.081, r=79+rand()*24
    const x=r*Math.cos(a), d=r*Math.sin(a), w=4+rand()*9, h=4+rand()**2*(x>0 ? 15 : 5)
    m.box(x,h/2,d,w,h,8,'#583850','#a06057',rim)
    m.box(x+1,h+.7,d,w*.5,1.4,5,metal,'#8f5659')
    for (let j=2; j<h-1; j+=2.2) {
      m.box(x,j,d,w+.09,.78,8.12,'#3d2941','#57334b')
      // Apartments at sundown, with a handful of lit windows per floor.
      const z = d - Math.sign(d)*4.09
      for (let u=x-w/2+.4; u<x+w/2-1; u+=1.68) {
        const light = Math.sin(u*91+j)> .77 ? '#eeaa70' : '#734053'
        m.face([u,j-.4,z],[u+1.15,j-.4,z],[u+1.15,j+.4,z],[u,j+.4,z],light)
      }
    }
  }
}

function deck(m, leaves, signs, rand) {
  // The four quarterpipes end flush at y=3. Nothing extends into the bowl.
  for (const s of [-1,1]) {
    const lip = s*halfLength, edge = s*halfWidth
    m.face([-39,0,55*s],[54,0,55*s],[54,0,s*97],[-39,0,s*97],'#ab7060','#90575a')
    for (const [l,r] of [[-39,-36],[36,54]]) {
      m.face([l,0,lip],[r,0,lip],[r,0,s*55],[l,0,s*55],'#cc8462','#ab7060')
    }
    const tile = [1036,1036,1000,1000], warm = '#ecd1cb', shade = '#b8a2af'
    for (let i=-halfLength; i<halfLength; i+=4) {
      leaves.mapped([edge,0,i],[edge,0,i+4],[39*s,0,i+4],[39*s,0,i],tile,warm,shade)
      m.face([halfWidth*s,.003,i],[39*s,.003,i],[39*s,.003,i+.025],[halfWidth*s,.003,i+.025],'#855251')
    }
    for (let i=-36; i<36; i+=4) {
      leaves.mapped([i,0,lip],[i+4,0,lip],[i+4,0,55*s],[i,0,55*s],tile,warm,shade)
      m.face([i,.003,lip],[i+.025,.003,lip],[i+.025,.003,55*s],[i,.003,55*s],'#855251')
    }
    const x = s*(halfWidth+4.2)
    for (const y of [.4,1.03]) {
      m.box(x,y,0,.08,.086,halfLength*2,metal,ink,rim)
      const u=x+y*1.3
      m.face([u,.006,-48],[u+.1,.006,-48],[u+.1,.006,48],[u,.006,48],'#895757')
    }
    for (let d=-halfLength; d<=halfLength; d+=3) {
      m.box(x,.51,d,.077,1.04,.075,ink,metal,rim)
      m.face([x,.006,d],[x,.006,d+.12],[x+1.34,.006,d-1.36],[x+1.34,.006,d-1.48],'#895757')
      if (d%12===0 && d<halfLength) {
        const a=d+1.23, b=d+4.77, u=x-.06*s
        const start=s>0 ? b : a, end=s>0 ? a : b
        signs.mapped([u,.09,start],[u,.09,end],[u,.98,end],[u,.98,start],banner((d/12+4)%4))
      }
      if (rand()<.25) {
        crowd(m,x+.6*s,d+.28,rand)
        crowd(m,x+.6*s,d+1.06,rand)
      }
    }
  }
  m.face([39,0,-48],[39,0,48],[54,0,48],[54,0,-48],'#a0675a','#73414a')
}

function floodlights(m,x,d) {
  m.pole([x,0,d],[x,11,d],.19,rim,metal,.11,8)
  m.box(x,11,d,3,1.55,.36,ink,metal,rim)
  for (let j=0; j<4; j++) {
    for (const y of [10.63,11.37]) {
      const u = x+j*.73-1.095
      m.box(u,y,d-.2,.63,.62,.1,'#ffab51',rim)
      m.box(u,y,d-.27,.49,.48,.08,'#fffada',rim)
    }
  }
}

// One translucent layer for the warm spill around all four light banks.
function lightSpill() {
  const m = new Block()
  for (const s of [-1,1]) {
    const d = s*55.56
    for (const x of [-14,14]) {
      m.mapped([x-5,7,d],[x+5,7,d],[x+5,15,d],[x-5,15,d],[0,0,2048,2048])
    }
  }
  const map = paint(128,128,c => {
    const glow = c.createRadialGradient(64,64,0,64,64,64)
    glow.addColorStop(0,'#ffda87dd')
    glow.addColorStop(.42,'#ff994538')
    glow.addColorStop(1,'#ff773000')
    c.fillStyle = glow
    c.fillRect(0,0,128,128)
  })
  return m.build(new THREE.MeshBasicMaterial({
    map, side:THREE.DoubleSide, transparent:true, forceSinglePass:true,
    depthWrite:false, blending:THREE.AdditiveBlending, fog:false
  }))
}

function tent(m, signs, x, color, sponsor) {
  const apex = [x,4.62,58]
  m.face([x-4,.009,54.5],[x+4,.009,54.5],[x+6,.009,59],[x-2,.009,59],'#8e5652','#784555')
  for (const u of [x-4,x+4]) {
    for (const d of [55,61]) m.pole([u,0,d],[u,3.1,d],.061,rim,ink)
    m.triangle([u,3,55],[u,3,61],apex,ink,color)
  }
  m.triangle([x-4,3,61],[x+4,3,61],apex,ink,color)
  m.triangle([x-4,3,55],[x+4,3,55],apex,color,rim)
  m.box(x,2.8,55,8.41,.4,.07,color,ink)
  m.box(x,2.62,55,8.44,.07,.09,rim,ink)
  for (let j=0; j<7; j++) {
    const u = x-4.2+j*1.2
    m.triangle([u,2.6,54.99],[u+1.2,2.6,54.99],[u+.6,2.44,54.99],color,ink)
  }
  m.box(x,.61,56,6.9,1.22,1.4,ink,metal,rim)
  signs.mapped([x-2.15,.09,55.27],[x+2.15,.09,55.27],[x+2.15,1.18,55.27],[x-2.15,1.18,55.27],banner(sponsor))
}

// Build both ends in local coordinates so all lettering reads from the floor.
function endZone(group, materials, side, rand) {
  const m = new Block(), signs = new Block(), leaves = new Block(), crowdMesh = new Block()
  const end = new THREE.Group()
  if (side<0) end.rotation.y = Math.PI
  const theme = side>0 ? 0 : 1
  for (const y of [.4,1.03]) m.box(0,y,52.2,72,.086,.08,ink,metal,rim)
  for (let x=-36; x<=36; x+=3) {
    m.box(x,.51,52.2,.077,1.04,.075,metal,ink,rim)
    if (x%9===0 && x<36) {
      signs.mapped([x+.5,.1,52.14],[x+4,.1,52.14],[x+4,.98,52.14],[x+.5,.98,52.14],banner(x%18===0 ? theme : theme+2))
    }
    if (rand()>.44) {
      crowd(crowdMesh,52.91,-x,rand)
      crowd(crowdMesh,52.81,-x-.8,rand)
    }
  }
  for (const s of [-1,1]) {
    floodlights(m,s*14,56)
    palm(m,leaves,s*20,58,9+rand()*4,rand)
    palm(m,leaves,s*23,61,13+rand()*5,rand)
    palm(m,leaves,s*33,59,10+rand()*4,rand)
    // Steel uprights, cross braces and a suspended line of pennants.
    const x=9*s
    for (const u of [x-.43,x+.43]) m.box(u,4.2,56,.12,8.4,.18,ink,metal,rim)
    for (let i=0; i<10; i++) {
      const a = i%2 ? .43 : -.43
      m.pole([x-a,i*.83,56],[x+a,(i+1)*.83,56],.054,rim,metal)
    }
    const at = i => [(14+i)*s,7.3-.9*Math.sin(i*Math.PI/20),56]
    for (let i=0; i<20; i++) {
      const p = at(i), q=at(i+1), t=at(i+.6)
      t[1]-=.82
      t[2]+=.3
      m.face(p,q,[q[0],q[1]+.04,56],[p[0],p[1]+.04,56],ink)
      m.triangle(p,at(i+.75),t,flags[i%4],flags[(i+1)%4])
    }
    m.pole([34*s,0,56],[34*s,7.45,56],.1,rim,metal)
    // Vendor tents on the promenade.
    for (let i=0; i<2; i++) {
      tent(m,signs,s*(16.1+i*10),i===theme ? '#c24242' : '#278b8c',(i+theme+2)%4)
    }
  }
  m.box(0,5.82,56,18,4.68,.37,ink,metal,rim)
  signs.mapped([-9,3.56,55.79],[9,3.56,55.79],[9,8.06,55.79],[-9,8.06,55.79],banner(theme))
  const spectators=crowdMesh.build(materials.base)
  spectators.rotation.y=Math.PI/2
  end.add(m.build(materials.base),signs.build(materials.signs),leaves.build(materials.leaves),spectators)
  group.add(end)
}

export function buildParkEnvironment(scene) {
  const rand = seed(9808)
  const materials = {
    base: new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide}),
    leaves: atlas(parkAtlas,true), shops: atlas(shopAtlas), signs: atlas(branding)
  }
  scene.background = new THREE.Color('#f4a27e')
  scene.fog = new THREE.FogExp2('#dfa286',.0081)
  const group = new THREE.Group()
  group.position.y=radius
  const m = new Block(), leaves = new Block(), signs = new Block()
  deck(m,leaves,signs,rand)
  beach(m,leaves,rand)
  skyline(m,rand)
  group.add(m.build(materials.base),leaves.build(materials.leaves),signs.build(materials.signs))
  for (const side of [-1,1]) endZone(group,materials,side,rand)

  const strip = new THREE.Group()
  const stores = new Block(), windows = new Block(), posters = new Block()
  const order = [5,3,7,2,1,0,4,6]
  order.forEach((id,i) => store(stores,windows,posters,i*12-42,id,rand))
  strip.position.x=32
  strip.add(stores.build(materials.base), windows.build(materials.shops), posters.build(materials.leaves))
  const water = ocean(0)
  water.position.x-=34
  const fair = pier(materials.base)
  fair.group.position.set(-29,0,-54)
  fair.group.rotation.y=.43
  fair.mesh.rotation.order='YXZ'
  fair.mesh.rotation.y=.84
  group.add(strip,water,fair.group,lightSpill())
  scene.add(group)
  return time => {
    water.material.uniforms.seconds.value=time
    fair.mesh.rotation.z=time*.12
  }
}
