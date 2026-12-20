import * as THREE from 'three'

const ink = '#241f30', paper = '#fff2cc', red = '#d73916', orange = '#ff711d'
const lemon = '#ffc331', steel = '#595061', sun = '#ffbd69'
const { PI, sin, cos } = Math

// Paint mottling at several spatial scales onto a texture atlas once. Shared
// with the school wings so concrete, paint and plywood age in the same way.
export function weather(canvas, strength = 1) {
  const grain = document.createElement('canvas')
  grain.width = grain.height = 256
  const noise = grain.getContext('2d')
  const pixels = noise.createImageData(256, 256)
  let seed = 12
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647
    const gray = 255 * seed / 2147483647
    pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = gray
    pixels.data[i+3] = 255
  }
  noise.putImageData(pixels,0,0)
  const c = canvas.getContext('2d')
  c.save()
  c.globalCompositeOperation = 'overlay'
  for (const [scale, amount] of [[24,.13],[7,.09],[2.5,.13],[1,.21]]) {
    c.globalAlpha = strength * amount
    const size = 256 * scale
    for (let x = 0; x < canvas.width; x += size) {
      for (let y = 0; y < canvas.height; y += size) c.drawImage(grain,x,y,size,size)
    }
  }
  c.restore()
}

function surfaces() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  let seed = 784
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const swatches = {}
  const rect = (fill, ...dims) => {
    c.fillStyle = fill
    c.fillRect(...dims)
  }
  function paint(id, x, y, w, h, draw) {
    swatches[id] = [(x+1)/1024, 1-(y+1)/1024, (x+w-1)/1024, 1-(y+h-1)/1024]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    draw(w,h)
    c.restore()
  }
  function sticker(x,y,angle,text,fg,bg,scale = 1) {
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.scale(scale,scale)
    rect('#32213a80',-62,-19,129,44)
    rect('#ffeacc',-64,-21,128,42)
    rect(bg,-60,-17,120,34)
    c.fillStyle = fg
    c.font = 'italic 900 28px "Barlow Condensed", sans-serif'
    c.textAlign = 'center'
    c.fillText(text,0,10,113)
    c.restore()
  }
  function scars(width, height, count) {
    for (let i=0; i<count; i++) {
      const x=width*rand(), y=height*rand()
      const color = rand() > .55 ? '#3d1a2090' : '#fff4bd88'
      const n = 1 + 7*rand()**3
      for (let j=0;j<n;j++) rect(color,x+rand()*9,y+rand()*10,rand()*3,1+rand()**5*14)
    }
  }

  paint('plywood',0,0,640,1024,(w,h)=>{
    const glow = c.createLinearGradient(0,0,w,h)
    glow.addColorStop(0,'#ffca79')
    glow.addColorStop(.43,'#c58353')
    glow.addColorStop(1,'#805143')
    rect(glow,0,0,w,h)
    for (let i=0;i<4200;i++) {
      const x=rand()*w, y=rand()*h
      rect(i%2 ? '#ffdc862a':'#4b22221f',x,y,rand()*2,rand()**3*170)
    }
    // Wheel tracks and diagonal scuffing, with fasteners at the panel joins.
    for (let i=0;i<170;i++) {
      c.save()
      c.translate(rand()*w,rand()*h)
      c.rotate(rand()*.66-.33)
      rect('#34243736',0,0,2+rand()*5,rand()**2*135)
      c.restore()
    }
    for (const y of [4,510,1018]) {
      rect('#291827ac',0,y,w,4)
      rect('#ffd095',0,y+3,w,2)
      for (let x=65;x<w;x+=57) {
        rect('#542e23',x,y+(y>600?-8:8),5,5)
        rect('#fff1b4',x,y+(y>600?-7:9),4,2)
      }
    }
    rect('#44233179',w/2,0,3,h)
    for (const edge of [0,w-35]) {
      rect(ink,edge,0,35,h)
      for (let i=0;i<13;++i) {
        const y=i*82
        c.beginPath()
        c.moveTo(edge,y+20)
        c.lineTo(edge+35,y)
        c.lineTo(edge+35,y+41)
        c.lineTo(edge,y+61)
        c.fillStyle = lemon
        c.fill()
      }
    }
    for (const y of [367,571]) {
      c.beginPath()
      c.moveTo(125,y+100)
      c.lineTo(320,y)
      c.lineTo(515,y+100)
      c.strokeStyle='#37212aab'
      c.lineWidth=45
      c.stroke()
      c.strokeStyle='#ffdf63ed'
      c.lineWidth=27
      c.stroke()
    }
    sticker(153,797,.24,'SOUL SKATERS',paper,ink,1.2)
    sticker(110,852,-.15,'98',ink,lemon,.66)
    sticker(501,202,-.34,'PUP N SUDS',paper,'#35434c')
    sticker(519,240,.11,'NUNYA',paper,red,.75)
    scars(w,h,2960)
  })
  paint('hazard',640,0,384,200,(w,h)=>{
    rect('#fff0d5',0,0,w,h)
    c.beginPath()
    c.moveTo(0,0)
    c.lineTo(w/2,0)
    c.lineTo(0,h)
    c.moveTo(w,0)
    c.lineTo(w,h)
    c.lineTo(w/2,h)
    c.fillStyle='#e7380b'
    c.fill()
    rect('#ffaa55',0,0,w,5)
    rect('#60263880',0,h-13,w,13)
    scars(w,h,405)
  })
  paint('steel',640,210,384,526,(w,h)=>{
    const band = c.createLinearGradient(0,0,w,0)
    for (const [at,color] of [[0,'#281f34'],[.18,'#62445a'],[.3,'#ff8229'],[.34,'#fffad4'],
      [.4,'#ffb858'],[.46,'#945649'],[.5,'#ffeabd'],[.53,'#fffbd2'],[.59,'#a1b1c7'],[.64,'#7a8aa1'],[.69,'#533849'],[.78,'#201928'],[1,'#734837']]) {
      band.addColorStop(at,color)
    }
    rect(band,0,0,w,h)
    for (let i=0;i<340;i++) rect('#ffd78d33',rand()*w,rand()*h,rand()*4,rand()*124)
    scars(w,h,2140)
    sticker(150,411,-.22,'NUNYA',ink,lemon,.7)
    sticker(227,174,.25,'SOUL',paper,ink,.8)
  })
  paint('gravel',640,744,384,280,(w,h)=>{
    rect('#252131',0,0,w,h)
    const stones = ['#302a34','#4f4550','#161621','#413e46','#635158','#26222a']
    for (let i=0;i<3350;i++) {
      const x = w*rand(), y = h*rand(), r = 1+rand()**2*6.5
      c.beginPath()
      for (let j=0;j<5;j++) {
        const a = j*2*PI/5 + x
        c.lineTo(x+r*cos(a),y+r*sin(a))
      }
      c.fillStyle = stones[i%stones.length]
      c.fill()
      rect('#ffd19661',x-r*.66,y-r*.6,r*.92,r*.41)
    }
  })
  weather(canvas)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return { map,swatches }
}

// Group static details by material. Distances in each shape follow the course
// coordinate system, with -Z conversion only at the geometry boundary.
class Shapes {
  positions = []
  colors = []
  indices = []
  palette = new Map()

  triangle(a, b, c, color) {
    const i = this.positions.length / 3
    this.indices.push(i, i+1, i+2)
    if (!this.palette.has(color)) this.palette.set(color, new THREE.Color(color).toArray())
    const rgb = this.palette.get(color)
    for (const [x, y, d] of [a, b, c]) {
      this.positions.push(x, y, -d)
      this.colors.push(...rgb)
    }
  }

  face(a, b, c, d, color) {
    this.triangle(a, b, c, color)
    const i = this.positions.length / 3
    this.positions.push(d[0],d[1],-d[2])
    this.colors.push(...this.palette.get(color))
    this.indices.push(i-3, i-1, i)
  }

  box(x, y, d, w, h, length, front, side = front, top = front) {
    const l = x - w/2, r = x + w/2, u = y + h/2, b = y - h/2
    const a = d - length/2, z = d + length/2
    this.face([l,b,a], [r,b,a], [r,u,a], [l,u,a], front)
    this.face([l,b,z], [r,b,z], [r,u,z], [l,u,z], side)
    this.face([l,u,a], [r,u,a], [r,u,z], [l,u,z], top)
    this.face([l,b,a], [r,b,a], [r,b,z], [l,b,z], side)
    for (const s of [l, r]) this.face([s,b,a], [s,b,z], [s,u,z], [s,u,a], side)
  }

  disc(x, y, d, radius, color) {
    const point = i => [x + cos(i * PI/6)*radius, y + sin(i * PI/6)*radius, d]
    for (let i = 0; i < 12; i++) this.triangle([x,y,d], point(i), point(i+1), color)
  }

  shadow(x, d, width, length, offset = 0.2) {
    const l = x - width/2, r = x + width/2, z = d + length, y = 0.014
    this.face([l,y,d], [r,y,d], [r+offset,y,z], [l+offset,y,z], ink)
  }

  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    return g
  }
}

// Textured quads share a single draw call for the whole length of the course.
class Surfaces {
  positions = []
  uv = []
  constructor() {
    this.atlas = surfaces()
  }
  face(id, a, b, c, d, x1 = 0, x2 = 1, y1 = 0, y2 = 1) {
    const [u,v,w,h] = this.atlas.swatches[id]
    const l = u + (w-u)*x1, r = u + (w-u)*x2
    const t = v + (h-v)*y1, bottom = v + (h-v)*y2
    for (const [x,y,z] of [a,b,c,a,c,d]) this.positions.push(x,y,-z)
    this.uv.push(l,t, r,t, r,bottom, l,t, r,bottom, l,bottom)
  }
  mesh() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv,2))
    return new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:this.atlas.map, side:THREE.DoubleSide}))
  }
}

function cone(b, shadows, x, d) {
  b.box(x,.056,d,.51,.105,.51,ink,'#29172b','#6e4542')
  shadows.face([x-.16,.035,d-.12],[x+.12,.035,d+.16],[x+.93,.035,d-.3],[x+.77,.035,d-.41],ink)
  const ring = (i, y) => {
    const r = .238 - y*.214, a = i*PI/5
    return [x + r*cos(a), y, d + r*sin(a)]
  }
  const heights = [.1,.31,.45,.62,.74,.86]
  for (let i=0;i<10;i++) {
    const bright = i>=2 && i<=6
    const shade = bright ? '#ff8727' : '#ee4011'
    for (let j=0;j<heights.length-1;j++) {
      const a=heights[j], z=heights[j+1]
      b.face(ring(i,a),ring(i+1,a),ring(i+1,z),ring(i,z),j%2 ? (bright ? '#fff3b9' : '#ffeee1') : shade)
    }
    b.triangle(ring(i,.86),ring(i+1,.86),[x,.86,d],red)
  }
}

function gravel(b, shadows, art, { x, d, width, length, height }) {
  const left = x-width/2, right = x+width/2
  // Match the road curvature with short strips over the entire collision area.
  const rows = Math.ceil(length)
  for (let j=0;j<rows;j++) {
    const near = d + length*j/rows, far = d + length*(j+1)/rows
    art.face('gravel',[left,.022,near],[right,.022,near],[right,.022,far],[left,.022,far],
      0,1,j/rows,(j+1)/rows)
  }
  for (let i=1;i<=92;i++) {
    const a = left+.12+((i*i*1.82+d)%(width-.24))
    const z = d+.12+((i*1.4623)%(length-.24)), r = .04+.06*(sin(i)+1)/2
    const tip = [a,.045+(height-.045)*i/92,z]
    b.triangle([a-r,.024,z],[a,.024,z-r],tip,'#837171')
    b.triangle([a,.024,z-r],[a+r,.024,z],tip,'#2f2733')
    b.triangle([a+r,.024,z],[a,.024,z+r],tip,'#584756')
    b.triangle([a,.024,z+r],[a-r,.024,z],tip,'#b27755')
  }
  for (const a of [left+.26,right-.26]) {
    cone(b, shadows, a, d+.26)
    cone(b, shadows, a, d+length-.26)
  }
}

function hurdle(b, shadows, art, { x, d, width, length, height }, lights) {
  const l = x - width/2, u = height - 0.025, base = height - 0.495
  shadows.shadow(x+0.66, d-0.15, width, length, 0.36)
  b.box(x, height-0.26, d+0.24, width, 0.52, 0.13, ink, '#743c32', sun)
  const n = Math.round(width/0.94), step = (width-0.06)/n
  for (let i=0; i<n; i++) {
    const a = l + i*step + 0.03, z = d+0.17
    art.face('hazard',[a,u,z], [a+step,u,z], [a+step,base,z], [a,base,z])
    const back = d+0.31
    art.face('hazard',[a+step,u,back], [a,u,back], [a,base,back], [a+step,base,back])
  }
  for (const s of [-1,1]) {
    const p = x + (width/2 - 0.25)*s
    shadows.shadow(p+0.2,d-0.02,0.34,length,0.1)
    b.box(p, 0.056, d + length/2, 0.4, 0.112, length, ink, '#363445', steel)
    b.box(p, 0.42, d+0.32, 0.155, 0.73, 0.18, steel, ink, sun)
    b.box(p-0.053, 0.28, d+0.22, 0.028, 0.34, 0.036, sun)
    for (const y of [height-0.12, height-0.39]) {
      b.disc(p, y, d+0.16, 0.042, ink)
      b.disc(p, y, d+0.15, 0.025, steel)
      b.disc(p-0.012, y+0.011, d+0.146, 0.012, paper)
    }
    b.box(p, height+0.043, d+0.24, 0.16, 0.092, 0.15, ink)
    b.disc(p, height+0.146, d+0.15, 0.14, ink)
    b.disc(p, height+0.146, d+0.14, 0.117, red)
    b.disc(p, height+0.146, d+0.13, 0.103, orange)
    lights.disc(p, height+0.153, d+0.12, 0.068, lemon)
    b.disc(p-0.025, height+0.18, d+0.118, 0.035, paper)
  }
}

function ramp(b, shadows, art, { x, d, width, length, height }) {
  const w = width/2, end = d + length
  const p = (a,t,offset=0) => [x+a,height*t + 0.006 + offset,d + length*t]
  const dx = 1.18*height, dz = .95*height
  shadows.shadow(x, d, width + .07, length - dz, dx)
  shadows.face([x-w+dx,.014,end-dz],[x+w+dx,.014,end-dz],
    [x+w,.014,end],[x-w,.014,end],ink)
  art.face('plywood',p(-w,1),p(w,1),p(w,0),p(-w,0))
  // The return kicker is visible on a free-skate U-turn.
  art.face('plywood',p(w,.91,-.07),p(-w,.91,-.07),[x-w,.02,end],[x+w,.02,end])
  for (const s of [-1,1]) {
    const a = w*s
    b.face(p(a,0),p(a,1),p(a,1,-0.105),p(a,0,-0.105), '#633622')
    b.face(p(a,0),p(a,1),p(a,1,-0.028),p(a,0,-0.028), sun)
    b.box(x+a-s*0.085, 0.058, d+length/2, 0.14, 0.116, length-0.4, ink, '#673122', '#aa6035')
    // Open timber braces keep the silhouette light when approaching side on.
    for (let i=1; i<=4; i++) {
      const t = i/4-0.02
      b.box(x+a-s*0.099, height*t/2, d+length*t, 0.16, height*t, 0.17, '#a25a2a', '#5c322b', sun)
    }
    const post = a-s*0.061
    b.face([x+post,0,end],p(post,0.48,-0.15),p(post,0.48),[x+post,0.15,end],'#a46039')
  }
  for (const t of [0.35,0.6,0.97]) b.box(x,height*t-0.1,d+t*length,width-0.26,0.13,0.13,'#744130')
  b.box(x, height-0.036,end-0.01,width+0.03,0.092,0.068, '#d89055', steel, paper)
  b.box(x, 0.017,d+0.055,width,0.034,0.11,ink, steel,'#b48b7e')
}

function rail(b, shadows, art, { x, d, length, height }) {
  // The gradient runs around the tube, from blue sky through reflected sunset
  // to the dark underside. Repeat down its length to preserve weld detail.
  const r = 0.082, y = height-r, count = 16
  const point = (i,t) => [x-r*sin(i*2*PI/count), y-r*cos(i*2*PI/count), d+t]
  for (let j=0; j<4; j++) {
    const start = j*length/4, end = start+length/4
    for (let i=0; i<count; i++) {
      art.face('steel',point(i,end),point(i+1,end),point(i+1,start),point(i,start),i/count,(i+1)/count)
    }
  }
  const dx = 1.18*y, dz = .95*y
  for (let j=0;j<length;j+=2) shadows.shadow(x+dx,d-dz+j,.17,Math.min(2,length-j),0)
  b.disc(x,y,d,r,'#d79257')
  b.disc(x,y,d-0.003,r-0.014,'#5a4252')
  b.disc(x,y,d-0.005,r-0.029,ink)
  for (let j=0;j<=4;j++) {
    const z = d+0.24+(length-0.48)*j/4
    shadows.shadow(x+0.05,z-0.24,0.48,0.43)
    shadows.face([x-0.09,0.013,z], [x+0.04,0.013,z+0.1],
      [x+dx+.05,.013,z-dz+.09], [x+dx-.07,.013,z-dz],ink)
    b.box(x,0.026,z,0.44,0.052,0.37,ink,ink,'#966857')
    b.box(x,0.075,z,0.2,0.09,0.2,steel,ink,sun)
    b.box(x,y/2,z,0.13,y,0.14,steel,ink)
    b.box(x-0.041,y/2,z-0.071,0.034,y,0.01,sun)
    b.box(x+0.033,y/2,z-0.071,0.026,y,0.01,ink)
    for (const a of [-1,1]) {
      for (const t of [-1,1]) b.box(x+0.163*a,0.063,z+0.12*t,0.04,0.036,0.044,ink,steel,paper)
    }
  }
}

function finish(scene, b, shadows, d) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const c = canvas.getContext('2d')
  c.fillStyle = ink
  c.fillRect(0, 0, 1024, 256)
  c.fillStyle = paper
  c.font = 'italic 900 189px "Barlow Condensed", sans-serif'
  c.textAlign = 'center'
  c.fillText('FINISH', 512, 201, 785)
  c.fillStyle = lemon
  c.fillRect(0, 0, 1024, 14)
  c.fillRect(0, 242, 1024, 14)
  weather(canvas)
  const label = new THREE.CanvasTexture(canvas)
  label.colorSpace = THREE.SRGBColorSpace
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.45,1.62), new THREE.MeshBasicMaterial({map:label}))
  mesh.position.set(0, 5.19, -d + 0.26)
  scene.add(mesh)
  b.box(0,5.19,d,12.46,1.62,0.48,ink)
  for (const s of [-1,1]) {
    const x = 6.15*s
    shadows.shadow(x, d-0.5, 0.4, 1.16)
    b.box(x,2.33,d,0.24,4.66,0.53,ink,steel)
    b.box(x,2.33,d-0.29,0.17,4.66,0.08,lemon)
    b.box(x,0.46,d,0.34,0.92,0.98,red,ink,orange)
    b.box(x,6.26,d,0.065,1.24,0.065,ink)
    for (let j = 0; j < 6; j++) {
      for (let i = 0; i < 4; i++) {
        const left = s*(3.225 + 0.5*j), right = left + s*0.5
        const y = 4.38 + 0.405*i, z = d-0.25
        if ((i+j)%2) b.face([left,y,z], [right,y,z], [right,y+0.405,z], [left,y+0.405,z], paper)
        const corner = (a, h) => [x - s*a*0.183, 6.13 + h*0.175 + 0.045*sin(a), d + 0.13*sin(a)]
        b.face(corner(j,i),corner(j,i+1),corner(j+1,i+1),corner(j+1,i),(i+j)%2 ? ink : paper)
      }
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = -6 + i*0.4
    for (let j = 0; j < 3; j++) {
      const z = d + 0.4*j
      b.face([x,0.02,z], [x+0.4,0.02,z], [x+0.4,0.02,z+0.4], [x,0.02,z+0.4], (i+j)%2 ? ink : paper)
    }
  }
  return mesh
}

export function addProps(scene, run) {
  const solid = new Shapes(), shadows = new Shapes(), lights = new Shapes()
  const material = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide})
  const shade = new THREE.MeshBasicMaterial({color:ink, transparent:true, opacity:0.4, depthWrite:false, side:THREE.DoubleSide})
  const art = new Surfaces()
  const builders = { ramp, hurdle, rail, gravel }
  // Mark offsets into the same four batches, in track order. Every view
  // needs just one contiguous range per material, including U-turns.
  const offsets = () => [solid.indices.length, shadows.indices.length, art.positions.length/3, lights.indices.length]
  const sections = []
  for (const f of [...run.features].sort((a,b) => a.d-b.d)) {
    if (!Object.hasOwn(builders, f.type)) continue
    sections.push({ start:f.d, end:f.d+f.length, offsets:offsets() })
    builders[f.type](solid, shadows, art, f, lights)
  }
  const end = run.stage.length
  sections.push({ start:end, end:end+1.2, offsets:offsets() })
  const banner = finish(scene, solid, shadows, end)
  const total = offsets()
  const lamp = material.clone()
  const meshes = [new THREE.Mesh(solid.geometry(), material), new THREE.Mesh(shadows.geometry(), shade),
    art.mesh(), new THREE.Mesh(lights.geometry(), lamp)]
  scene.add(...meshes)
  // Linear fog hides all detail at far. Keep exponential fog to <1% contrast.
  const reach = scene.fog?.far ?? 270
  return (time,d = run.d,current = run) => {
    const orbit = current.turn || Math.abs(current.look || 0)>1
    const near = d - (orbit || current.direction < 0 ? reach : 12)
    const far = d + (orbit || current.direction !== -1 ? reach : 12)
    let first = 0
    while (first < sections.length && sections[first].end < near) first++
    let last = first
    while (last < sections.length && sections[last].start <= far) last++
    const from = sections[first]?.offsets ?? total
    const to = sections[last]?.offsets ?? total
    banner.visible = near <= end && far >= end
    for (let i=0; i<meshes.length; i++) {
      meshes[i].visible = to[i] > from[i]
      meshes[i].geometry.setDrawRange(from[i], to[i]-from[i])
    }
    lamp.color.setRGB(1, 0.2 + 0.8 * (0.5 + 0.5 * cos(time * 6)) ** 4, 0.7)
  }
}
