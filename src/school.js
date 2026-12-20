import * as THREE from 'three'
import { weather } from './props.js'

const navy = '#25263e', blue = '#48556c', gold = '#e29a3a', cream = '#ffe2ab'
const wings = [
  { start: -32, name: 'PACIFIC HIGH', color: '#678c8c' },
  { start: 80, court: true },
  { start: 128, name: 'WEST WING', color: '#ad5f4d' },
  { start: 208, court: true },
  { start: 272, name: 'MEDIA CENTER', color: '#616c97' },
  { start: 352, court: true },
  { start: 416, name: 'ARTS WING', color: '#678c8c' },
  { start: 496, court: true },
]
const bay = 16
const size = 2048

// The sun and shadows stay put on the terrazzo. Baking both into the
// repeating floor keeps the cost of rendering a busy hallway low.
function terrazzo(c, court) {
  const n = 1016
  let seed = 1337
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  c.fillStyle = '#55475b'
  c.fillRect(0, 0, n, n)
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 18; j++) {
      const x = i*n/16, y = j*n/18
      const w = n/16, h = n/18
      c.fillStyle = ['#9f8180', '#a38b83', '#96838a', '#a09293'][Math.floor(rand() * 4)]
      if (i === 0 || i === 15) c.fillStyle = j % 2 ? blue : navy
      c.fillRect(x + 0.7,y + 0.6,w-1.2,h-1.1)
      c.fillStyle = '#fff0d249'
      c.fillRect(x + 1, y + 1, w-2, 0.9)
      c.fillRect(x + 1, y + 1, 0.8, h-2)
      // Sporadic cracks emanating from the tile corners.
      if (rand() < .085) {
        c.beginPath()
        c.moveTo(x,y)
        for (let j=1; j<8; j++) c.lineTo(x+5*j+rand()*8,y+5*j+rand()*7)
        c.lineWidth = rand()+.65
        c.strokeStyle = '#26162485'
        c.stroke()
      }
    }
  }
  for (let i = 0; i < 12500; i++) {
    c.fillStyle = i % 2 ? '#42233c4b' : '#ffc97753'
    c.fillRect(rand()*n,rand()*n,rand()*2+1,rand()*2+1)
  }
  for (let j=0; j<235; j++) {
    c.save()
    c.translate(rand()*n,rand()*n)
    c.rotate(rand()*1.25-.625)
    c.fillStyle = '#45203038'
    c.fillRect(0,0,rand()*2.5+.4,rand()*rand()*85)
    c.restore()
  }

  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(n, 0)
      c.scale(-1, 1)
    }
    c.fillStyle = navy
    c.fillRect(64, 0, 9, n)
    c.fillStyle = '#d28734'
    c.fillRect(73, 0, 5, n)
    c.fillStyle = '#e9c8ac'
    c.fillRect(79, 0, 2, n)
    const shade = c.createLinearGradient(0, 0, 256, 0)
    shade.addColorStop(0, '#170f27ff')
    shade.addColorStop(.24, '#251c476b')
    shade.addColorStop(1, '#28165100')
    c.fillStyle = shade
    c.fillRect(0, 0, 256, n)
    for (let j = 0; j < 2; j++) {
      const y = j * n / 2 + 78
      c.fillStyle = '#ffebba2a'
      c.fillRect(281, y, 12, 334)
      c.fillRect(299, y, 5, 334)
    }
    c.restore()
  }

  // Long pools of light through the transom windows and their mullions.
  c.save()
  c.transform(1, .47, 0, 1, 0, -256)
  const glow = c.createLinearGradient(0,0,n,0)
  glow.addColorStop(0,'#ffa06500')
  glow.addColorStop(.12,'#ffaf736e')
  glow.addColorStop(.23,'#ffd996c4')
  glow.addColorStop(.48,'#ffb97291')
  glow.addColorStop(.8,'#ffad717b')
  glow.addColorStop(1,'#f2805955')
  const period = court ? n/4 : n/2
  for (let y=-period; y<n+period; y+=period) {
    if (!court) {
      const bleed = c.createLinearGradient(0,y,0,y+period)
      bleed.addColorStop(0,'#65244200')
      bleed.addColorStop(.5,'#ff771e69')
      bleed.addColorStop(1,'#632c3700')
      c.fillStyle = bleed
      c.fillRect(0,y,n,period)
    }
    for (let j=0;j<(court ? 2 : 4);j++) {
      c.fillStyle = glow
      const z = y+(court ? 23 : 49)+j*(court ? 116 : 105)
      const h = court ? 107 : 97
      c.fillRect(51,z,498,h)
      c.fillRect(563,z,406,h)
      c.fillStyle = '#ff9b423a'
      c.fillRect(44,z-3,939,h+6)
      if (!court) c.fillRect(224,z,13,h)
      for(let i=0; i<320; i++) {
        // Glints in the polished and scuffed vinyl.
        c.fillStyle=rand()<.5?'#ffeca451':'#8b3f391e'
        c.fillRect(214+rand()*rand()*560,z+rand()*h,rand()*5,rand()*2+0.7)
      }
    }
  }
  c.restore()
}

function schoolAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  const uv = {}
  function patch(id, x, y, w, h, paint) {
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    paint(w, h)
    c.restore()
    uv[id] = [(x + 1) / size, 1 - (y + 1) / size, (x + w - 1) / size, 1 - (y + h - 1) / size]
  }
  const rect = (color, ...dims) => {
    c.fillStyle = color
    c.fillRect(...dims)
  }
  function title(str, x, y, fontSize, width, color) {
    c.fillStyle = color
    c.font = 'italic 900 ' + fontSize + 'px "Barlow Condensed", "Arial Black", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(str, x, y, width)
  }
  function crest(x, y, scale) {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    for (let i = -1; i < 2; i++) rect(i ? cream : gold, -71 + 12 * i, 17 * i - 6, 84, 11)
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 5 * i - 1.35
      const r = i % 2 ? 27 : 58
      c.lineTo(29 + Math.cos(a) * r, Math.sin(a) * r)
    }
    c.closePath()
    c.lineWidth = 10
    c.strokeStyle = navy
    c.stroke()
    c.fillStyle = gold
    c.fill()
    c.restore()
  }

  patch('floor', 4, 4, 1016, 1016, () => terrazzo(c, false))
  patch('court', 1028, 4, 1016, 1016, () => terrazzo(c, true))
  patch('locker', 0, 1024, 128, 512, () => {
    rect('#353541', 0, 0, 128, 512)
    const sheen = c.createLinearGradient(0, 0, 108, 452)
    sheen.addColorStop(0,'#fffed8')
    sheen.addColorStop(.27,'#e5c4bc')
    sheen.addColorStop(.42,'#ffe09f')
    sheen.addColorStop(.54,'#e5baa9')
    sheen.addColorStop(1,'#957990')
    rect(sheen, 3, 2, 122, 505)
    for (let i=0;i<390;++i) {
      const x = (i*11.72)%123, y=(i*i*33.37)%499
      rect(i%2 ? '#2e162752' : '#ffecc86a',x,y,1+i%2,1+i%5)
    }
    rect('#3d283885',0,472,128,38)
    for (const y of [73,215,432]) {
      rect('#463740',120,y,7,25)
      rect('#bfb2b3',122,y,3,25)
    }
    rect('#fffbfa', 4, 5, 120, 6)
    rect('#748397', 3, 12, 5, 488)
    rect('#b3bfc8', 119, 12, 4, 488)
    for (const dy of [45, 395]) {
      for (let i = 0; i < 5; i++) {
        rect('#f8feff', 29, dy + 5 + i * 12, 67, 5)
        rect('#2b303d', 29, dy + i * 12, 67, 6)
      }
    }
    rect('#3a4259', 15, 212, 31, 59)
    rect('#faf9e9', 18, 216, 25, 9)
    rect('#97b2c9', 20, 229, 22, 35)
    rect('#37374a', 24, 236, 14, 16)
    rect('#e8ebee', 39, 17, 47, 16)
  })
  // Locker number plaques use the narrow gap beneath the clock on the atlas.
  for (let i=0;i<20;i++) {
    patch('number'+i,1866 + i%4*45,1399+Math.floor(i/4)*27,45,26,()=>{
      rect('#e4d3ae',0,0,45,26)
      title(String(98+i),22,14,21,38,navy)
    })
  }
  patch('door', 128, 1024, 296, 512, () => {
    rect('#683822', 0, 0, 296, 512)
    for (let i = 5; i < 292; i += 22) rect(i % 4 === 1 ? '#995444' : '#ab6b48', i, 4, 22, 506)
    for (let i=0;i<700;i++) rect(i%2?'#f2b5485e':'#6325337a', (i*11.82)%293, (i*428.8)%512,1,(i*29.2)%185)
    rect('#ac623a', 0, 4, 296, 19)
    rect('#653e2d', 34, 63, 229, 163)
    rect('#27415c', 42, 70, 213, 149)
    rect('#665264', 54, 84, 201, 135)
    rect('#ffc991', 54, 84, 201, 17)
    rect('#d17e58', 54, 101, 201, 10)
    rect('#ffdea867', 91, 84, 32, 135)
    rect('#bb8b7d',130,84,8,135)
    rect('#f2c668', 107, 245, 81, 40)
    title('PHS', 148, 267, 29, 65, navy)
    rect('#adb6bd', 213, 282, 41, 73)
    rect('#35394d', 182, 310, 61, 11)
    rect('#f4eded', 182, 304, 61, 7)
    rect('#a8a7a4', 3, 465, 290, 40)
  })
  patch('glass', 424, 1024, 472, 512, () => {
    const sky = c.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, '#9782aa')
    sky.addColorStop(.35, '#f99063')
    sky.addColorStop(.71, '#ffca71')
    sky.addColorStop(1, '#fff6c1')
    rect(sky, 0, 0, 472, 512)
    // A hazy silhouette of neighboring buildings beyond the courtyard.
    rect('#94485865',0,451,472,63)
    for (let i=0; i<19; i++) rect('#69364976', i*27,374+(i*i*129.36)%82,35,156)
    c.transform(1, 0, -0.4, 1, 0, 0)
    rect('#ffefce37', 295, 0, 86, 512)
    rect('#ffefce37', 393, 0, 18, 512)
  })
  patch('trophies', 896, 1024, 640, 512, () => {
    rect(navy, 0, 0, 640, 512)
    for (let i = 1; i < 3; i++) {
      const base = i * 241
      rect('#b47946', 0, base, 640, 24)
      rect('#eab16b', 0, base, 640, 6)
      for (let j = 0; j < 5; j++) {
        const x = 67 + j * 127
        const y = base - 122 - ((j + i) % 3) * 34
        rect('#edd062', x - 8, y + 49, 16, base - y - 62)
        rect('#ffe37a', x - 20, base - 35, 40, 12)
        rect('#ac6837', x - 38, base - 24, 76, 24)
        rect('#f6d579', x - 21, base - 18, 42, 10)
        c.beginPath()
        c.roundRect(x - 52, y + 9, 104, 50, 23)
        c.lineWidth = 8
        c.strokeStyle = gold
        c.stroke()
        c.beginPath()
        c.roundRect(x - 37, y, 74, 81, [3, 3, 43, 43])
        c.fillStyle = gold
        c.fill()
        rect('#fff7ab', x - 21, y + 4, 12, 57)
        rect('#fffbaa', x - 41, y, 82, 10)
      }
    }
    c.transform(1, 0, -0.47, 1, 0, 0)
    for (let j = 0; j < 2; j++) {
      rect('#ffffff42', 253 + j * 334, 0, 99, 512)
      rect('#ffffff42', 369 + j * 334, 0, 19, 512)
    }
  })

  patch('flag', 1536, 1024, 328, 512, () => {
    rect(navy, 0, 0, 328, 512)
    rect(gold, 0, 27, 328, 15)
    rect(gold, 0, 472, 328, 15)
    title('PACIFIC', 163, 116, 78, 278, cream)
    crest(150, 253, 1.57)
    title('COMETS', 163, 399, 82, 278, gold)
  })
  patch('white', 1872, 1024, 160, 160, () => {
    rect('#e9dfde',0,0,160,160)
    for (let i=0;i<500;i++) rect('#5c3d5735',(i*i*7.23)%158,(i*4.57)%158,1.3,1.4)
  })
  patch('clock', 1866, 1216, 180, 180, () => {
    rect(navy, 0, 0, 180, 180)
    c.fillStyle = cream
    c.beginPath()
    c.arc(90, 90, 80, 0, Math.PI * 2)
    c.fill()
    c.translate(90, 90)
    for (let i = 0; i < 12; ++i) {
      c.rotate(Math.PI / 6)
      rect(navy, -3, -74, 6, 14)
    }
    rect(navy, -5, -53, 10, 58)
    rect(navy, -5, -5, 48, 11)
  })
  const signs = ['PACIFIC HIGH', 'GO COMETS!', 'GYMNASIUM', 'MEDIA CENTER', 'ARTS WING', 'WEST WING']
  signs.forEach((text, i) => {
    patch(text, (i % 3) * 680, 1536 + Math.floor(i / 3) * 160, 680, 160, (w, h) => {
      rect(navy, 0, 0, w, h)
      rect(gold, 8, 8, w - 16, h - 16)
      rect(navy, 13, 13, w - 26, h - 26)
      crest(91, 81, 0.85)
      title(text, 411, 82, 110, 487, cream)
    })
  })
  const posters = ['SKATE CLUB', 'SOUL SKATERS', 'NO SKATING', 'X-BLADZ', 'PUP N SUDS', 'NUNYA']
  posters.forEach((text,i) => {
    patch(text, i*336, 1856, 336, 192, (w,h)=>{
      const color = ['#f8b749', '#29213f', '#bb2420', '#1d1821', '#fb9774', '#f8da50'][i]
      const front = ['#462339', '#ffce50', '#fdf2d8', '#ff4422', '#412535', navy][i]
      rect('#e3ccad',0,0,w,h)
      rect(color,6,6,w-12,h-12)
      c.save()
      c.translate(w/2, h/2)
      c.rotate(i===5 ? -.095 : -.04)
      title(text, 0, i===5 ? 0 : -22, i===5 ? 100 : 77, w*.91,front)
      if (i!==5) {
        rect(front,-139,19,278,50)
        title(['AFTER SCHOOL', 'EST. 1998', 'ON CAMPUS', 'TEAM TRYOUTS', 'FUNDRAISER'][i], 0,45,41,250,color)
      }
      c.restore()
      for(let j=0;j<160;j++) rect('#44273955',(j*11.5)%332,(j*j*7.18)%190,4,1)
    })
  })
  weather(canvas, .85)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return { map, uv, posters }
}

// One static draw call per 16 m bay. Points are expressed as [x,y,distance]
// in course coordinates, then converted to world Z when writing the buffer.
class Bay {
  positions = []
  colors = []
  coords = []
  indices = []
  palette = new Map()

  constructor(atlas) {
    this.atlas = atlas
  }

  quad(a, b, c, d, color, id = 'white', light = 1, bottom = light) {
    const index = this.positions.length / 3
    if (!this.palette.has(color)) this.palette.set(color, new THREE.Color(color))
    const { r, g, b: blue } = this.palette.get(color)
    for (const [x, y, distance] of [a, b, c, d]) {
      const value = this.positions.length / 3 - index < 2 ? light : bottom
      this.positions.push(x, y, -distance)
      this.colors.push(r * value, g * value, blue * value)
    }
    const [u, v, w, h] = this.atlas.uv[id]
    this.coords.push(u, v, w, v, w, h, u, h)
    this.indices.push(index, index + 3, index + 1, index + 3, index + 2, index + 1)
  }

  box(x, y, d, w, h, l, color) {
    const a = x - w / 2, b = x + w / 2, f = d - l / 2, k = d + l / 2
    const u = y + h / 2, v = y - h / 2
    const shade = h > 1.8 ? 0.62 : 1
    // The school camera always looks down the hall from within the lanes.
    // Omit the far cap and faces pointing out of its entire reachable volume.
    this.quad([a,u,f], [b,u,f], [b,v,f], [a,v,f], color, 'white', 1, shade)
    if (u < 6.5) this.quad([a,u,k], [b,u,k], [b,u,f], [a,u,f], color, 'white', 1.15)
    if (v > 2) this.quad([a,v,f], [b,v,f], [b,v,k], [a,v,k], color, 'white', 0.55)
    if (a > -6) this.quad([a,u,k], [a,u,f], [a,v,f], [a,v,k], color, 'white', 0.95, 0.95 * shade)
    if (b < 6) this.quad([b,u,f], [b,u,k], [b,v,k], [b,v,f], color, 'white', 0.72, 0.72 * shade)
  }

  side(x, y, d, w, h, color, id, shade = 1) {
    const l = d + Math.sign(x) * w / 2, r = 2 * d - l
    const u = y + h / 2, v = y - h / 2
    this.quad([x,u,l], [x,u,r], [x,v,r], [x,v,l], color, id, 1, shade)
  }

  front(x, y, d, w, h, color, id) {
    const l = x - w / 2, r = x + w / 2, u = y + h / 2, v = y - h / 2
    this.quad([l,u,d], [r,u,d], [r,v,d], [l,v,d], color, id)
  }

  mesh(material) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.coords, 2))
    geo.setIndex(this.indices)
    return new THREE.Mesh(geo, material)
  }
}

function wall(b, side, d, wing) {
  const x = side * 6.9
  const section = Math.floor(d / 8)
  const p = side > 0 ? '#ffd899' : '#b99589'
  b.side(x, 4.36, d, 8, 8.74, p, 'white', 0.62)
  b.box(side * 6.82, 0.13, d, 0.33, 0.26, 7.99, navy)
  b.box(side * 6.81, 3.42, d, 0.24, 0.32, 8, navy)
  b.side(side * 6.89, 3.72, d, 8, 0.14, gold)

  // Glazing and crossbars above the lockers.
  b.side(side * 6.87, 5.7, d, 7.45, 2.62, navy)
  for (let i = 0; i < 4; i++) {
    b.side(side * 6.85, 5.7, d - 2.76 + 1.84 * i, 1.75, 2.44, side < 0 ? 'white' : '#99a5cb', 'glass')
  }
  b.box(side * 6.78, 6.36, d, 0.16, 0.1, 7.38, cream)
  b.box(side * 6.72, 4.32, d, 0.41, 0.16, 7.48, '#ffd18a')
  b.side(side * 6.88, 4.13, d, 7.32, 0.25, '#755769')

  // A new bank of lockers, doorway or sports display every eight metres.
  const isDoor = Math.abs(section + side) % 3 === 0
  const trophies = (section + (side > 0 ? 2 : 0)) % 5 === 0 && !isDoor
  const n = trophies ? 6 : isDoor ? 9 : 13
  const offset = (13 - n) * 0.28
  const displaySide = trophies && section === 0 ? -side : side
  const center = d - displaySide * offset
  b.box(side * 6.68, 1.44, center, 0.47, 2.52, n * 0.56 + 0.04, navy)
  for (let i = 0; i < n; i++) {
    const z = center + (i - (n - 1) / 2) * 0.56
    const tint = new THREE.Color(wing.color).multiplyScalar((i+section)%5===0 ? 1.32 : 1)
    if (side>0) tint.lerp(new THREE.Color('#ff914e'), 0.135 + 0.12 * Math.sin(i*1.42))
    else tint.lerp(new THREE.Color('#314367'),0.22)
    b.side(side * 6.433, 1.44, z, 0.56, 2.46, tint.getHex(), 'locker', 0.58)
    // The hidden VHS at 178 m comes from the marked locker on the left.
    const marked = side < 0 && Math.abs(z-178.88) < 0.15
    const number = marked ? 0 : 1 + (i+19+section*3)%19
    b.side(side*6.423,2.55,z,marked ? .34 : .197,marked ? .18 : .096,cream,'number'+number)
    if (marked) b.side(side*6.412,1.86,z,.51,.27,'white','NUNYA')
    b.box(side * 6.398, 1.5, z + 0.14 * side, 0.058, 0.17, 0.09, '#d3ae94')
    if ((section+i)%4===0) {
      const sticker = b.atlas.posters[Math.abs(section*3+i+side*3)%5]
      b.side(side*6.421,1.06,z,.38,.19,'white',sticker)
    }
  }
  b.box(side * 6.63, 2.72, center, 0.54, 0.09, n * 0.56 + 0.06, wing.color)
  if (isDoor) {
    const z = d + side * 2.52
    b.box(side * 6.74, 1.46, z, 0.44, 2.92, 1.94, navy)
    b.side(side * 6.51, 1.38, z, 1.62, 2.76, 'white', 'door')
    b.box(side * 6.55, 3.01, z, 0.5, 0.25, 1.06, navy)
    b.side(side * 6.28, 3.01, z, 0.96, 0.24, 'white', wing.name)
  } else if (trophies) {
    const z = d + displaySide * 1.68
    b.box(side * 6.65, 1.52, z, 0.65, 2.56, 3.62, '#7e422f')
    b.side(side * 6.31, 1.62, z, 3.46, 2.16, 'white', 'trophies')
    b.box(side * 6.3, 1.62, z, 0.05, 2.16, 0.07, '#b27348')
    b.side(side*6.30,3.22,z,2.17,.94,cream,'NO SKATING')
    b.side(side*6.28,2.84,z-side*.78,1.26,.71,'white','X-BLADZ')
  }
  const poster = b.atlas.posters[(section + 10 + side) % 5]
  const tilt = Math.sin(section * 1.35 + side) * 0.062
  const left = center + 0.64*side, right = center - 0.64*side, a = side*6.405
  b.quad([a,2.31-tilt,left],[a,2.31+tilt,right],[a,1.56+tilt,right],[a,1.56-tilt,left],cream,poster)
  if (section%4===0 && side<0) b.side(side*6.41,1.2,center-.87,.61,.29,'white','NUNYA')
  if (section%4===1) b.side(side*6.412,1.98,center+side*.96,.48,.29,'white','SKATE CLUB')
}

function palm(b, x, d, height) {
  b.box(x, height / 2, d, 0.32, height, 0.34, '#6a3742')
  for (let y = 1; y < height; y += 0.64) b.box(x, y, d, 0.33, 0.08, 0.35, '#473043')
  for (let j = 0; j < 11; j++) {
    const theta = 2.4 * j
    const sin = Math.sin(theta), cos = Math.cos(theta)
    const length = 2.5 + 0.4 * (j % 3)
    const lift = 1.7 * j / 11
    const point = (t, y, offset) => [
      x + cos * t * length - sin * offset, height + y, d + sin * t * length + cos * offset,
    ]
    const stem = t => Math.sin(t*2.85)*(1.5+lift*.6) + (lift-1.84)*t
    for (const [side, shade] of [[1,'#39253a'], [-1,'#715942']]) {
      for (let i=0;i<7;i++) {
        const t = i/7, next = (i+1)/7
        const a = point(t,stem(t),0), end = point(next,stem(next),0)
        const edge = point(t+.08,stem(t)-.24,(.17 + Math.sin(t*Math.PI)*.19)*side)
        const tip = point(next+.07,stem(next)-.34,(.1 + Math.sin(next*Math.PI)*.14)*side)
        const k = b.positions.length/3
        b.quad(a,edge,tip,end,shade)
        // Reuse the same vertices for the underside of the frond.
        b.indices.push(k,k+1,k+3,k+1,k+2,k+3)
      }
    }
  }
}

// A glass-roofed outdoor breezeway separates each wing.
function courtyard(b, side, d) {
  const x = side * 6.94
  b.box(x, 0.38, d, 0.54, 0.76, 8, '#f2b46e')
  b.box(x, 0.78, d, 0.64, 0.14, 8, blue)
  b.box(x, 1.22, d, 0.16, 0.12, 8, navy)
  b.side(6.66*side,.36,d,8,.7,'#be8762','white',.35)
  b.side(6.61*side,.76,d,8,.035,'#ffcc82')
  b.side(6.85*side,1.25,d,8,.028,'#ffe8a8')
  for (let i = 1; i < 8; i++) {
    b.box(x, 1, d - 4 + i, 0.08, 0.44, 0.08, blue)
    b.side(6.65*side,.39,d-4+i,.021,.65,'#633941')
  }
  b.box(15 * side, -0.25, d, 17, 0.42, 8, '#9d7055')
  b.box(8 * side, 0.56, d, 1.4, 1.08, 7.99, '#704c58')
  // Sunlit leaves along the planters. Each blade tapers into shadow.
  for (let i=0;i<26;i++) {
    const z = d-3.8+i*.30
    const high = Math.sin(13.4*i+d)*.18 + Math.cos(z*2)*.14
    const x = side*(7.68+Math.sin(i*15.6)*.25)
    for (let j=-1;j<2;j++) {
      const top = 1.88+high-.24*Math.abs(j)
      const mid = 1.04+(top-1.04)*.6
      const u = side*j*.22, v = x-side*.19
      b.quad([v,top,z+2*u],[v,mid,z+u-side*.17],[x,1,z],[v,mid,z+u+side*.17],
        ['#57734b','#80813d','#64773d'][(i+j+1)%3],'white',1.55,.22)
    }
    if (i%3===0) b.front(x-side*.26,1.58+high,z-.14,.058,.061,'#fff6b8')
  }
  b.box(16 * side, -0.02, d, 4.3, 0.02, 8, cream)
  palm(b, (side > 0 ? 11 : 12) * side, d + side * 1.45, 4.8 + Math.abs(d % 3))
  // Close off the far end of the yard before the next set of lockers.
  if (wings.some(wing => wing.start === d + 4)) {
    b.box(side * 15, 4.35, d + 4.6, 16.2, 8.7, 1.2, '#cd7950')
    b.box(side * 15, 8.7, d + 4.2, 16.2, 0.26, 1.7, cream)
    b.box(side * 15, 4.65, d + 3.96, 16.2, 0.2, 0.7, '#81464d')
    for (const y of [2.4, 6.4]) {
      for (let j = 0; j < 6; j++) b.front(side * (8.8 + j * 2.25), y, d + 3.94, 2.04, 2, '#9595c7', 'glass')
    }
  }
  b.box(side * 23, 3.8, d, 4, 7.6, 8, '#ffb26c')
  for (const y of [2.25, 5.82]) {
    b.side(20.93 * side, y, d, 7.6, 1.96, '#806585')
    for (let j = -3; j <= 3; j++) b.box(side * 20.89, y, d + j, 0.09, 1.96, 0.075, cream)
    b.box(20.34 * side, y + 1.37, d, 1.7, 0.25, 8, '#c06841')
  }
}

function gymEntrance(b,d) {
  b.box(0,4.3,d+.32,18,8.6,.64,'#bf7f5e')
  b.box(0,1.42,d-.1,17,2.84,.2,navy)
  b.box(0,2.95,d-.1,17,.2,.2,gold)
  b.front(0,4.36,d-.25,5.93,1.34,'white','GYMNASIUM')
  for (const side of [-1,1]) {
    b.front(side*4.94,4.79,d-.25,1.62,3.38,'white','flag')
    b.front(side*.94,1.63,d-.28,1.88,3.26,'white','door')
    b.box(side*.94,1.52,d-.37,1.54,.11,.08,cream)
  }
}

function buildBay(atlas, material, lamps, start, wing, finish) {
  const b = new Bay(atlas)
  const end = start + bay
  const court = wing.court
  b.quad([-6.94,0,end], [6.94,0,end], [6.94,0,start], [-6.94,0,start], 'white', court ? 'court' : 'floor')
  if (finish+14 >= start && finish+14 < end) gymEntrance(b,finish+14)
  if (!court) b.box(0, 8.9, start + 8, 13.9, 0.3, bay, '#957786')
  for (const d of [start, start + 8]) {
    // Trusses, diffusers and piers
    b.box(0, 8.4, d, 14, 0.65, 0.61, court ? cream : '#b29589')
    b.box(0, 8.02, d, 13.85, 0.15, 0.66, court ? blue : navy)
    for (const s of [-1, 1]) {
      if (court) courtyard(b, s, d + 4)
      else wall(b, s, d + 4, wing)
      b.box(s * 6.69, 4.24, d, 0.77, 8.48, 0.63, court ? cream : '#e2be94')
      b.box(s * 6.66, 1.63, d, 0.78, 3.26, 0.68, court ? blue : navy)
      b.box(s * 6.66, 3.34, d, 0.82, 0.21, 0.69, gold)
      b.box(s * 6.66, 0.17, d, 0.8, 0.34, 0.72, '#493b50')
      b.side(s*6.24,3.422,d,.69,.041,'#ffecab')
      b.side(s*6.27,5.75,d-.251,.06,4.50,s<0?'#ffd695':'#ffdbad')
      b.side(s*6.249,.31,d,.72,.034,blue)
      if (d % 16 === 0) {
        b.front(s * 6.55, 5.38, d - 0.36, 0.56, 1.82, 'white', 'flag')
      } else if (!court && d % 32 === 8) {
        b.front(s * 6.55, 5.38, d - 0.36, 0.56, 0.56, 'white', 'clock')
      }
      b.box(s * 5.93, 7.61, d, 1.8, 0.72, 0.49, court ? cream : '#b9866d')
      if (court) {
        for (const x of [2.35, 4.72, 6.65]) b.box(x * s, 8.65, d + 4, 0.17, 0.23, 8, cream)
        for (const z of [2, 4, 6]) b.box(s * 3.39, 8.68, d + z, 6.78, 0.2, 0.1, cream)
      } else {
        b.box(5.12 * s, 8.54, d + 4, 0.25, 0.46, 7.98, '#775e72')
        b.box(2.74 * s, 8.37, d + 4, 0.93, 0.32, 5.4, '#523f57')
        const l = 2.74 * s - 0.37, r = l + 0.74
        const panel = s > 0 && d % 32 === 0 ? lamps : b
        panel.quad([l,8.19,d+1.4], [r,8.19,d+1.4], [r,8.19,d+6.6], [l,8.19,d+6.6], '#ffe4b6')
      }
    }
    if (d < finish && (d === 16 || d > 0 && d === wing.start || d % 64 === 48)) {
      const label = d % 64 === 48 ? 'GO COMETS!' : wing.name || 'PACIFIC HIGH'
      b.box(0, 7.49, d - 0.44, 6.03, 1.31, 0.22, navy)
      b.front(0, 7.49, d - 0.56, 5.98, 1.29, 'white', label)
    }
  }
  return b.mesh(material)
}

// The upper half of the atlas is reserved for the two kinds of terrazzo.
// Mirror the view ray into the hallway shell to find the nearest transom or
// diffuser. A softened pattern stands in for the fixtures, so the reflection
// follows a turn or jump without rendering the scene a second time.
function hallFinish(shader) {
  shader.vertexShader = 'varying vec3 hallPos;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n hallPos = position;')
  shader.fragmentShader = `
    varying vec3 hallPos;
    float stripe(float v, float radius, float blur) {
      return 1. - smoothstep(radius-blur, radius+blur, abs(v));
    }
    vec3 polish(vec3 base, bool outside, float blurred) {
      vec3 ray = hallPos-cameraPosition;
      ray.y = -ray.y;
      float wall = (6.83-sign(ray.x)*hallPos.x)/max(.001,abs(ray.x));
      float roof = 8.19/max(.001,ray.y);
      vec3 hit = hallPos + ray*min(wall,roof);
      // Compare the waxed surface to its coarser mip for small variations
      // in the polish at grit, tile edges and worn spots.
      float wear = clamp(base.r-blurred,-.12,.08);
      hit.z += wear;
      float lengthwise = mod(hit.z,8.)-4.;
      float opening = stripe(lengthwise,3.62,.57);
      float haze = smoothstep(10.,35.,abs(ray.z));
      float fresnel = 1.-ray.y*inversesqrt(dot(ray,ray));
      float gloss = (.17+.26*fresnel)*(1.-haze)*(.9+wear*2.);
      vec3 image = vec3(.045,.044,.082);
      if(outside) {
        // Open sky broken by rafters in the breezeway.
        float beam = stripe(mod(hit.z,2.)-1.,.62,.61);
        float sky = smoothstep(1.2,2.8,hit.y);
        image += vec3(.40,.41,.69)*sky*(.55+.45*opening)*(.84+.16*beam);
      } else if (wall < roof) {
        float panes = stripe(mod(lengthwise,1.84)-.92,.78,.31);
        float windowLight = stripe(hit.y-5.68,1.24,.78)*opening;
        vec3 sky = hit.x<0. ? vec3(2.1,1.1,.48) : vec3(.49,.56,.81);
        image += sky*windowLight*(.62+.38*panes);
        image += vec3(.055,.074,.10)*opening*stripe(hit.y-1.52,1.16,.57);
      } else {
        float light = stripe(abs(hit.x)-2.74,.43,.53)*stripe(lengthwise,2.6,.78);
        image += vec3(1.48,1.10,.72)*light;
        image += vec3(.14,.084,.077)*(1.-opening);
      }
      return mix(base,image,gloss*.71);
    }
  ` + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    if (vMapUv.y>.5) {
      diffuseColor.rgb = polish(diffuseColor.rgb,vMapUv.x>.5,texture2D(map,vMapUv,2.).r);
    } else if (vMapUv.x<.0625 && vMapUv.y>.25) {
      // A broad band of reflected sky rolls over the enamel locker fronts.
      vec3 eye = normalize(cameraPosition-hallPos);
      float streak = stripe(eye.z-.67,.075,.25);
      diffuseColor.rgb *= 1.+.31*streak;
      diffuseColor.rgb += vec3(.034,.041,.055)*streak;
    }
  `)
}

function sunset(scene, length) {
  const sky = document.createElement('canvas')
  sky.width = 1024
  sky.height = 256
  const c = sky.getContext('2d')
  const sunset = c.createLinearGradient(0, 0, 0, 135)
  sunset.addColorStop(0,'#3189c3')
  sunset.addColorStop(.45,'#9a83b3')
  sunset.addColorStop(.65,'#ff8677')
  sunset.addColorStop(.84,'#ffd892')
  sunset.addColorStop(1,'#e19878')
  c.fillStyle = sunset
  c.fillRect(0,0,1024,256)
  for (let i=0;i<165;i++) {
    c.beginPath()
    c.ellipse((i*i*321.6)%1024,35+i*31.3%71,2+(i*83.7)%21,.5+(i*3.12)%1.7,0,0,Math.PI*2)
    c.fillStyle='#ffcfac40'
    c.fill()
  }
  const skyMap = new THREE.CanvasTexture(sky)
  skyMap.colorSpace = THREE.SRGBColorSpace
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(660,132),
    new THREE.MeshBasicMaterial({map:skyMap,depthWrite:false,fog:false}))
  // Most of the sky is behind opaque walls. Let depth testing skip it.
  horizon.renderOrder=1
  scene.add(horizon)

  // Faint afternoon haze catches the light under the west-facing windows.
  const haze = document.createElement('canvas')
  haze.width = haze.height = 128
  const g = haze.getContext('2d')
  const glow = g.createRadialGradient(64,64,1,64,64,64)
  glow.addColorStop(0,'#ffab66ba')
  glow.addColorStop(.48,'#fc6b4c75')
  glow.addColorStop(1,'#ef453200')
  g.fillStyle = glow
  g.fillRect(0,0,128,128)
  const halo = new THREE.CanvasTexture(haze)
  halo.colorSpace = THREE.SRGBColorSpace
  const light = new Bay({uv:{white:[0,1,1,0]}})
  for(let d=-8;d<length+32;d+=8) {
    if (wings.findLast(wing=>d>=wing.start).court) continue
    light.side(-6.22,5.3,d+4,11,9,'white')
    // Slanted shafts share the existing halo texture and additive batch.
    light.quad([-7,7.3,d+6],[-3,7.3,d+3],[5,-1,d-4],[1,-1,d-1],'#dfc5aa','white',.88,.15)
  }
  const rays = new THREE.MeshBasicMaterial({
    map:halo,vertexColors:true,transparent:true,depthWrite:false,opacity:.39,
    blending:THREE.AdditiveBlending,fog:false,
  })
  // Fade each shaft before the rider crosses it, and stop distant layers
  // accumulating at the vanishing point.
  rays.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float depth;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\n depth = -mvPosition.z;')
    shader.fragmentShader = 'varying float depth;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `diffuseColor.a *= smoothstep(2.,9.,depth)*(1.-smoothstep(12.,60.,depth));
      #include <opaque_fragment>`)
  }
  scene.add(light.mesh(rays))
  return horizon
}

export function buildSchool(scene, length) {
  scene.background = new THREE.Color('#e19878')
  scene.fog = new THREE.Fog('#e19878',14,105)
  const horizon = sunset(scene,length)
  const atlas = schoolAtlas()
  const material = new THREE.MeshBasicMaterial({ map: atlas.map, vertexColors: true })
  material.onBeforeCompile = hallFinish
  const chunks = []
  const lamps = new Bay(atlas)
  for (let start = -32; start < length + 64; start += bay) {
    const wing = wings.findLast(row => start >= row.start)
    const mesh = buildBay(atlas, material, lamps, start, wing, length)
    scene.add(mesh)
    chunks.push({ mesh, start })
  }

  const fluorescent = material.clone()
  scene.add(lamps.mesh(fluorescent))
  return (time, distance) => {
    horizon.position.z = -distance-132
    fluorescent.color.setScalar(1 - 0.32 * Math.pow(Math.sin(time * 1.8), 24))
    for (const { mesh, start } of chunks) {
      mesh.visible = start + bay >= distance - 9 && start <= distance + scene.fog.far
    }
  }
}
