import * as THREE from 'three'

// Coordinates in the scenery generator are (east, elevation, distance down
// the road). The road shader curves everything except the distant valley.
const { sin, cos, PI } = Math
const tau = 2 * PI
const colors = new Map()
function rgb(c) {
  if (!colors.has(c)) colors.set(c, new THREE.Color(c).toArray())
  return colors.get(c)
}
function seed(value) {
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0
    return value / 4294967296
  }
}

class Batch {
  positions = []
  colors = []
  uvs = []
  indices = []

  vertex([x, y, d], color, u, v) {
    this.positions.push(x, y, -d)
    this.colors.push(...rgb(color))
    if (u !== undefined) this.uvs.push(u, v)
  }
  face(a, b, c, d, color, top = color, uv) {
    const i = this.positions.length / 3
    this.vertex(a, color, uv?.[0], uv?.[1])
    this.vertex(b, color, uv?.[2], uv?.[1])
    this.vertex(c, top, uv?.[2], uv?.[3])
    this.vertex(d, top, uv?.[0], uv?.[3])
    this.indices.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  rock(a,b,c,d,base,top) {
    const i = this.positions.length / 3
    // Project over the entire cliff so striations are uninterrupted across
    // irregular triangular faces and independent of ridge height.
    for (const p of [a,b,c,d]) {
      this.vertex(p,p === a || p === b ? base : top,p[2]/9,(p[1]+p[0]*.47-p[2]*.06)/7)
    }
    this.indices.push(i,i+1,i+2,i+2,i+3,i)
  }
  box(x, y, d, w, h, length, front, side = front, top = front) {
    const l = x - w/2, r = x + w/2, a = d - length/2, b = d + length/2
    const lo = y - h/2, hi = y + h/2
    this.face([l,lo,a],[r,lo,a],[r,hi,a],[l,hi,a],front)
    const s = x < 0 ? r : l
    this.face([s,lo,a],[s,lo,b],[s,hi,b],[s,hi,a],side)
    if (hi < 9) this.face([l,hi,a],[r,hi,a],[r,hi,b],[l,hi,b],top)
    if (lo > 2) this.face([l,lo,a],[r,lo,a],[r,lo,b],[l,lo,b],side)
  }
  // Tapered shafts with a narrow golden rim on the western edge.
  post(a, b, r, r2 = r, dark = '#382737', mid = '#784332', rim = '#ffb25c') {
    const point = (p, w, i) => [p[0] + w*cos(i*tau/7), p[1], p[2] + w*sin(i*tau/7)]
    for (let i = 0; i < 7; i++) {
      this.face(point(a,r,i),point(a,r,i+1),point(b,r2,i+1),point(b,r2,i),
        i === 3 ? rim : i === 2 || i === 4 ? mid : dark)
    }
  }
  add(group, material, fixed = false) {
    if (!this.positions.length) return
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    if (this.uvs.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geo.setIndex(this.indices)
    const mesh = new THREE.Mesh(geo, material)
    mesh.userData.fixed = fixed
    // Draw distance is culled by road section after the GPU bend.
    mesh.frustumCulled = false
    group.add(mesh)
    return mesh
  }
}

function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h, seed(w + h))
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.wrapT = tex.wrapS = THREE.RepeatWrapping
  return tex
}

// Multi-scale grain over painted marks breaks up uninterrupted surfaces.
function weather(c, w, h, random, strength) {
  const noise = document.createElement('canvas')
  noise.width = noise.height = 256
  const ctx = noise.getContext('2d')
  const pix = ctx.createImageData(256, 256)
  for (let i = 0; i < pix.data.length; i += 4) {
    pix.data[i] = pix.data[i + 1] = pix.data[i + 2] = random()*255
    pix.data[i + 3] = 255
  }
  ctx.putImageData(pix, 0, 0)
  c.save()
  c.globalCompositeOperation = 'overlay'
  for (const [size, scale] of [[8192,.11],[2048,.105],[768,.1],[256,.3]]) {
    c.globalAlpha = strength * scale
    for (let x = 0; x < w; x += size) for (let y = 0; y < h; y += size) c.drawImage(noise,x,y,size,size)
  }
  c.restore()
}

function asphalt(c, w, h, rand) {
  c.save()
  c.scale(w / 16, h / 64)
  c.translate(8, 0)
  const rect = (color, x, y, dx, dy) => { c.fillStyle = color; c.fillRect(x,y,dx,dy) }
  const gradient = c.createLinearGradient(-8,0,8,0)
  for (const [at, color] of [[0,'#654550'],[.1,'#a77660'],[.22,'#bd8968'],[.42,'#845f58'],
    [.72,'#705768'],[.93,'#554d60'],[1,'#372b41']]) gradient.addColorStop(at, color)
  rect(gradient,-8,0,16,64)
  for (let i = 0; i < 300; i++) {
    const x = (i%2 ? 1 : -1) * (1.45 + rand()*.66 + (i%4 > 1 ? 2.3 : 0))
    rect('#33274109', x, rand()*64, rand()*.47, 2 + rand()*17)
  }
  for (let i = 0; i < 29; i++) {
    const x = rand()*12 - 6, d = rand()*60
    rect('#302d4515',x,d,rand()*1.7,rand()*3.4)
  }
  for (let i = 0; i < 52; i++) {
    const x = rand()*13 - 6.5, d = rand()*64, angle = rand()*tau
    c.beginPath()
    c.moveTo(x,d)
    for (let k = 1; k < 24; k++) {
      c.lineTo(x + .12*k*cos(angle) + .17*rand(),d + .12*k*sin(angle) + .18*rand())
    }
    c.lineWidth = .012 + rand()*.033
    c.strokeStyle = '#21172c65'
    c.stroke()
  }
  for (let s of [-1, 1]) {
    rect('#ffe096',s*.15-.066,0,.132,64)
    rect('#ffbd36',s*.15-.047,0,.105,64)
    rect('#ffe9c9',s*5.89-.078,0,.156,64)
    for (let i = 0; i < 3500; i++) {
      const x = (i%2 ? .15 : 5.89) + rand()*.16 - .09
      rect('#5b41464a',s*x,64*rand(),.01+rand()*.042,.015+rand()**3*.24)
    }
    for (let i = 0; i < 1600; i++) {
      rect(i%3 ? '#32253977' : '#e9b98988',s*(6.55 - rand()**3),64*rand(),.02 + rand()*.05,.03 + rand()*.05)
    }
  }
  for (let i = 0; i < 5; i++) {
    const d = 2 + rand()*47, x = rand()*6 - 3, s = i%2 ? 1 : -1
    for (let t of [0,1.59]) {
      c.strokeStyle = '#18162744'
      c.lineWidth = .17
      c.beginPath()
      c.moveTo(x+t,d)
      c.bezierCurveTo(x+t,d+2,x+t+2.7*s,d+5,x+t+1.75*s,d+10)
      c.stroke()
    }
  }
  // Paint each tree shadow into one silhouette to avoid dark seams where
  // the leaves overlap. Repeated with the same trunk positions each block.
  const shade = '#141736ac'
  rect(shade,-7,0,1.22,64)
  for (let d = 0; d < 64; d += 4) rect(shade,-6.55,d,.93,.17)
  for (let d of [14,40]) {
    c.beginPath()
    c.moveTo(-7.7,d-.2)
    c.lineTo(3,d-9.2)
    c.lineTo(3,d-8.96)
    c.lineTo(-7.7,d+.26)
    c.closePath()
    c.save()
    c.translate(3,d-9.08)
    c.scale(1,.72)
    for (let n = 0; n < 17; n++) {
      c.rotate(tau/17 + rand()*.13)
      const length = 1.8 + rand()*2.4
      c.moveTo(0,0)
      for (let i = 1; i < 39; i++) c.lineTo(length*i/39, .51*sin(i*PI/39)*(.25 + .7*(i%2)))
      for (let i = 39; i > 0; i--) c.lineTo(length*i/39,-.48*sin(i*PI/39)*(.35 + .7*(i%2)))
      c.closePath()
    }
    c.restore()
    c.fillStyle = shade
    c.fill()
  }
  for (let d of [28,60]) {
    c.save()
    c.translate(-8,d)
    c.rotate(-.7)
    rect(shade,0,-.15,16,.22)
    rect(shade,14.4,-1.3,.14,2.5)
    c.restore()
  }
  c.restore()
  weather(c,w,h,rand,.87)
}

function sandstone(c, w, h, rand) {
  c.fillStyle = '#e8c3ae'
  c.fillRect(0,0,w,h)
  for (let k = 0; k < 480; k++) {
    const y = rand()*h, x = rand()*w, width = 6 + rand()**2*280
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x + width*.45,y - width*.085)
    c.lineTo(x + width,y - width*.05)
    c.lineTo(x + width*.74,y + 5)
    c.lineTo(x + width*.48,y + 10)
    c.fillStyle = k%4 ? '#45294c2b' : '#fff9be52'
    c.fill()
  }
  // Weathered strata. The shadow below each ledge is broken by recessed
  // vertical clefts and the thin, pale rim where the sun catches the stone.
  for(let layer = 0; layer < 21; layer++) {
    const y = (layer + rand()*.65)*h/21
    const edge = x => y + 3.4*sin(x*.047+layer) + 6*cos(x*.024) + 2*sin(x*.16)
    for(let x=-32; x<w; x+=13) {
      const top = edge(x), next = edge(x+13), fall = 1 + rand()**2*7
      c.beginPath()
      c.moveTo(x,top)
      c.lineTo(x+14,next)
      c.lineTo(x+14,next+fall)
      c.lineTo(x,top+fall*1.5)
      c.fillStyle = layer%3 ? '#2e192537' : '#38213860'
      c.fill()
      c.strokeStyle='#fff5c264'
      c.lineWidth = .6 + rand()*1.3
      c.beginPath()
      c.moveTo(x,top-1)
      c.lineTo(x+14,next-1)
      c.stroke()
    }
  }
  for(let i=0;i<65;i++) {
    const x = rand()*w, y = rand()*h
    const side = i%2 ? -1 : 1
    c.beginPath()
    c.moveTo(x,y)
    for(let j=0; j<9; j++) c.lineTo(x + j*side*2 + rand()*7,y+j*8)
    c.strokeStyle = '#2b202b55'
    c.lineWidth = 1.2 + rand()**2*4
    c.stroke()
  }

  weather(c,w,h,rand,1.18)
}

function foliage(c,w,h,rand) {
  // Upper atlas row is a sunlit, serrated palm frond, lower row chaparral.
  c.save()
  c.scale(w/512,h/1024)
  c.fillStyle = '#d2b599'
  c.fillRect(254,0,4,499)
  for (let s of [-1,1]) for (let i = 0; i < 63; i++) {
    const y = i*7
    const x = s*(40 + 195*sin(PI*(i+2)/71))*(.8+.2*rand())
    c.fillStyle = ['#fff5ca','#acb1a7','#efe5cb','#b7a484','#e8d5b6'][i%5]
    c.beginPath()
    c.moveTo(256,y)
    c.lineTo(256+x*.72,y+11)
    c.lineTo(256+x,Math.min(510,y+24+76*rand()))
    c.lineTo(256+x*.45,y+28)
    c.lineTo(256,y+12)
    c.fill()
  }
  for (let n = 0; n < 42; n++) {
    let x = 256, y = 1019
    const dx = rand()*342-171
    const dy = -325 - rand()*113 + Math.abs(dx)*.56
    for (let j = 0; j < 10; j++) {
      c.beginPath()
      c.moveTo(x,y)
      x += dx*.1 + rand()*16-8
      y += dy*.1
      c.lineTo(x,y)
      c.strokeStyle = '#4e3647'
      c.lineWidth = 7-j*.62
      c.stroke()
      if (j < 4) continue
      for (let m = 0; m < 25; m++) {
        const u = x + rand()*92 - 46, v = y + rand()*70 - 35
        if (u < 10 || u > 500 || v < 530) continue
        c.fillStyle = j === 9 && m%2 ? '#fff1ab' : ['#6b5755','#b9b090','#e9d2a5','#a59785'][m%4]
        c.beginPath()
        c.ellipse(u,v,5+rand()*7,5+rand()*8,rand()*PI,0,tau)
        c.fill()
      }
    }
  }
  c.restore()
}

function signage(c) {
  c.fillStyle = '#254237'
  c.fillRect(0,0,1024,512)
  c.strokeStyle = '#fff2cb'
  c.lineWidth = 18
  c.strokeRect(22,22,980,468)
  function label(text,y,size,color,fit) {
    c.font = 'italic 900 '+size+'px "Barlow Condensed", "DejaVu Sans", sans-serif'
    c.fillStyle = color
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.save()
    c.translate(512,y)
    c.scale(fit/c.measureText(text).width,1)
    c.fillText(text,0,0)
    c.restore()
  }
  label('CANYON ROAD',184,204,'#ffebb8',873)
  label('LOS  ANGELES',369,125,'#eacca1',648)
  for (const [i,base,stripe,text] of [[0,'#13273a','#ff3b25','X-BLADZ'],[1,'#197778','#ffc344','PUP ’N’ SUDS']]) {
    const y = 512 + i*256
    c.fillStyle = base
    c.fillRect(0,y,1024,256)
    c.fillStyle = stripe
    c.fillRect(0,y+10,1024,18)
    c.fillRect(0,y+231,1024,14)
    label(text,y+132,201,'#fff5cf',939)
  }
}

function palm(m, leaf, x, d, height, rand) {
  const lean = (rand() - .5)*1.6
  let prev = [x,-.44,d]
  const count = 23
  for (let j = 1; j <= count; j++) {
    const t = j/count, r = .255 - t*.118
    const top = [x + lean*t*t, height*t, d + t*.56]
    m.post(prev,top,r,r+.017,j%2 ? '#4d3142' : '#523039','#895035','#ffb562')
    prev = top
  }
  for (let j = 0; j < 18; j++) {
    const angle = j*2.4 + rand()*.18
    const u = cos(angle), v = sin(angle)
    const length = 2.1 + rand()*1.55
    const rise = .78 + j*.13, drop = 3.05 - j*.095
    const tint = j < 5 ? '#5c3a42' : u < 0 ? '#897234' : '#3c4339'
    const tip = j < 5 ? '#754137' : u < -.4 ? '#ffc642' : '#898637'
    function point(t, s) {
      const w = s*length*.205
      return [prev[0] + length*t*u - w*v, height + rise*sin(1.83*t) - drop*t*t, prev[2] + length*t*v + w*u]
    }
    for (let i = 0; i < 4; i++) {
      const a = i/4, b = (i+1)/4
      leaf.face(point(a,-1),point(a,1),point(b,1),point(b,-1),i < 3 ? tint : tip,i < 2 ? tint : tip,
        [.003,.998-a*.495,.997,.998-b*.495])
    }
  }
}

function bush(leaf,x,y,d,w,h,top = '#928544') {
  for (let i = 0; i < 3; i++) {
    const dx = w*cos(i*PI/3), dz = w*sin(i*PI/3)
    leaf.face([x-dx,y,d-dz],[x+dx,y,d+dz],[x+dx,y+h,d+dz],[x-dx,y+h,d-dz],
      '#423140',top,[.003,.003,.997,.497])
  }
}

function utility(m,d) {
  const x = -8.48
  m.post([x,-.6,d],[x,10,d],.166,.107)
  m.box(x,9.31,d,2.66,.16,.16,'#51323b','#ad6350')
  m.post([x+.45,7.21,d],[x+.45,8.32,d],.31,.31,'#544351','#7a6b76','#ffcb93')
  for (let j of [-1,0,1]) {
    const u = x + 1.15*j
    m.box(u,9.53,d,.16,.38,.13,'#332a3a','#957371')
    const cable = (i,h) => [u, h - 1.51*sin(PI*i/16),d+2*i]
    for (let i = 0; i < 16; i++) {
      m.face(cable(i,9.62),cable(i+1,9.62),cable(i+1,9.66),cable(i,9.66),'#332432')
    }
  }
}

function chevron(m,x,d,dir) {
  m.box(x,1.15,d+.1,.11,2.3,.09,'#655054','#ffe395')
  m.box(x,2.07,d,.98,1.34,.07,'#312737','#d59f6e')
  m.box(x,2.07,d,.9,1.25,.09,'#ffbc20')
  for (const s of [-1,1]) {
    const p = (a,b) => [x + dir*a, 2.07 + s*b,d-.055]
    m.face(p(-.08,0),p(.36,0),p(.015,.55),p(-.395,.55),'#191829')
  }
}

function shoulder(m,d) {
  m.box(-7.19,.025,d+1,.94,.25,2,'#795347','#644857','#a6735a')
  // Rolled steel guardrail, sunset glints along the two ridges.
  const profile = [[-6.91,.44],[-6.71,.52],[-6.71,.58],[-6.82,.65],[-6.71,.74],[-6.71,.81],[-6.91,.88]]
  const bands = ['#514457','#997672','#d7b6ac','#513c4a','#98818d','#ffe1a4']
  for (let i = 0; i < bands.length; i++) {
    const a = profile[i], b = profile[i+1]
    m.face([...a,d],[...a,d+2],[...b,d+2],[...b,d],bands[i])
  }
  m.box(6.98,.055,d+1,1.28,.23,2,'#bb755b','#d78f68','#b47e60')
  if (d%4 === 0) {
    m.box(-7,.5,d,.215,.95,.18,'#4b3c46','#625261','#d69e73')
    m.box(-6.76,.656,d,.16,.092,.093,'#312534')
    if (d%8 === 0) {
      m.box(-6.99,.962,d,.19,.143,.122,'#ffe881','#d27a44')
      m.box(0,.012,d,.09,.024,.16,'#ffbf38','#82504e','#ffda73')
    }
  }
}

function banner(m, signs, x, d, team) {
  const y = 4.7
  const u = x + Math.sign(x)*.87
  m.post([x,0,d],[x,y,d],.048,.04)
  // Sign atlas runs along the long axis of the race flag.
  const low = .254-team*.25, high = .496-team*.25
  signs.face([x,1.2,d],[x,y,d],[u,y-.05,d+.15],[u,1.34,d+.15],
    '#ffdabc','#ffecd3',[.004,x<0 ? low : high,.996,x<0 ? high : low])
}

function house(m,x,d,y,rand) {
  const h = 2.4 + rand()*1.8
  m.box(x,y+h/2,d,6,h,8,'#a26455','#f1a975','#efb488')
  m.box(x,y+h,d,7.1,.29,8.5,'#66404b','#824435','#faa066')
  m.box(x-3.04,y+h-1.31,d,.15,1.65,6.61,'#784556','#524153')
  for (let i = -3; i <= 3; i++) {
    m.box(x-3.16,y+h-1.31,d+i,.18,1.66,.124,'#513648','#f4ac7b')
    if (rand() < .48) m.box(x-3.17,y+h-1.31,d+i+.5,.12,1.58,.83,'#c5643f','#ffcf77')
  }
}

function ridge(d) {
  const short = d > 160 && d < 330 ? .36 : 1
  return (8.2 + 2.8*sin(d*.085) + 1.9*cos(d*.145) + .86*sin(d*1.61))*short
}

// Erosion along the road cut leaves overhanging, fractured shelves. Coarse
// blocks use the same projected rock texture as the slope behind them.
function shelf(cliffs,x,y,d,length,height,rand) {
  const edge = (t, u, v) => [x+t, y+height*u, d+length*v]
  const a = edge(.7,-.15,-.03), b = edge(.54,-.1,.91)
  const c = edge(-.11,.25,.77), e = edge(.13,.31,.08)
  const f = edge(.17,.75,.14), g = edge(.01,.88,.42)
  const h = edge(.29,.75,.84), j = edge(1.5,1.15,.65)
  const k = edge(1.62,.86,.03), l = edge(1.9,-.12,-.09)
  cliffs.rock(a,b,c,e,'#332739','#754446')
  cliffs.rock(e,c,h,g,'#c87956','#ffcb8e')
  cliffs.rock(e,g,f,a,'#734043','#9c5650')
  cliffs.rock(a,f,k,l,'#603846','#986055')
  cliffs.rock(f,g,j,k,'#ffd199','#f5a475')
  cliffs.rock(g,h,j,j,'#ffce97','#e78e64')
  cliffs.rock(b,c,h,j,'#b2785b','#edb785')
  // Smaller debris catches a sliver of light in the shadow under each lip.
  for(let i=0;i<3;i++) {
    const t = .11 + rand()*.64
    cliffs.rock(edge(.1,0,t),edge(.04,0,t+.11),edge(.06,.11,t+.07),edge(.07,.08,t-.01),'#654050','#f7bf85')
  }
}

function yucca(m,x,d,h) {
  for(let i=0;i<19;i++) {
    const a=i*2.399, dx=cos(a), dz=sin(a)
    const spread = h*(.58-.027*i)
    const base = [x,.15,d], y = h*(.22+.035*i)
    const tip = [x+dx*spread,y+.15,d+dz*spread]
    const mid = s => [x+dx*spread*.4 + s*.074*dz,.15+y*.34,d+dz*spread*.4 - s*.074*dx]
    m.face(base,mid(1),tip,mid(-1),'#383331',dx<0?'#d2a149':'#7b833b')
  }
}


function hills(m, cliffs, leaf, d, rand) {
  const edge = (v,j) => {
    const h = ridge(v)
    return [[7.53,-.18,v],[8.57 + .31*sin(v),h*.14,v],[9.3 + .4*cos(v),h*.52,v],
      [11.62+sin(v),h*.82,v],[13.5,h,v],[22,h*.57,v]][j]
  }
  for (let i = 0; i < 5; i++) {
    const dark = ['#704654','#844b48','#ae624e','#b86e4a','#59394b'][i]
    const lit = ['#b76b58','#e69867','#ffb777','#ffd885','#bd795d'][i]
    cliffs.rock(edge(d,i),edge(d+2,i),edge(d+2,i+1),edge(d,i+1),rand() > .52 ? dark : lit,lit)
  }
  for (let j = 0; j < 3; j++) {
    const z = d+.4+j*.54, x = 7.28 + .21*cos(z*7), h = .38 + .26*sin(2*z)
    const a = [x,.14,z-.31], b = [x+.086,.14,z+.36]
    const c = [x+.23,h,z+.21], e = [x+.16,h*.84,z-.17]
    cliffs.rock(a,b,c,e,'#624153','#e1aa7b')
    cliffs.rock(e,c,[x+1,h*.8,z+.39],[x+.91,h+.22,z-.45],'#ffe1ae','#dc967a')
    cliffs.rock(a,e,[x+.91,h+.22,z-.45],[x+.87,.12,z-.46],'#995554','#995357')
  }
  const stone = seed(4131 + d*8379)
  const h = ridge(d)
  if (h > 4 && stone() > .18) {
    shelf(cliffs,8.22 + cos(d)*.4,.03,d,2.1+stone(),h*(.22+.2*stone()),stone)
    if (d%4 === 0) shelf(cliffs,9+sin(d)*.62,h*.29,d-1,2.3+stone()*2,h*(.24+.18*stone()),stone)
  }
  if (d%6 === 0 && (d < 86 || d > 174)) yucca(m,7.04,d,1.06+sin(d)*.41)
  // Gravel shoulder falls away sharply to the valley below.
  m.face([-7.45,.15,d],[-7.45,.15,d+2],[-10,-.7,d+2],[-10,-.7,d],'#966357','#815142')
  m.face([-10,-.7,d],[-10,-.7,d+2],[-22,-20,d+2],[-22,-20,d],'#815142','#45334a')
  if (rand() > .31) bush(leaf,7.72,0,d,.56+.81*rand(),.56+rand()*1.64)
  if (d%4 === 0) {
    const [x,y] = edge(d,3)
    bush(leaf,x,y-.7,d,1.4+rand()*2,1.8+rand()*3,'#847437')
    if (rand() > .45) bush(leaf,-8.8,-.52,d,1.24+rand(),.7+rand()*1.31,'#79522e')
  }
  if (d%8 === 0) {
    const y = ridge(d)
    if (d > 160 && d < 330 && d%16 === 0) house(m,15.28,d,y-.8,rand)
    else bush(leaf,13.2,y-1,d,2+rand()*4,3+rand()*4,'#71693b')
  }
  if (d%16 === 8) palm(m,leaf,7.89,d,6.05+rand()*4,rand)
  if (d%64 === 14 || d%64 === 40) palm(m,leaf,-7.75,d,7.9+rand()*2,rand)
  if (d%32 === 28) utility(m,d)
  if ((d > 88 && d < 174) || (d > 378 && d < 446)) {
    const h = 1.2 + .5*sin(d*.13)
    m.box(7.83,h/2,d+1,.92,h,1.986,'#805345','#bc795e','#e6a978')
    m.box(7.81,h,d+1,1,.13,2,'#b57554','#d48b62','#ffcb85')
    if (d%6 === 0) {
      m.box(7.28,.27,d,.11,.28,.28,'#493644')
      bush(leaf,7.35,.08,d,1,.85)
    }
  }
}

// Several layers of tinted hillside, valley neighbourhoods and an art-deco
// downtown skyline. They drift much more slowly than the foreground terrain.
function valley(scene) {
  const city = new Batch()
  const rand = seed(2234)
  for (let k = 0; k < 3; k++) {
    const depth = 155-k*12
    const y = x => 3 + k*-3 + 2.2*sin(x*.084+3*k) + 2.4*cos(x*.052) +
      .82*sin(x*.29+k) + .4*cos(x*3.8) + Math.max(0,x+16)*.12
    const color = ['#eda790','#a8727f','#79516c'][k]
    const haze = ['#ffcb94','#e39872','#c96c5e'][k]
    const tint = new THREE.Color(haze)
    const pink = new THREE.Color('#d49886')
    for (let x = -240; x < 240; x += 2) {
      const y1 = y(x), y2 = y(x+2)
      const low = Math.min(-5,y1-.5,y2-.5)
      const shade = new THREE.Color(color).lerp(tint, Math.exp(-((x+97)**2/725)))
      const glow = shade.getHex()
      const mist = shade.lerp(pink,1-THREE.MathUtils.smoothstep(Math.abs(x),26,68)).getHex()
      city.face([x,-212,depth],[x+2,-212,depth],[x+2,low,depth],[x,low,depth],color,mist)
      city.face([x,low,depth],[x+2,low,depth],[x+2,y2,depth],[x,y1,depth],mist,glow)
    }
  }
  city.face([-165,-13,52],[-14,-13,52],[-14,-13,150],[-165,-13,150],'#613957','#b86768')
  for (let x = -150; x < -16; x += 4) {
    city.face([x,-12.9,52],[x+.22,-12.9,52],[x+.22,-12.9,146],[x,-12.9,146],'#9d535a','#ffb171')
  }
  for (let d = 53; d < 145; d += 4) {
    city.face([-163,-12.9,d],[-14,-12.9,d],[-14,-12.9,d+.24],[-163,-12.9,d+.24],'#d78662')
  }
  // Order the neighbourhood by bearing. Often half its buildings (and many
  // more in portrait) are left of the screen as the camera follows the hill.
  const buildings = []
  for (let i = 0; i < 265; i++) {
    const x = -155 + 122*rand(), d = 56+rand()*66
    const start = city.indices.length
    const h = -9 + rand()**2*7 + (d-50)*.07, w = 1.5+rand()*3
    city.box(x,-11+h/2,d,w,22+h,2,['#93606a','#b97367','#b56c66'][i%3],'#734f68','#ffb56d')
    for (let j = 0; j < 11; j++) {
      const y = h-(j+1)*.6
      city.face([x-w*.46,y,d-1.01],[x+w*.46,y,d-1.01],
        [x+w*.46,y-.2,d-1.01],[x-w*.46,y-.2,d-1.01],rand() > .5 ? '#bb7268' : '#80495c')
      const u = x + .27*sin(j*5+i)*w
      if (j%3 === 1) city.face([u,y,d-1.02],[u+.27,y,d-1.02],[u+.27,y-.16,d-1.02],[u,y-.16,d-1.02],'#ffbe7e')
    }
    const bounds = new THREE.Box3(
      new THREE.Vector3(x-w/2,-22,-d-1), new THREE.Vector3(x+w/2,h,-d+1.02))
    buildings.push({ bearing:x/d, bounds, indices:city.indices.splice(start) })
  }
  // Low ridges screen the base of the skyscrapers, with the western edge of
  // each hill catching a thin strip of reflected golden light.
  for (const [z, color, lip] of [[52,'#864b57','#b56355'],[35,'#5f394d','#794456']]) {
    const rise = x => -7.9 + (z-52)*.24 + sin(x*.21)*1.9 + cos(x*.53) + .4*sin(x*2)
    for (let x = -177; x < -15; x++) {
      city.face([x,-85,z],[x+1,-85,z],[x+1,rise(x+1),z],[x,rise(x),z],color,lip)
    }
  }
  const slope = x => -6.84 - .76*sin(x*.24) + .38*cos(x*1.15)
  for (let x = -105; x < -17; x++) {
    const y = slope(x)
    city.face([x,-18,33],[x+1,-18,33],[x+1,slope(x+1),33],[x,y,33],'#55324a','#844655')
    for (let j = 0; j < 3; j++) {
      const u = x + j/3, h = y + .18 + rand()*.59
      const z = 32.75 + .04*((j+2*x)%4)
      city.face([u-.26,y-.5,z],[u+.41,y-.5,z],[u+.22,h,z],[u-.12,h-.1,z],
        '#673746',rand() < .5 ? '#804352' : '#8c4f50')
    }
    if (x%2 === 0) {
      const d = 39 + rand()*7, h = y + .35 + rand()*1.35
      city.box(x,h-3,d,1.58,6,.96,'#74435a','#5e354e','#e28363')
      for (let j = 0; j < 3; j++) {
        city.box(x,h-.3-j*.5,d-.5,1.4,.22,.05,'#ab5b56')
        city.box(x+rand()-.5,h-.3-j*.5,d-.54,.26,.17,.05,'#ffab60')
      }
    }
  }
  const towers = [[-45,22,4],[-49,16,3],[-40,20,4],[-36,13,3],[-33,18,3],[-54,14,3],
    [-61,12,4],[-73,10,3],[-68,10,3],[-28,12,2],[-23,11,2]]
  for (const [x,h,w] of towers) {
    const d = 108 + rand()*13
    const y = h-12.5
    city.box(x,y-(h+6)/2,d,w,h+6,w,'#875266','#694461','#df8273')
    if (h >= 19) {
      city.box(x,y+.6,d,w*.75,1.3,w*.75,'#a7656d','#774662')
      city.box(x,y+1.57,d,w*.53,.92,w*.52,'#d18072','#895869')
      city.box(x,y+3,d,.1,2.3,.1,'#90586a')
    }
    for (let i = -3; i < y; i += .51) {
      city.box(x,i,d-w/2-.03,w,.21,.05,'#704f6a')
      city.box(x+w/2+.03,i,d,.05,.22,w,'#563753')
      if (rand() > .58) city.box(x+rand()*w*.6-w*.3,i,d-w/2-.07,.37,.14,.05,'#ffc580')
    }
    city.box(x-w*.48,y-h/2,d-w/2-.12,.14,h,.21,'#ffcf89')
  }
  const group = new THREE.Group()
  group.userData.fixed = true
  const skyline = city.indices
  city.indices = []
  for (const b of buildings.sort((a,b)=>a.bearing-b.bearing)) {
    b.start = city.indices.length
    city.indices.push(...b.indices)
    delete b.indices
  }
  const skylineStart = city.indices.length
  city.indices.push(...skyline)
  // Sun haze in the air between the ridge and downtown. Tint the vertices
  // once, keeping the distant buildings and lights in a single draw call.
  const hazeColor = new THREE.Color('#ffb568')
  for(let i=0; i<city.positions.length; i+=3) {
    const x = city.positions[i], y = city.positions[i+1], z = city.positions[i+2]
    const weight = Math.max(0,1 - Math.abs(x - z*.6)/44)
    const gain = weight*weight*(.24 + .018*Math.min(12,Math.max(-7,y)))
    city.colors[i] += hazeColor.r*gain
    city.colors[i+1] += hazeColor.g*gain
    city.colors[i+2] += hazeColor.b*gain
  }
  const mesh = city.add(group,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}),true)
  // Only the distant city is undistorted, so ordinary frustum tests are
  // exact here. Skip an offscreen prefix without splitting the draw call.
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4()
  mesh.renderOrder = 1
  mesh.onBeforeRender = (_, scene, camera, geometry) => {
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
    frustum.setFromProjectionMatrix(matrix)
    const first = buildings.find(b=>frustum.intersectsBox(b.bounds))
    const offset = first?.start ?? skylineStart
    geometry.setDrawRange(offset,geometry.index.count-offset)
  }
  scene.add(group)
  return group
}

export function buildCanyon(scene,length) {
  scene.fog = new THREE.Fog('#d49886',21,123)
  const surface = (map,alphaTest = 0) => new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide,alphaTest,...(map && {map}),
  })
  const base = surface(), road = surface(texture(1024,4096,asphalt))
  // Project the horizon onto the asphalt after its centreline has bent.
  road.customProgramCacheKey = () => 'canyon-asphalt'
  road.userData.canyonPass = shader => {
    const varying = 'varying vec3 sunView;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <fog_vertex>', `
      #include <fog_vertex>
      sunView = cameraPosition - p.xyz;
    `)
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 eye = normalize(sunView);
      float reflected = max(dot(eye, normalize(vec3(.51,.17,.86))), 0.);
      float warm = smoothstep(.022,.17,diffuseColor.r - diffuseColor.b);
      float gain = pow(reflected,10.) * (.21 + 1.12 * diffuseColor.g);
      diffuseColor.rgb += gain * warm * vec3(1.13,.52,.17);
      diffuseColor.rgb += (1.-warm) * (1.-eye.y)*vec3(.013,.022,.036);
    `)
  }
  const rock = surface(texture(512,512,sandstone))
  const vegetation = surface(texture(512,1024,foliage),.46)
  const art = surface(texture(1024,1024,signage))
  const city = valley(scene)
  const blocks = []
  for (let start = -32; start < length+160; start += 32) {
    const rand = seed(start+258)
    const group = new THREE.Group()
    const m = new Batch(), asphalt = new Batch(), cliffs = new Batch(), leaf = new Batch(), signs = new Batch()
    for (let d = start; d < start+32; d += 2) {
      asphalt.face([-8,0,d],[8,0,d],[8,0,d+2],[-8,0,d+2],
        '#ffffff','#ffffff',[0,-d/64,1,-(d+2)/64])
      shoulder(m,d)
      hills(m,cliffs,leaf,d,rand)
      const turn = sin(d/46)
      if (Math.abs(turn) > .77 && d%12 === 0) chevron(m, -6.98*Math.sign(turn),d,Math.sign(turn))
      if (d === 12 || d === 312) {
        for (const [x,z] of [[6.77,d],[7.93,d-1.84]]) m.post([x,0,z],[x,3.42,z],.056,.056,'#5b4453','#716673','#ffbc64')
        signs.face([6.4,1.87,d+.28],[8.08,1.87,d-2.45],[8.08,3.49,d-2.45],[6.4,3.49,d+.28],
          '#fff1e6','#fff1e6',[.002,.501,.998,.998])
      }
      if ([34,46,184,200,346,358,546,562,574].includes(d)) {
        for (let side of [-1,1]) banner(m,signs,6.72*side,d,side < 0 ? 1 : 0)
      }
    }
    m.add(group,base)
    asphalt.add(group,road)
    cliffs.add(group,rock)
    leaf.add(group,vegetation)
    signs.add(group,art)
    blocks.push({start,group})
    scene.add(group)
  }
  function update(time,d) {
    city.position.set(3*sin(d*.009),0,-d+d*.015)
    for (const {group,start} of blocks) group.visible = start < d+125 && start > d-43
  }
  update(0,0)
  return update
}
