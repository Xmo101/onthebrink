import * as THREE from 'three'

// Venice Beach. Scenery uses (x, height, metres down the course). Bright and
// shadowed faces are baked into each block, so the whole street needs no lights.
const black = '#1f1526', purple = '#472839', sun = '#ffc385', peach = '#eb935b'
const leftPalms = [3.55, 9.5, 22, 29.5, 41]
const rightPalms = [4.1, 19.5, 30, 42]
const tile = 48
const { PI, cos, sin } = Math
const tau = PI * 2
const colors = new Map()
function rgb(color) {
  if (!colors.has(color)) colors.set(color, new THREE.Color(color).toArray())
  return colors.get(color)
}

function seed(value) {
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}

function paint(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Keep the shared diagonal of each painted quad in the index buffer.
class Block {
  vertices = []
  colors = []
  uvs = []
  indices = []

  triangle(a, b, c, color, end = color) {
    const i = this.vertices.length / 3
    this.indices.push(i,i+1,i+2)
    this.vertices.push(a[0], a[1], -a[2], b[0], b[1], -b[2], c[0], c[1], -c[2])
    const [r, g, blue] = rgb(color)
    const [r2, g2, b2] = rgb(end)
    this.colors.push(r, g, blue, r, g, blue, r2, g2, b2)
  }

  face(a, b, c, d, color, end = color) {
    this.triangle(a, b, c, color, end)
    const i = this.vertices.length / 3
    this.vertices.push(d[0], d[1], -d[2])
    this.colors.push(...rgb(end))
    this.indices.push(i-1,i,i-3)
  }

  // Either direction is playable. Keep both ends but omit the outer face
  // that can only be seen from beyond the skating area.
  box(x, y, d, w, h, depth, front, side = front, top = front) {
    const l = x - w/2, r = x + w/2, a = d - depth/2, b = d + depth/2, u = y + h/2, v = y - h/2
    this.face([l, v, a], [r, v, a], [r, u, a], [l, u, a], front)
    this.face([r, v, b], [l, v, b], [l, u, b], [r, u, b], front)
    if (r > -6) this.face([l, v, b], [l, v, a], [l, u, a], [l, u, b], side)
    if (l < 6) this.face([r, v, a], [r, v, b], [r, u, b], [r, u, a], side)
    if (u < 9) this.face([l, u, a], [r, u, a], [r, u, b], [l, u, b], top)
    if (v > 2.8) this.face([l, v, b], [r, v, b], [r, v, a], [l, v, a], side)
  }

  // A tapered pole, with a fixed sunlight direction.
  pole(a, b, r, light, dark = light, endR = r, count = 5) {
    const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize()
    const u = new THREE.Vector3()
    if (Math.abs(axis.y) > .96) u.set(0, 0, 1)
    else u.set(0, 1, 0)
    u.cross(axis).normalize()
    const v = new THREE.Vector3().crossVectors(axis, u)
    function vertex(p, radius, s, t) {
      return [p[0] + radius*(s*u.x + t*v.x), p[1] + radius*(s*u.y + t*v.y), p[2] + radius*(s*u.z + t*v.z)]
    }
    let prevA, prevB
    for (let i = 0; i <= count; i++) {
      const s = cos(i*tau/count), t = sin(i*tau/count)
      const p = vertex(a, r, s, t), q = vertex(b, endR, s, t)
      if (i) {
        const dir = -(p[0] - a[0]) + (p[1] - a[1]) - .5*(p[2] - a[2])
        this.face(prevA, p, q, prevB, dir >= 0 ? light : dark)
      }
      prevA = p
      prevB = q
    }
  }

  oval(x, y, d, rx, rz, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = i*tau/n, b = (i + 1)*tau/n
      this.triangle([x, y, d], [x + rx*cos(a), y, d + rz*sin(a)], [x + rx*cos(b), y, d + rz*sin(b)], color)
    }
  }

  mapped(a, b, c, d, [x, y, w, h], color = '#ffffff', end = color) {
    this.face(a, b, c, d, color, end)
    const l = x/2048, r = (x + w)/2048, t = 1 - y/2048, bot = 1 - (y + h)/2048
    this.uvs.push(l, bot, r, bot, r, t, l, t)
  }

  build(material) {
    const g = new THREE.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    if (this.uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    return new THREE.Mesh(g, material)
  }
}

function gradient(c, x, y, w, h, stops) {
  const g = c.createLinearGradient(x, y, x + w, y + h)
  stops.forEach((color, i) => g.addColorStop(i/(stops.length - 1), color))
  return g
}

function rect(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

function poly(c, color, ...coords) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  c.fill()
}

function disk(c, color, x, y, r) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

function glow(c, color, x, y, r) {
  const bloom = c.createRadialGradient(x, y, 0, x, y, r)
  bloom.addColorStop(0, color)
  bloom.addColorStop(1, color.slice(0, 7)+'00')
  disk(c, bloom, x, y, r)
}

function word(c, text, x, y, w, h, fill, italic = false, stroke) {
  c.save()
  c.translate(x, y)
  c.font = '900 100px "Barlow Condensed", "DejaVu Sans", sans-serif'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  const measure = c.measureText(text)
  c.transform(w/measure.width, 0, italic ? -.3 : 0, h/76, 0, 0)
  if (stroke) {
    c.lineJoin = 'round'
    c.strokeStyle = stroke
    c.lineWidth = 14
    c.strokeText(text, 0, 3)
  }
  c.fillStyle = fill
  c.fillText(text, 0, 3)
  c.restore()
}

// Layer independently scaled grain over the painted surfaces. All of this is
// baked once. Slabs keep their fine texture even next to the wheels.
function grit(c, rand, strength, h = 2048) {
  const grain = document.createElement('canvas')
  grain.width = grain.height = 512
  const noise = grain.getContext('2d')
  const bytes = noise.createImageData(512, 512)
  for (let i = 0; i < bytes.data.length; i += 4) {
    bytes.data[i] = bytes.data[i + 1] = bytes.data[i + 2] = rand()*255
    bytes.data[i + 3] = 255
  }
  noise.putImageData(bytes, 0, 0)
  c.save()
  const w = c.canvas.width
  c.globalCompositeOperation = 'overlay'
  for (const [zoom, gain] of [[44, .11], [12, .14], [5, .105], [2, .09], [1, .17]]) {
    c.globalAlpha = strength*gain
    const step = 512*zoom
    for (let j = 0; j < h; j += step) {
      for (let i = 0; i < w; i += step) {
        c.drawImage(grain, i, j, step, step)
      }
    }
  }
  c.restore()
}

function pavement(c, w, h) {
  const rand = seed(9175)
  c.save()
  c.scale(w/22, h/tile)
  c.translate(8, 0)
  rect(c, gradient(c, -8, 0, 22, 0, ['#e59167', '#d89877', '#ad786d', '#8f696c', '#856069', '#685464', '#49303e']), -8, 0, 22, tile)
  const seam = '#462d438c', bright = '#ffe4ad9b'
  // Offset expansion cuts and little cracks leading out of the joints.
  for (let x = -7.3; x < 14; x += 4.15) {
    for (let d = 0; d < tile; d += 4) {
      rect(c, rand() < .5 ? '#fff1cb0a' : '#2b183814', x, d, 4.15, 4)
      rect(c, seam, x, d, .021, 4)
      rect(c, bright, x + .021, d, .016, 4)
      rect(c, seam, x, d, 4.15, .023)
      rect(c, bright, x, d + .023, 4.15, .017)
      for (let i = 0; i < 4; i++) {
        let u = x, v = d + rand()*4
        const dir = rand() - .5
        for (let j = 0; j < 6; j++) {
          const a = u + rand()*.11, b = v + .22*(rand() - .5) + dir*.14
          poly(c, seam, u, v, a, b, a + .008, b + (6 - j)*.002, u + .013, v + .012)
          u = a
          v = b
        }
      }
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = rand()*22 - 8, d = rand()*tile
    const n = 4 + rand()*18, r = .02 + rand()**3*.28
    const color = rand() > .58 ? '#3e2a3727' : '#ffe7b72e'
    for (let j = 0; j < n; j++) {
      const a = x + (rand() - .5)*r*1.7, b = d + (rand() - .5)*r
      rect(c, color, a, b, .009 + rand()*.09, .015 + rand()*.055)
    }
  }
  for (let i = 0; i < 180; i++) {
    c.save()
    c.translate(rand()*19 - 7, rand()*tile)
    c.rotate(rand() - .5)
    rect(c, '#24183226', 0, 0, .026, .2 + rand()**2*1.4)
    c.restore()
  }
  for (const off of [0, tile]) {
    for (const d of leftPalms) {
      const a = d + off
      // Slanting shadows from the sea wall, with warm reflected light near its cap.
      if (d !== 9.5 && d !== 29.5) {
        const length = d === 41 ? 9.5 : 5.8
        poly(c, '#211e478a', -7.21, a + .4, -4.59, a - 3.52, -4.59, a + length - 3.92, -7.21, a + length)
        rect(c, '#321f4091', -7.27, a, .15, length)
      }
      const crown = 15 + rand()*4
      const dy = 1.35 + rand()*.18
      poly(c, '#241a4388', -7.49, a - .54, crown, a - dy*(crown + 7) - .35, crown, a - dy*(crown + 7) + .35, -7.49, a + .54)
      poly(c, '#3223412c', -7.49, a - .66, crown, a - dy*(crown + 7) - .45, crown, a - dy*(crown + 7) + .45, -7.49, a + .66)
    }
    for (const d of rightPalms) {
      const a = d + off
      poly(c, '#21183596', 7.5, a - .43, 14, a - 10.4, 14, a - 9.6, 7.5, a + .43)
      glow(c, '#2f1f3bc0', 7.5, a, .89)
    }
  }
  c.restore()
  grit(c, rand, .79)
}

const shops = [
  ['VENICE', 'SURF SHOP', '#d15543', '#2e8887', '#ffe7a6'],
  ['PUP ’N’ SUDS', 'DOG WASH', '#266f76', '#b74744', '#ffdf85'],
  ['X-BLADZ', 'PRO SHOP', '#382035', '#a33532', '#ffe3b2'],
  ['PACIFIC', 'JUICE BAR', '#a64937', '#cb6532', '#ffce72'],
  ['SUNSET', 'CAFE', '#e49365', '#b73e32', '#5f2832'],
  ['VENICE', 'GYM', '#46718e', '#406575', '#ffe7b7'],
  ['SALT', 'TATTOO', '#352738', '#973e50', '#fbc68e'],
  ['VINYL', 'RECORDS ’98', '#8d4875', '#604353', '#ffe39a']
]

function poster(c, x, y, w, h, index) {
  c.save()
  c.translate(x, y)
  c.rotate(.12*sin(x*y*index))
  c.scale(w/100, h/135)
  const ink = ['#192039', '#771431', '#282136'][index%3]
  const paper = ['#fed581', '#ffb49a', '#d5afbf', '#dcc098'][index%4]
  rect(c, '#38213366', -49, -64, 104, 138)
  rect(c, paper, -50, -67, 100, 135)
  rect(c, ink, -45, -62, 90, 116)
  word(c, index%2 ? 'X-BLADZ' : 'NUNYA', 0, -46, 81, 20, paper, true)
  if (index%2) word(c, 'X', 0, -6, 67, 55, paper, true)
  else disk(c, paper, 0, -5, 21)
  word(c, index%2 ? 'PRO JAM' : 'LIVE 98', 0, 37, 72, 13, paper)
  rect(c, ink, -39, 59, 78, 3)
  c.restore()
}

function spray(c, label, x, y, w, h, color, edge, rand) {
  c.save()
  c.translate(x, y)
  c.rotate(-.08)
  for (let i = 0; i < 160; i++) {
    const dx = (rand() - .5)*w
    disk(c, color, dx, (rand() - .5)*h*1.36, rand()*1.3)
    if (i%13 === 0) rect(c, color, dx, 0, .85, h*(.33 + .47*rand()))
  }
  word(c, label, 0, 0, w, h, color, true, edge)
  poly(c, color, -w*.52, h*.66, w*.5, h*.52, -w*.3, h*.78)
  c.restore()
}

function shopAtlas(c) {
  const rand = seed(606)
  shops.forEach(([name, type, base, accent, letters], i) => {
    c.save()
    c.translate((i%2)*1024, Math.floor(i/2)*512)
    c.beginPath()
    c.rect(0, 0, 1024, 512)
    c.clip()
    rect(c, gradient(c, 0, 0, 30, 512, [base, '#e8956e', '#be735c', '#a16157', '#603746']), 0, 0, 1024, 512)
    for (let j = 0; j < 420; j++) {
      const x = rand()*1024, y = rand()*512
      const chip = j%3 ? '#41172b46' : '#ffcf89bf'
      const radius = rand()*15
      for (let k = 0; k < 13; k++) {
        const a = x + (rand() - .5)*radius*2, b = y + (rand() - .5)*radius*3
        rect(c, chip, a, b, 1 + rand()**2*8, 1 + rand()**2*11)
      }
      if (j%6 === 0) rect(c, '#46243536', x, y, rand()*8, rand()*110)
    }
    rect(c, '#7f4440', 0, 0, 1024, 16)
    rect(c, '#ffce97', 0, 1, 1024, 6)
    rect(c, '#34223788', 68, 39, 887, 168)
    rect(c, base, 62, 31, 882, 166)
    c.lineWidth = 4
    c.strokeStyle = letters
    c.strokeRect(69, 39, 868, 151)
    word(c, name, 502, 67, Math.min(572, name.length*55), 39, letters)
    word(c, type, 506, 139, Math.min(682, type.length*125), 63, '#471f30')
    word(c, type, 501, 133, Math.min(682, type.length*125), 63, letters)
    rect(c, gradient(c, 0, 197, 0, 315, ['#8e522c00', '#441e33a8', '#341a3099']), 0, 197, 1024, 315)
    rect(c, '#342334', 103, 229, 818, 270)
    for (let j = 0; j < 8; j++) {
      const x = 109 + j*101
      const lamp = j%2 === 0
      const glass = gradient(c, x, 240, 0, 225, ['#201424', lamp ? '#914531' : '#633836', '#392839', '#19172d'])
      rect(c, glass, x, 233, 94, 229)
      if (lamp) {
        glow(c, '#ff830fcc', x + 46, 311, 124)
        rect(c, '#ffc05b', x + 8, 292, 77, 4)
        rect(c, '#fff6bb', x + 21, 293, 49, 2)
      }
      for (let k = 0; k < 3; k++) {
        const sy = 344 + k*36
        rect(c, '#231427', x, sy, 94, 6)
        for (let p = 0; p < 9; p++) {
          const height = 13 + rand()*19
          rect(c, [accent, base, '#b66c38', '#402339', '#d69045'][Math.floor(rand()*5)], x + p*10, sy - height, 6, height)
        }
      }
      if (j%3 === 0) poster(c, x + 44, 377, 53, 78, i + j)
      poly(c, '#eeb09f2a', x, 338, x + 94, 300, x + 94, 391, x, 423)
      poly(c, '#fae8ae29', x + 9, 426, x + 68, 259, x + 81, 259, x + 22, 426)
      rect(c, '#eda260bb', x - 4, 251, 2, 210)
      rect(c, '#2c2031', x, 309, 94, 5)
      if (lamp) glow(c, '#ffaf379e', x + 46, 304, 35)
    }
    if (i === 1) {
      // The pet wash is one of the few stores that remembers the local crew.
      for (const [u, v] of [[286, 379], [765, 363]]) {
        disk(c, '#ffc56e', u, v, 28)
        for (let j = 0; j < 4; j++) {
          const a = 3.5 + j*.81
          disk(c, '#ffc56e', u + 43*cos(a), v + 43*sin(a), 11)
        }
      }
    }
    if (i === 2) spray(c, 'X-BLADZ', 719, 405, 288, 46, '#ed7c43', '#260d21', rand)
    if (i === 6) {
      rect(c, gradient(c, 0, 269, 0, 197, ['#27172d', '#594059', '#603c4f', '#342238']), 97, 257, 831, 226)
      for (let n = 276; n < 484; n += 9) rect(c, '#210f23', 97, n, 831, 2)
      spray(c, 'SOUL', 324, 363, 375, 121, '#f68787', '#140f19', rand)
      spray(c, 'SKATERS', 693, 390, 361, 82, '#ffc470', '#100d18', rand)
    }
    rect(c, '#c77756', 98, 472, 827, 6)
    rect(c, '#49273a', 96, 482, 832, 9)
    rect(c, '#211932', 454, 283, 115, 229)
    rect(c, '#98523c', 461, 289, 100, 205)
    rect(c, '#251b29', 465, 292, 91, 198)
    rect(c, '#562f33', 469, 302, 85, 154)
    word(c, 'OPEN', 512, 353, 63, 19, '#ff9870')
    glow(c, '#ff863450', 512, 353, 48)
    rect(c, '#e89563', 474, 392, 4, 56)
    for (const x of [28, 73, 953, 997]) {
      for (let k = 0; k < 3; k++) poster(c, x, 298 + 63*k, 44, 61, i + k)
    }
    if (i%3 === 0) spray(c, 'NUNYA', 79, 455, 127, 34, '#2d1834', '#dc945b', rand)
    for (let j = 0; j < 1100; j++) {
      const x = rand()*1024, y = rand()*512
      rect(c, j%2 ? '#320e2b80' : '#fbcda06e', x, y, rand()*4, rand()*5)
    }
    rect(c, gradient(c, 0, 205, 0, 91, ['#431c43c9', '#41183805']), 0, 203, 1024, 96)
    c.restore()
  })
  grit(c, rand, .58)
}

// One shared atlas for bark, individual palm leaves, sand and tagged concrete.
function coastAtlas(c) {
  const rand = seed(404)
  rect(c, gradient(c, 0, 0, 0, 512, ['#dc9972', '#865452', '#392e46']), 0, 0, 2048, 512)
  for (let j = 0; j < 6000; j++) {
    rect(c, j%2 ? '#6a334764' : '#ffbe8978', rand()*2048, rand()*512, rand()*8, rand()**2*16)
  }
  for (let i = 0; i < 36; i++) {
    c.save()
    c.translate(rand()*2010, rand()*512)
    c.rotate(rand()*1.1 - .55)
    c.strokeStyle = ['#9e2c3494', '#372440bb', '#eb814a98', '#9b588aa5'][i%4]
    c.lineWidth = rand()*17 + 3
    c.beginPath()
    c.moveTo(0, 0)
    for (let n = 0; n < 10; n++) c.lineTo(rand()*260, rand()*170)
    c.stroke()
    c.restore()
  }
  spray(c, 'SOUL SKATERS', 469, 123, 795, 124, '#d65a3e', '#271e32', rand)
  spray(c, 'NUNYA', 1402, 145, 481, 91, '#2b1930', '#f6a353', rand)
  spray(c, 'SK8', 1860, 117, 288, 140, '#c75b7d', '#18132c', rand)
  spray(c, 'SUDS', 434, 372, 728, 133, '#d3aa85', '#362638', rand)
  spray(c, 'SOUL', 1020, 371, 353, 106, '#182239', '#478386', rand)
  spray(c, 'VENICE', 1587, 367, 467, 105, '#995554', '#331b32', rand)
  for (let i = 0; i < 22; i++) poster(c, rand()*2048, rand()*512, 39, 51, i)

  rect(c, '#958789', 1024, 512, 1024, 512)
  for (let j = 0; j < 7; j++) {
    const y = 512 + j*73
    rect(c, gradient(c, 0, y, 0, 76, ['#533f49', '#ffedc0', '#decbc2', '#a3949d', '#948087']), 1024, y, 1024, 76)
    for (let k = 0; k < 16; k++) {
      const x = 1024 + k*65 + rand()*41
      poly(c, '#4f354679', x, y + 1, x + 54, y + 4, x + 9, y + rand()*15, x + 39, y + rand()*62)
      poly(c, '#ffe5c374', x + 8, y + rand()*68, x + 12, y + 10, x + 51, y + 5, x + 21, y + 34)
    }
  }

  rect(c, gradient(c, 0, 1024, 0, 1024, ['#905852', '#da8662', '#ffbd78', '#e0996c', '#9b5962']), 0, 1024, 2048, 1024)
  for (let i = 0; i < 17000; i++) {
    const x = rand()*2048, y = 1024 + rand()*1024, r = rand()**2
    rect(c, '#80404a79', x, y, 3 + r*15, 1 + r*6)
    rect(c, '#ffda9360', x - 1, y, 3 + r*14, 1 + r*2.3)
  }
  grit(c, rand, .88)
  // Slits, notches and a curved central rib preserve the feathered silhouette.
  c.clearRect(0, 512, 1024, 512)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 55; i++) {
      const t = i/55
      const x = 14 + t*941
      const span = side*(39 + 196*sin(PI*t)**.68)*(.71 + .29*rand())
      const lead = 30 + 86*sin(t*PI)
      const col = ['#fff4da', '#d0c4a2', '#dfd8c7', '#ede9b5', '#c5b998'][i%5]
      poly(c, col, x, 768, x + 22, 768, x + lead*.58 + 26, 768 + span*.7,
        x + lead + 9, 768 + span, x + lead*.74 - 2, 768 + span*.93, x + lead*.4, 768 + span*.6)
      poly(c, '#7764776c', x, 768, x + lead*.7, 768 + span*.92, x + lead, 768 + span)
    }
  }
  poly(c, '#fff0ad', 4, 752, 1023, 769, 4, 781)
}

function palm(m, atlas, x, d, h, rand) {
  const side = Math.sign(x)
  const bend = (rand() - .64)*2.06, drift = (rand() - .5)*2
  const r = .216 + rand()*.089
  const y0 = side === 1 ? 0 : -.27
  const rim = ['#714143', '#ae542f', '#dc7c32', '#ffb24e', '#e7924b',
    side < 0 ? '#b75939' : '#6e4042', '#503039', '#402639', '#36212e', '#492834']
  const point = (j, t) => {
    const a = j*tau/10, radius = r*(1 - .51*t + .44*Math.exp(-t*32))
    return [x + bend*t*t + radius*cos(a), y0 + h*t, d + drift*t + radius*sin(a)]
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 10; j++) {
      const s = i/8, t = (i + 1)/8
      const light = rim[j]
      atlas.mapped(point(j, s), point(j + 1, s), point(j + 1, t), point(j, t),
        [1027 + j*101, 519, 101, 497], light)
    }
    // A narrow rim catches the low sun on the edge of the bark.
    const from = i/8, to = (i + 1)/8
    const a = side < 0 ? 6.39 : 4.74
    m.face(point(a, from), point(a + .085, from), point(a + .085, to), point(a, to), i%2 ? '#f89346' : '#ffb859')
  }
  const cx = x + bend, cy = y0 + h, cd = d + drift
  // Old cut fronds underneath the live crown.
  for (let i = 0; i < 20; i++) {
    const a = i*2.4, b = a + .82, y = cy - i*.055
    m.triangle([cx + .32*cos(a), y, cd + .32*sin(a)],
      [cx + .13*cos(b), y - .37, cd + .13*sin(b)],
      [cx + .37*cos(b), y + .16, cd + .37*sin(b)], cos(a) < -.6 ? '#a55535' : '#391e2a')
  }
  for (let i = 0; i < 20; i++) {
    const a = i*2.399 + rand()*.39, u = cos(a), v = sin(a)
    const rising = i/19
    const reach = (2.45 + rand()*1.18)*(1 - .47*rising**3)
    const lift = 1.1 + rising*1.7 + rand()*.52
    const fall = 2.71 - 1.99*rising + rand()*.57
    const color = (side < 0 ? ['#392338', '#422841', '#463848', '#564040', '#61553c'] :
      ['#30232e', '#373333', '#494133', '#615535', '#81703a'])[Math.floor(i/4)]
    const edge = u < -.67 ? (side < 0 ? '#ce5e23' : '#ffbf40') :
      ['#51363f', '#584339', '#5d592c', '#3e3435'][i%4]
    const blade = (t, s) => {
      const forward = t*reach
      const sideways = s*.67*(1 - .45*t)
      return [cx + u*forward - v*sideways, cy + lift*sin(t*1.91) - fall*t*t + s*.35, cd + v*forward + u*sideways]
    }
    for (let j = 0; j < 5; j++) {
      const a = j/5, b = (j + 1)/5
      atlas.mapped(blade(a, -1), blade(b, -1), blade(b, 1), blade(a, 1),
        [17 + 197*j, 534, 197, 467], color, edge)
    }
  }
}

function store(m, shopsMesh, atlas, d, index, rand) {
  const x = 10.86 + rand()*.61, h = 5.27 + rand()*1.21
  const a = d - 5.99, b = d + 5.99
  const accent = shops[index][3]
  m.box(x + 3.7, h*.5, d, 7.4, h, 12, '#984548', '#60374a', '#eb9161')
  shopsMesh.mapped([x - .04, 0, b], [x - .04, 0, a], [x - .04, h, a], [x - .04, h, b],
    [(index%2)*1024 + 3, Math.floor(index/2)*512 + 3, 1018, 506])
  m.box(x + .11, h + .01, d, .43, .12, 12.05, '#a25c4d', '#83403e', sun)
  m.box(x - .068, h + .097, d, .157, .045, 12, peach, sun, sun)
  m.box(x - .12, .072, d, .45, .14, 9.64, purple, '#793e3c', peach)
  for (let j = 0; j <= 8; j++) {
    if (j === 4 || index === 6) continue
    m.box(x - .103, h*.271, d - 4.76 + j*1.19, .13, h*.448, .055, black, '#613235', peach)
  }
  // Striped fabric canopy above each bank of windows.
  const n = 24, low = h*.484, high = h*.588
  for (let i = 0; i < n; i++) {
    const z = d - 4.96 + i*9.92/n, next = z + 9.92/n, e = x - 1.46
    const face = i%2 ? '#ffd19a' : accent
    m.face([e, low, z], [e, low, next], [x - .04, high, next], [x - .04, high, z], face, '#823e3e')
    m.face([e, low - .22, z], [e, low - .22, next], [e, low, next], [e, low, z], face)
    m.triangle([e, low - .22, z], [e, low - .22, next], [e, low - .29, (z + next)/2], face)
  }
  for (const s of [-1, 1]) {
    m.pole([x - .05, low - .4, d + s*4.71], [x - 1.4, low, d + s*4.71], .032, '#ab6b52', purple)
  }
  const y = h + .4
  m.box(x + 1, y, d, 1.36, .79, 2.35, '#714551', '#ae7163', peach)
  for (let j = 0; j < 3; j++) m.box(x + .26, y - .21 + j*.2, d, .06, .1, 2, purple, '#513744')
  m.pole([x + .93, h, d + 3], [x + .93, h + 1.1, d + 3], .146, peach, '#534150')
  m.box(x + .93, h + 1.09, d + 3, .46, .13, .46, '#82534c', '#bc7761', sun)
  if (index === 2 || index === 5) {
    const ht = 2.2 + rand()*2
    m.box(x + 4, h + ht*.5, d, 5, ht, 10, '#773c44', '#ad6459', peach)
    m.box(x + 1.59, h + ht, d, .31, .15, 10.3, purple, '#fac48b')
    for (let j = 0; j < 5; j++) {
      m.box(x + 1.49, h + 1.3, d - 3.8 + j*1.85, .16, 1.49, 1.14, black, purple)
      m.box(x + 1.36, h + 1.23, d - 3.8 + j*1.85, .16, 1.11, .94, '#7b473a', '#48333e')
    }
  }
  if (index === 7) {
    for (let j = 0; j < 30; j++) {
      const pt = (k, r, o) => [x - .12 - o, h*.68 + r*sin(k*tau/30), d - 4.4 + r*cos(k*tau/30)]
      m.triangle(pt(0, 0, 0), pt(j, .71, 0), pt(j + 1, .71, 0), j%15 < 2 ? purple : black)
      m.triangle(pt(0, 0, .01), pt(j, .18, .01), pt(j + 1, .18, .01), peach)
    }
  }
  if (index === 0) {
    // A curbside rack of longboards catches the last sliver of sunlight.
    for (let i = 0; i < 4; i++) {
      const cx = x - 2.09 + i*.358, cd = d + 1.88 - i*.124
      const edge = t => [cx + .266*cos(t) + .275*sin(t), 1.27 + 1.22*sin(t), cd]
      for (let k = 0; k < 18; k++) {
        const a = k*tau/18, b = (k + 1)*tau/18
        m.triangle([cx, 1.31, cd], edge(a), edge(b), ['#a03e3c', '#b99065', '#834258', '#457173'][i])
      }
      m.pole(edge(-PI/2), edge(PI/2), .016, '#ffe2a0', '#9e614a', .016, 3)
    }
    m.box(x - 1.58, .78, d + 1.4, 1.93, .106, .82, purple, '#9f6748', peach)
    for (const s of [-1, 1]) m.box(x - 1.58 + .81*s, .42, d + 1.4, .105, .84, .45, purple, '#884c43')
  }
  // Stickered sidewall between stores.
  m.box(x - .11, 1.38, d - 5.72, .27, 2.76, .52, purple, '#834c4d')
  atlas.mapped([x - .27, .02, d - 5.44], [x - .27, .02, d - 5.98], [x - .27, 2.7, d - 5.98], [x - .27, 2.7, d - 5.44],
    [1171, 6, 151, 499])
}

function crowd(m, x, d, rand) {
  const side = Math.sign(x)
  const shirt = ['#653245', '#ad7467', '#251c2c', '#ab6745', '#2f2738', '#71505a'][Math.floor(rand()*6)]
  const skin = ['#a95738', '#6e3532', '#9f563e'][Math.floor(rand()*3)]
  const pants = ['#4d3647', '#302331', '#53445b'][Math.floor(rand()*3)]
  const h = .89 + .143*rand()
  const pt = (u, v, w) => [x + u*side, v*h, d + w]
  const torso = pt(-.06, 1.4, 0)
  const relaxed = sin(d*4) > 0
  // Short shadows bring the spectators' feet into contact with the pavement.
  const shadow = (u, w) => pt(side*u, .014, w)
  for (const j of [-1, 1]) {
    const s = j*.145
    m.face(shadow(-.081, s), shadow(.078, s), shadow(1.11, s - 1.21), shadow(.89, s - 1.21), '#4a3344')
  }
  m.face(shadow(.83, -1.16), shadow(1.17, -1.16), shadow(1.78, -2.01), shadow(1.39, -2.07), '#483343', '#644558')
  m.oval(x + 1.63, .016, d - 2.13, .117, .207, '#674755')
  m.oval(x, .017, d, .25, .34, '#392432')
  for (const s of [-1, 1]) {
    const hip = pt(0, .88, s*.096)
    const knee = pt(s*.062, .52, s*.125)
    const foot = pt(s*.107, .11, s*.17)
    m.pole(hip, knee, .115, pants, black, .113, 6)
    m.pole(knee, foot, .114, pants, black, .091, 6)
    m.pole(pt(s*.107 + .068, .084, s*.17), pt(s*.107 - .19, .074, s*.17), .081, '#5b3a3d', black, .053)
    m.box(foot[0] - .077*side, .038, foot[2], .27, .04, .126, '#9c6d63', '#754a42')
    const deltoid = pt(-.048, 1.4, .17*s)
    const elbow = pt(relaxed ? .023 : -.097, 1.13, s*.235)
    m.pole(deltoid, elbow, .088, shirt, purple, .077)
    const reach = rand()*.045
    const hand = relaxed ? pt(-.118, .88 + reach, .153*s) : pt(-.287, 1.21 + reach, -.095*s)
    m.pole(elbow, hand, .057, skin, '#562d33', .033)
    m.pole(hand, [hand[0], hand[1] - .07, hand[2]], .043, skin, purple, .033)
  }
  m.pole(pt(0, .83, 0), torso, .199, shirt, '#412938', .218, 8)
  m.pole(torso, pt(-.045, 1.48, 0), .218, shirt, '#523133', .093, 8)
  m.pole(pt(-.038, 1.445, 0), pt(-.077, 1.566, 0), .065, skin)
  m.pole(pt(-.128, 1.514, 0), pt(-.061, 1.69, 0), .069, skin, '#572c30', .108, 8)
  m.pole(pt(-.065, 1.63, 0), pt(-.058, 1.757, 0), .116, black, '#23182a', .089, 8)
  m.oval(x - .058*side, 1.758*h, d, .09, .09, black)
  m.box(x - .138*side, 1.613*h, d, .07, .039, .183, black, '#1d1a27')
  m.box(x - .077*side, 1.619*h, d, .1, .017, .195, black)
  m.box(x - .178*side, 1.59*h, d, .041, .042, .029, skin)
  if (d%3 < 1) m.box(x - .19*side, 1.194*h, d, .032, .153, .179, '#8e503e', '#d3a178')
  if (rand() < .7) m.oval(x - .159*side, 1.685*h, d, .123, .104, shirt)
}

function lifeguard(m, x, d) {
  const sunlit = '#dd8a5b', dark = '#4a3140', paint = '#815552'
  m.oval(x + .65, -.328, d - 2, 3.2, 2.1, '#9a655b')
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      m.pole([x + 1.52*s, -.5, d + 1.32*j], [x + 1.27*s, 1.18, d + 1.18*j], .083, paint, dark)
      m.pole([x + 1.52*s, -.5, d + 1.32*j], [x - 1.27*s, 1.18, d + 1.18*j], .062, paint, dark)
    }
    m.box(x, 1.76, d + 1.67*s, 3.84, .066, .066, paint, dark, sunlit)
    for (let j = -2; j <= 2; j++) m.box(x + j*.91, 1.37, d + 1.67*s, .069, .86, .06, dark, paint, sunlit)
    m.box(x - .53, 2.59, d + 1.23*s, .084, 1.19, .078, sunlit, paint)
  }
  m.box(x, 1.02, d, 3.94, .18, 3.49, paint, dark, sunlit)
  m.box(x + .4, 1.65, d + .22, 2.17, 1.12, 2.48, '#8a6261', '#c18366')
  m.box(x + .4, 2.44, d + .22, 2.18, .68, 2.49, '#392c40', '#634554')
  for (let j = -1; j <= 1; j++) m.box(x + .42 + j*1.01, 2.52, d - 1.073, .08, .89, .09, paint, sunlit)
  m.box(x + .4, 2.86, d + .17, 2.96, .16, 3.08, dark, paint, sunlit)
  m.box(x + .4, 2.94, d + .17, 3.03, .055, 3.14, paint, sunlit, sunlit)
  for (let j = 0; j < 7; j++) {
    const y = .99 - .204*j, u = x - 1.96 - j*.39
    m.box(u, y, d - .22, .42, .09, 1.33, paint, dark, sunlit)
    m.box(u, y + .4, d - .89, .049, .83, .058, paint, dark)
  }
  for (const s of [-.89, .45]) {
    m.pole([x - 1.95, 1.86, d + s], [x - 4.66, .37, d + s], .045, sunlit, dark)
    m.pole([x - 1.95, .98, d + s], [x - 4.66, -.51, d + s], .074, paint, dark)
  }
  for (let i = 0; i < 5; i++) m.box(x + .4, 1.22 + .19*i, d - 1.04, 2.15, .015, .019, paint)
  m.box(x + .02, 1.81, d - 1.07, .34, .31, .02, '#be9e82')
  m.box(x + .02, 1.81, d - 1.09, .18, .047, .012, '#a6362a')
  m.box(x + .02, 1.81, d - 1.09, .052, .17, .01, '#a6362a')
}

function beachBlock(start, base, shopMat, coastMat) {
  const m = new Block(), art = new Block(), atlas = new Block()
  const rand = seed(9981 + start)
  const n = start/tile
  const end = start + tile
  atlas.mapped([-17, -.61, start], [-17, -.61, end], [-7.21, -.23, end], [-7.21, -.23, start],
    [0, 1027, 2048, 1021])
  m.box(-7.11, -.145, start + 24, .21, .29, 48, purple, '#8a534f', peach)
  for (let i = 0; i < 4; i++) {
    const d = start + 12*i
    store(m, art, atlas, d + 13.6, (i + n*4 + 16)%8, rand)
  }
  for (const offset of leftPalms) {
    const d = start + offset
    palm(m, atlas, -7.52, d, 8.7 + rand()*4.16, rand)
    if (offset === 9.5 || offset === 29.5) continue
    const a = d + .4, b = d + (offset === 41 ? 9.5 : 5.8)
    m.box(-7.12, .262, (a + b)*.5, .36, .522, b - a, '#5e393e', purple, '#e88b5b')
    m.box(-7.11, .54, (a + b)*.5, .38, .053, b - a, '#b2654d', '#995249', '#ffbc7f')
    const area = rand() > .5 || offset === 3.55 ? 0 : 256
    atlas.mapped([-6.93, .004, a], [-6.93, .004, b], [-6.93, .511, b], [-6.93, .511, a],
      [3, area + 4, offset === 3.55 ? 1144 : 1861, 241], '#c3aad1')
  }
  for (const offset of rightPalms) {
    const d = start + offset
    m.oval(7.5, .01, d, .65, .68, '#3a2432')
    palm(m, atlas, 7.5, d, 8.3 + rand()*3.16, rand)
  }
  if (n%3 === 0) lifeguard(m, -12.55, start + 27)
  const side = n%2 ? -1 : 1
  for (let i = 0; i < 3; i++) crowd(m, 8.45 + rand()*.73, start + 10.1 + i*.86, rand)
  for (let i = 0; i < 2; i++) crowd(m, side < 0 ? -6.73 : 8.42, start + 35 + i*1.04, rand)
  if (n%3 === 0) {
    crowd(m, -6.62, start + 6.91, rand)
    crowd(m, -6.63, start + 8.08, rand)
  }
  if (n%2 === 0) {
    const x = -22 - rand()*18, d = start + 35
    m.pole([x, -.38, d], [x, 4.32, d], .043, peach, purple)
    m.triangle([x, 4.21, d], [x, .12, d], [x - 1.76, .14, d + .34], '#ec9363', '#8c5350')
    m.triangle([x, 3.71, d], [x, .29, d], [x + 1.26, .16, d], sun, '#905e5c')
    m.box(x, -.27, d, 3.8, .37, .97, purple, '#873d43', sun)
  }
  const group = new THREE.Group()
  group.add(m.build(base), art.build(shopMat), atlas.build(coastMat))
  return { start, group }
}

// Low-angle sunlight breaks up on moving bands of water. Calculate it in
// world space so the reflection slides with the camera along the shoreline.
function ocean(length) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader:`
      varying vec3 wp;
      void main() {
        wp = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp,1.);
      }
    `,
    fragmentShader:`
      varying vec3 wp;
      uniform float seconds;
      float rnd(vec2 p) {
        vec3 a = fract(vec3(p.xyx)*.1031);
        a += dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 a=floor(p), t=smoothstep(0.,1.,fract(p));
        return mix(mix(rnd(a),rnd(a+vec2(1.,0.)),t.x),
          mix(rnd(a+vec2(0.,1.)),rnd(a+1.),t.x),t.y);
      }
      void main() {
        vec2 v=wp.xz-cameraPosition.xz;
        float d=length(v);
        float h=seconds;
        vec2 p = vec2(wp.x-.67*wp.z, wp.z+.67*wp.x);
        float n=noise(p*vec2(.52,.83)+vec2(.18*h,.58*h))*.63+
                noise(p*vec2(1.43,1.75)+vec2(-.15*h,1.1*h))*.37;
        float line=abs(dot(normalize(vec2(v.x,-abs(v.y))),vec2(.832,-.555)));
        float glow=exp(-line*17.);
        float foam=smoothstep(.28,.48,sin(wp.x*3.8-h*2.2+noise(wp.xz*.46)*4.)*.22+n*.57);
        float shore=smoothstep(-20.,-15.,wp.x);
        vec3 color=mix(vec3(.061,.047,.108),vec3(.302,.105,.183),n*.86);
        color+=glow*vec3(.61,.113,.031);
        color+=smoothstep(.57,.65,n)*vec3(1.,.54,.27)*(.063+glow*2.43);
        color+=smoothstep(.48,.68,n)*vec3(.71,.214,.056)*glow*1.3;
        color+=foam*shore*vec3(.8,.34,.26);
        float alpha=1.-smoothstep(72.,155.,d);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }
    `
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(165, length + 305), mat)
  mesh.rotation.x = -PI/2
  mesh.position.set(-96.45, -.584, -length*.5)
  return mesh
}

function pier(base) {
  const m = new Block(), wheel = new Block()
  const x = -72.4, y = 8.7
  const timber = '#522d3b', warm = '#aa553c'
  m.box(-57, .91, 0, 81, .389, 3.4, timber, '#7e453e', peach)
  for (let j = 0; j <= 42; j++) {
    const u = -17.1 - j*1.92
    m.box(u, .08, -1.47, .34, 1.8, .33, timber, black, peach)
    m.box(u, 1.47, -1.54, .052, .83, .061, timber)
    if (j%4 === 1) m.pole([u, -.43, -1.44], [u + 1.88, .8, -1.44], .075, timber, black)
  }
  m.box(-57, 1.88, -1.55, 81, .079, .08, timber)
  m.box(x + 9, 2.85, .33, 5.36, 3.39, 3.59, timber, '#733331', peach)
  m.box(x + 9, 4.54, .33, 6.14, .29, 4.12, timber, warm, sun)
  m.triangle([x + 6, 4.61, -1.72], [x + 12, 4.61, -1.72], [x + 9, 5.46, -1.72], timber)
  for (let j = -2; j <= 2; j++) m.box(x + 9 + j*.9, 3.44, -1.49, .54, .77, .06, j%2 ? warm : peach)
  for (const j of [-1, 1]) {
    m.pole([x + j*3.38, 1.16, -.52], [x, y, 0], .21, timber, black)
    m.pole([x + j*2.39, 1.16, -.52], [x, y, 0], .132, warm, timber)
  }
  const pt = (i, r, z = 0) => [r*cos(i*tau/48), r*sin(i*tau/48), z]
  for (let i = 0; i < 48; i++) {
    for (const r of [5.6, 6.17]) wheel.pole(pt(i, r), pt(i + 1, r), .083, timber, black, .083, 3)
    wheel.pole(pt(i, i%2 ? 5.6 : 6.17), pt(i + 1, i%2 ? 6.17 : 5.6), .039, warm, timber, .039, 3)
    if (!(i%2)) {
      wheel.pole(pt(i, 0), pt(i, 5.6), .041, timber, warm, .041, 3)
      const [u, v] = pt(i, 6.28)
      wheel.box(u, v, -.03, .59, .39, .39, timber, black, peach)
      wheel.box(u, v, -.25, .27, .16, .041, warm)
    }
  }
  wheel.box(0, 0, -.21, .88, .88, .55, warm, timber, sun)
  const mesh = wheel.build(base)
  mesh.position.set(x, y, 0)
  const group = new THREE.Group()
  group.add(m.build(base), mesh)
  return { group, mesh }
}

export function buildBoardwalk(scene, length) {
  const mat = { vertexColors: true, side: THREE.DoubleSide }
  const base = new THREE.MeshBasicMaterial(mat)
  const shopMat = new THREE.MeshBasicMaterial({ ...mat, map: paint(2048, 2048, shopAtlas) })
  const coastMat = new THREE.MeshBasicMaterial({ ...mat, map: paint(2048, 2048, coastAtlas), alphaTest: .32 })
  scene.background = new THREE.Color('#f4a27e')
  scene.fog = new THREE.FogExp2('#dfa286', .0081)
  const road = paint(1024, 2048, pavement)
  const depth = Math.ceil((length + 480)/tile)*tile
  road.wrapT = THREE.RepeatWrapping
  road.repeat.y = -depth/tile
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(22, depth),
    new THREE.MeshBasicMaterial({ map: road })
  )
  ground.rotation.x = -PI/2
  ground.position.set(3, 0, 240 - depth*.5)
  const blocks = []
  for (let d = -tile*4; d < length + 191; d += tile) {
    const block = beachBlock(d, base, shopMat, coastMat)
    scene.add(block.group)
    blocks.push(block)
  }
  const water = ocean(length)
  const fair = pier(base)
  scene.add(ground, water, fair.group)
  function update(time, distance, direction = 0) {
    const near = distance - (direction > 0 ? 13 : 183)
    const far = distance + (direction < 0 ? 13 : 183)
    for (const { start, group } of blocks) group.visible = start < far && start + tile > near
    water.material.uniforms.seconds.value = time
    const pierDistance = distance < 288 ? 87 : 489
    fair.group.position.z = -pierDistance
    fair.group.visible = pierDistance < far && pierDistance > near
    fair.mesh.rotation.z = time*.12
  }
  update(0, 0, 1)
  return update
}

// Shared materials and silhouettes for the adjacent skate park.
export { Block, seed, paint, palm, crowd, store, pier, ocean, coastAtlas, shopAtlas }
