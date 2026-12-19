import * as THREE from 'three'
import { halfWidth } from './hill-layout.js'
import { coast } from './scenery.js'

// Draws a downhill course from the same pads and rails the simulation rides.
// Light is baked into the vertex colours like the other locations: a low sun
// ahead and to the left, soft shade on the far sides, and darker feet where
// things meet the ground.
const paint = ['#d9534a', '#3f7f9c', '#f1c453', '#e8e2d6', '#5e4b7a', '#4f9a7b']
const flags = ['#ff5c3a', '#ffca08', '#2fb5a8', '#f7f1e6', '#7c5cc4']
const sun = new THREE.Vector3(-45, 30, -42).normalize()
// Each theme dresses the same shapes differently.
const themes = {
  beach: {
    sky: '#f4a27e', fog: '#eaa98c', road: '#6f6377', patch: '#675b70', kerb: '#d9c2b4', verge: '#c98a68',
    walls: ['#f2c7a0', '#f6dfb4', '#e9a98f', '#bcd3c2', '#f0b8a6', '#d9c7e0'], trim: '#fff3df', roof: '#b4573f',
    far: ['#c98f86', '#d6a08f', '#b98290'], divider: '#8e4a4f', finish: '#ff5c3a', water: '#4f9fb0', ripple: '#8fd0d6',
    apron: '#c9a27a', rail: '#ffd23f', barrier: ['#f7f1e6', '#e2503c'], leaf: ['#4f7a52', '#6c9a58'],
  },
  school: {
    sky: '#f6b48a', fog: '#ecb996', road: '#8b8492', patch: '#827b8a', kerb: '#e6dccb', verge: '#93ad68',
    walls: ['#c96f55', '#e7d3b6', '#b85f4c', '#ecdcc0', '#c97a5c', '#d8c3a4'], trim: '#f4ead8', roof: '#6f5a66',
    far: ['#b9836f', '#cfa98c', '#a8766c'], divider: '#2f7f86', finish: '#2f6fb0', water: '#3f9fc4', ripple: '#9fdcec',
    apron: '#c9a676', rail: '#3f8fd0', barrier: ['#f4ead8', '#2f6fb0'], leaf: ['#557f4d', '#7aa65c'],
  },
}

export function buildHill(scene, course, panorama) {
  const { pads, rails, pits, baseAt, gradeAt, breaks } = course
  const hill = course.stage, theme = themes[hill.theme] || themes.beach
  const end = hill.length
  scene.background = new THREE.Color(theme.sky)
  scene.fog = new THREE.FogExp2(theme.fog, .0056)
  let seed = 1998
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const pick = list => list[Math.floor(random() * list.length)]

  const position = [], color = [], shade = []
  const tint = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  const at = (x, d, h) => [x, baseAt(d) + h, -d]
  const triangle = (p, q, r, cp, cq, cr) => {
    a.fromArray(p); b.fromArray(q); c.fromArray(r)
    n.subVectors(b, a).cross(c.sub(a)).normalize()
    const lit = .64 + .36 * Math.max(0, n.dot(sun)) + .1 * Math.max(0, n.y)
    for (const [v, hex] of [[p, cp], [q, cq], [r, cr]]) {
      tint.set(hex).multiplyScalar(lit)
      position.push(...v)
      color.push(tint.r, tint.g, tint.b)
    }
  }
  // Corners run round the face. The first two can take a darker colour, which
  // is how walls get their shaded feet.
  const quad = (p, q, r, s, hex, low = hex) => { triangle(p, q, r, low, low, hex); triangle(p, r, s, low, hex, hex) }
  const dim = (hex, k) => '#' + tint.set(hex).multiplyScalar(k).getHexString()
  // A box that follows the hill. Heights are above the slope at each corner.
  const piece = (x0, x1, d0, d1, low, high, hex, topHex = hex, feet = .8) => {
    const f = typeof high === 'function' ? high : () => high
    const [A, B, C, D] = [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => at(x, d, low))
    const [E, F, G, H] = [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => at(x, d, f(x, d)))
    const dark = dim(hex, feet)
    quad(E, F, G, H, topHex)
    quad(A, B, F, E, hex, dark)
    quad(C, D, H, G, hex, dark)
    quad(D, A, E, H, hex, dark)
    quad(B, C, G, F, hex, dark)
  }
  // Split long pieces where the grade changes so they stay on the ground.
  const cuts = (d0, d1) => [d0, ...breaks.filter(v => v > d0 && v < d1), d1]
  const solid = (x0, x1, d0, d1, low, high, hex, topHex, feet) => {
    const list = cuts(d0, d1)
    for (let i = 0; i < list.length - 1; i++) piece(x0, x1, list[i], list[i + 1], low, high, hex, topHex, feet)
  }
  // Paint laid flat on the slope, or on something standing on it.
  const decal = (x0, x1, d0, d1, hex, h = .02) => {
    const list = cuts(d0, d1)
    for (let i = 0; i < list.length - 1; i++) {
      quad(at(x0, list[i], h), at(x1, list[i], h), at(x1, list[i + 1], h), at(x0, list[i + 1], h), hex)
    }
  }
  // A panel on a wall that faces across the street.
  const panel = (x, d0, d1, h0, h1, hex) => {
    const p = [at(x, d0, h0), at(x, d1, h0), at(x, d1, h1), at(x, d0, h1)]
    quad(...(x < 0 ? p.reverse() : p), hex)
  }
  // A panel on a wall that faces up the hill, toward the rider.
  const front = (x0, x1, d, h0, h1, hex) => quad(at(x1, d, h0), at(x0, d, h0), at(x0, d, h1), at(x1, d, h1), hex)
  // The low sun ahead throws shadows up the hill and to the right.
  const shadow = (x0, x1, d0, d1, height, h = 0) => {
    const over = Math.min(height * 1.2, 9), back = Math.min(height * 1.1, 8)
    const clip = x => Math.max(-halfWidth, Math.min(halfWidth, x))
    const lay = (x, d) => at(clip(x), d, h + .035)
    shade.push(...lay(x0, d1), ...lay(x1, d1), ...lay(x1 + over, d0 - back), ...lay(x0, d1), ...lay(x1 + over, d0 - back), ...lay(x0 + over, d0 - back))
    shade.push(...lay(x1, d1), ...lay(x1 + over, d1 - back), ...lay(x1 + over, d0 - back))
  }

  // The road: asphalt with worn patches, lane paint and a kerb each side.
  solid(-halfWidth - 1.7, halfWidth + 1.7, -40, end + 70, -3, 0, dim(theme.road, .8), theme.road)
  for (let i = 0; i < 70; i++) {
    const x = -15 + random() * 30, d = random() * end, w = 2 + random() * 5
    decal(x - w / 2, x + w / 2, d, d + 3 + random() * 9, random() > .5 ? theme.patch : dim(theme.road, 1.05), .012)
  }
  const blocked = (x, d0, d1) => pads.some(p => p.x0 < x + .3 && p.x1 > x - .3 && p.d0 < d1 && p.d1 > d0) ||
    pits.some(p => p.d0 < d1 && p.d1 > d0)
  for (let d = 6; d < end; d += 9) {
    if (!blocked(0, d, d + 3)) decal(-.1, .1, d, d + 3, '#f3e3c8')
    for (const x of [-9, 9]) if (!blocked(x, d, d + 2)) decal(x - .07, x + .07, d, d + 2, dim(theme.road, 1.3))
  }
  for (const d of breaks.slice(1)) {
    // A zebra crossing wherever the pitch of the hill changes.
    for (let x = -halfWidth + 1.5; x < halfWidth - 1.5; x += 1.6) if (!blocked(x + .5, d - 5, d - 2)) decal(x, x + .9, d - 5, d - 2, '#f3e3c8')
  }
  for (const side of [-1, 1]) {
    const edge = side * halfWidth
    solid(Math.min(edge, edge + side * 1.7), Math.max(edge, edge + side * 1.7), -40, end + 70, 0, .16, dim(theme.kerb, .8), theme.kerb, 1)
    decal(edge - side * .45 - .08, edge - side * .45 + .08, -40, end + 70, '#f3e3c8')
    // Race barriers along the kerb, in alternating panels.
    for (let d = -20; d < end + 40; d += 4) {
      panel(edge - side * .02, d, d + 3.9, .16, .78, theme.barrier[Math.floor(d / 4) & 1])
      if (Math.floor(d / 4) % 3 === 0) piece(edge - .06, edge + .06, d - .1, d + .02, .16, .9, '#4a4252')
    }
    solid(side < 0 ? -320 : edge + side * 13.6, side < 0 ? edge + side * 13.6 : 320, -40, end + 70, -3, .5, dim(theme.verge, .85), theme.verge)
  }

  // Houses down both sides, with shaded feet, trimmed windows, doors and awnings.
  const house = (side, d, length, height, body) => {
    const face = side * (halfWidth + 1.7), outer = face + side * 12
    const x0 = Math.min(face, outer), x1 = Math.max(face, outer)
    piece(x0, x1, d, d + length, -2, height, body, theme.roof, .72)
    const wall = face - side * .03, trim = face - side * .06
    panel(wall, d, d + length, .16, .85, dim(body, .7))
    panel(wall, d, d + length, height - .32, height + .12, theme.trim)
    const floors = Math.max(1, Math.floor((height - .9) / 2.9))
    const bays = Math.max(2, Math.floor(length / 3.4)), bay = length / bays
    const door = Math.floor(random() * bays)
    for (let i = 0; i < bays; i++) {
      const mid = d + (i + .5) * bay
      for (let floor = 0; floor < floors; floor++) {
        const y = 1.45 + floor * 2.9
        if (!floor && i === door) {
          panel(wall, mid - .75, mid + .75, .16, 2.5, theme.trim)
          panel(trim, mid - .6, mid + .6, .16, 2.35, dim(pick(paint), .7))
          // A striped awning over the door.
          const tone = pick(flags), reach = face - side * 1.1
          for (let k = 0; k < 4; k++) {
            const s0 = mid - 1 + k * .5
            const p = [at(face, s0, 2.75), at(face, s0 + .5, 2.75), at(reach, s0 + .5, 2.4), at(reach, s0, 2.4)]
            quad(...(side < 0 ? p : p.reverse()), k & 1 ? '#f7f1e6' : tone)
          }
          continue
        }
        if (y + 1.4 > height - .3) continue
        panel(wall, mid - .85, mid + .85, y - .1, y + 1.4, theme.trim)
        panel(trim, mid - .7, mid + .7, y, y + 1.3, random() > .42 ? '#ffe7a6' : '#57506f')
        panel(trim - side * .01, mid - .04, mid + .04, y, y + 1.3, theme.trim)
      }
    }
    if (side < 0) shadow(face, face + .4, d, d + length, height * .75)
  }
  for (const side of [-1, 1]) {
    for (let d = -34; d < end + 50;) {
      const length = 10 + random() * 8, height = 4.4 + Math.floor(random() * 3) * 2.2 + random()
      house(side, d, length, height, pick(theme.walls))
      // Behind them the town climbs away, fading into the haze.
      const back = side * (halfWidth + 22)
      if (random() > .35) piece(Math.min(back, back + side * 18), Math.max(back, back + side * 18), d - 1, d + length + 2, -2,
        height + 1.5 + random() * 5, pick(theme.far), dim(theme.roof, 1.15), .9)
      d += length + (random() > .72 ? 4.5 : .3)
    }
  }

  for (const p of pits) {
    solid(p.x0, p.x1, p.d0, p.d1, -p.depth - 1, -p.depth, theme.water, theme.water)
    for (let i = 0; i < 26; i++) {
      const x = p.x0 + 1 + random() * (p.x1 - p.x0 - 4), d = p.d0 + 1 + random() * (p.d1 - p.d0 - 2)
      decal(x, x + 1.2 + random() * 2, d, d + .18, theme.ripple, -p.depth + .02)
    }
    for (const [d0, d1] of [[p.d0 - .5, p.d0], [p.d1, p.d1 + .5]]) piece(p.x0, p.x1, d0, d1, -p.depth, .3, '#cdb6a6', '#e2d2c6')
    for (let x = p.x0 + 1; x < p.x1; x += 2.4) decal(x, x + 1.2, p.d0 - 1.6, p.d0 - .6, '#ffca08')
  }
  // Start and finish gantries with a chequered banner, and the apron beyond.
  for (const [d, hex] of [[1, '#ffca08'], [end, theme.finish]]) {
    for (const x of [-halfWidth + .2, halfWidth - .8]) piece(x, x + .6, d, d + .6, 0, 7.6, '#2f2540', '#2f2540', .9)
    piece(-halfWidth + .2, halfWidth - .2, d, d + .6, 5.4, 7.4, hex)
    for (let i = 0; i < 44; i++) for (let row = 0; row < 2; row++) {
      if ((i + row) & 1) front(-halfWidth + .6 + i * .8, -halfWidth + 1.4 + i * .8, d - .02, 5.6 + row * .8, 6.4 + row * .8, '#231c2c')
      else front(-halfWidth + .6 + i * .8, -halfWidth + 1.4 + i * .8, d - .02, 5.6 + row * .8, 6.4 + row * .8, '#f7f1e6')
    }
  }
  solid(-halfWidth, halfWidth, end, end + 70, 0, .03, theme.apron)
  for (let d = end + 1; d < end + 70; d += 1.4) decal(-halfWidth, halfWidth, d, d + .12, dim(theme.apron, .78), .04)
  for (let row = 0; row < 2; row++) for (let i = 0; i < 36; i++) {
    decal(-halfWidth + i, -halfWidth + i + 1, end - 1 + row, end + row, (i + row) & 1 ? '#231c2c' : '#f7f1e6', .045)
  }

  for (const p of pads) {
    const { x0, x1, d0, d1, top } = p
    const slope = p.rise && ((x, d) => p.across
      ? p.rise[0] + (p.rise[1] - p.rise[0]) * (x - x0) / (x1 - x0)
      : p.rise[0] + (p.rise[1] - p.rise[0]) * (d - d0) / (d1 - d0))
    const peak = p.rise ? Math.max(...p.rise) : top
    if (!['wall', 'bank', 'bridge'].includes(p.kind)) shadow(x0, x1, d0, d1, peak, p.kind === 'ramp' || p.kind === 'lander' ? Math.min(...p.rise) : 0)
    switch (p.kind) {
      case 'ramp': case 'lander': {
        // Planks across the ramp, a bright lip and chevrons on the approach.
        const low = Math.min(...p.rise), planks = Math.max(3, Math.round((d1 - d0) / 1.1)), run = (d1 - d0) / planks
        for (let i = 0; i < planks; i++) {
          const from = d0 + i * run, lip = p.kind === 'ramp' && i === planks - 1
          piece(x0, x1, from, from + run, low, slope, '#8f5c34', lip ? '#ffca08' : i & 1 ? '#d79a5e' : '#c88b52')
        }
        for (const x of [x0, x1 - .12]) piece(x, x + .12, d0, d1, low, (u, d) => slope(u, d) + .04, '#2f2540')
        if (p.kind === 'ramp' && low < .1) for (let k = 1; k <= 3; k++) {
          const tip = d0 - k * 2.2, mid = (x0 + x1) / 2, half = Math.min(1.3, (x1 - x0) / 3)
          quad(at(mid - half, tip - .7, .02), at(mid - half + .5, tip - .7, .02), at(mid, tip + .1, .02), at(mid, tip + .7, .02), '#f3e3c8')
          quad(at(mid, tip + .7, .02), at(mid, tip + .1, .02), at(mid + half - .5, tip - .7, .02), at(mid + half, tip - .7, .02), '#f3e3c8')
        }
        break
      }
      case 'bank':
        solid(x0, x1, d0, d1, 0, slope, '#bfa797', '#d6bfb0')
        for (const d of cuts(d0, d1).slice(0, -1)) for (let s = d; s < Math.min(d1, d + 400); s += 12) {
          const hi = p.rise[0] > p.rise[1] ? x0 : x1 - .5
          quad(at(hi, s, peak + .02), at(hi + .5, s, peak + .02 - .5 * peak / (x1 - x0)), at(hi + .5, Math.min(d1, s + 6), peak + .02 - .5 * peak / (x1 - x0)), at(hi, Math.min(d1, s + 6), peak + .02), theme.finish)
        }
        break
      case 'roof':
        solid(x0, x1, d0, d1, 0, top, pick(theme.walls), dim(theme.roof, 1.2), .75)
        decal(x0 + .5, x1 - .5, d0 + .5, d1 - .5, theme.roof, top + .02)
        for (let w = d0 + 2; w < d1 - 2; w += 3.6) panel(x1 + .03, w, w + 1.6, top - 1.9, top - .6, '#ffe7a6')
        for (let w = x0 + 1.2; w < x1 - 1.6; w += 2.6) front(w, w + 1.4, d0 - .03, top - 1.9, top - .6, '#ffe7a6')
        front(x0, x1, d0 - .04, top - .28, top + .02, theme.trim)
        break
      case 'bridge':
        solid(x0, x1, d0, d1, -.4, top, '#8a5a44', '#c9a27a')
        for (let d = d0; d < d1; d += .7) decal(x0, x1, d, d + .08, '#8a5a44', top + .02)
        break
      case 'ledge':
        solid(x0, x1, d0, d1, 0, top, '#bfa797', '#e2d2c6', .7)
        break
      case 'planter': {
        solid(x0, x1, d0, d1, 0, top, '#cdb6a6', '#e2d2c6', .72)
        decal(x0 + .3, x1 - .3, d0 + .3, d1 - .3, '#6b4a3c', top + .02)
        // Shrubs in the soil.
        for (let i = 0; i < (x1 - x0) * (d1 - d0) / 5; i++) {
          const x = x0 + .7 + random() * (x1 - x0 - 1.8), d = d0 + .7 + random() * (d1 - d0 - 1.8), s = .5 + random() * .6
          piece(x, x + s, d, d + s, top, top + .5 + random() * .7, theme.leaf[0], theme.leaf[1], .8)
        }
        break
      }
      case 'crate':
        solid(x0, x1, d0, d1, 0, top, '#a87845', '#d2a56f', .75)
        front(x0, x1, d0 - .03, top - .14, top, '#7a5230')
        front(x0, x1, d0 - .03, 0, .14, '#7a5230')
        for (const x of [x0, (x0 + x1) / 2 - .07, x1 - .14]) front(x, x + .14, d0 - .03, 0, top, '#7a5230')
        break
      case 'car': {
        const tone = paint[Math.floor(d0 / 3) % 6]
        piece(x0, x1, d0, d1, .28, .85, tone, tone, .78)
        piece(x0 + .15, x1 - .15, d0 + .9, d1 - .7, .85, top, '#3b3550', dim(tone, .92))
        front(x0 + .25, x1 - .25, d0 + .87, .92, top - .08, '#8fb4c9')
        for (const x of [x0 + .15, x1 - .55]) front(x, x + .4, d0 - .03, .5, .72, '#ff5c3a')
        front(x0 + .7, x1 - .7, d0 - .03, .34, .5, '#231c2c')
        for (const x of [x0 - .02, x1 - .23]) for (const d of [d0 + .4, d1 - 1.1]) piece(x, x + .25, d, d + .7, 0, .62, '#231c2c')
        break
      }
      case 'table':
        // A lunch table: a top on a pedestal with a bench either side.
        piece(x0 + .2, x1 - .2, d0, d1, top - .08, top, '#e9dcc8')
        piece(x0 + .8, x1 - .8, d0 + .9, d1 - .9, 0, top - .08, '#6b6475')
        for (const x of [x0, x1 - .35]) piece(x, x + .35, d0 + .1, d1 - .1, .4, .48, '#c2553f')
        break
      case 'bus':
        piece(x0, x1, d0, d1, .5, top, '#f2b632', '#f7c95a', .82)
        for (const x of [x0 - .03, x1 + .03]) {
          for (let w = d0 + .8; w < d1 - 1.4; w += 1.5) panel(x, w, w + 1.1, 1.5, 2.3, '#57506f')
          panel(x, d0, d1, 1.05, 1.2, '#231c2c')
        }
        front(x0 + .25, x1 - .25, d0 - .03, 1.4, 2.3, '#8fb4c9')
        for (const x of [x0 + .2, x1 - .65]) front(x, x + .45, d0 - .03, .65, .9, '#ff5c3a')
        for (const x of [x0 - .02, x1 - .28]) for (const d of [d0 + 1.2, d1 - 2]) piece(x, x + .3, d, d + .9, 0, .9, '#231c2c')
        break
      case 'truck':
        piece(x0, x1, d0, d1, .5, top, '#eee6da', '#f8f2e8', .82)
        for (const x of [x0 - .03, x1 + .03]) panel(x, d0 + .4, d1 - .4, 1.3, 1.9, theme.finish)
        front(x0 + .15, x1 - .15, d0 - .03, .6, top - .15, '#d8cfc2')
        front((x0 + x1) / 2 - .04, (x0 + x1) / 2 + .04, d0 - .04, .6, top - .15, '#8a8296')
        piece(x0 + .2, x1 - .2, d1, d1 + 2, .5, 2, '#d9534a')
        for (const x of [x0 - .02, x1 - .28]) for (const d of [d0 + 1, d1 - 1.6]) piece(x, x + .3, d, d + .9, 0, .9, '#231c2c')
        break
      case 'wall':
        if (hill.theme === 'school') {
          // A divider is a covered row of lockers.
          for (let d = d0; d < d1; d += 1.2) {
            const to = Math.min(d1, d + 1.1)
            piece(x0, x1, d, to, 0, 2.2, Math.floor(d / 1.2) % 2 ? '#2f7f86' : '#3a939a')
            for (const x of [x0 - .03, x1 + .03]) panel(x, d + .45, d + .65, 1.5, 1.62, '#d8e6e4')
          }
          solid(x0 - .8, x1 + .8, d0, d1, 3, 3.3, '#e9dcc8', '#b85f4c')
          for (let d = d0 + 1; d < d1; d += 8) piece(-.12 + (x0 + x1) / 2, .12 + (x0 + x1) / 2, d, d + .25, 2.2, 3, '#6b6475')
          front(x0, x1, d0 - .03, 0, 2.2, '#256a70')
          break
        }
        // A divider is a terrace of narrow houses.
        for (let d = d0; d < d1; d += 16) {
          const to = Math.min(d1, d + 15.6), body = theme.walls[Math.floor(d / 16) % 6]
          const height = 5.2 + (Math.floor(d / 16) % 3) * .9
          piece(x0, x1, d, to, 0, height, body, theme.divider, .72)
          for (const face of [x0 - .03, x1 + .03]) {
            panel(face, d, to, 0, .7, dim(body, .7))
            panel(face, d, to, height - .3, height + .1, theme.trim)
            for (let w = d + 1.6; w < to - 2; w += 3.6) {
              panel(face, w - .12, w + 1.52, 1.4, 2.9, theme.trim)
              panel(face + Math.sign(face) * .02, w, w + 1.4, 1.5, 2.8, random() > .4 ? '#ffe7a6' : '#57506f')
            }
          }
        }
        // The end facing up the hill is a striped crash wall.
        for (let i = 0; i < 4; i++) front(x0 + i * (x1 - x0) / 4, x0 + (i + 1) * (x1 - x0) / 4, d0 - .04, 0, 1.6, i & 1 ? '#231c2c' : '#ffca08')
        break
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  // Wall panels face either way across the street, so draw both sides.
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })))
  const shadows = new THREE.BufferGeometry()
  shadows.setAttribute('position', new THREE.Float32BufferAttribute(shade, 3))
  const dusk = new THREE.Mesh(shadows, new THREE.MeshBasicMaterial({
    color: '#2a1a3a', transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }))
  dusk.renderOrder = 1
  scene.add(dusk)

  // Rails, lamp posts, bunting and palms are instanced boxes.
  const bars = [], dummy = new THREE.Object3D(), from = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1)
  const bar = (p, q, thick, hex, wide = thick) => bars.push({ p: p.clone(), q: q.clone(), thick, wide, hex })
  const spot = (x, d, h) => new THREE.Vector3(x, baseAt(d) + h, -d)
  for (const f of rails) {
    const coping = pads.some(p => p.kind === 'ledge' && Math.abs((p.x0 + p.x1) / 2 - f.x0) < .1 && f.d1 > p.d0 && f.d0 < p.d1)
    bar(spot(f.x0, coping ? f.d0 + 2 : f.d0, f.h0), spot(f.x1, f.d1, f.h1), coping ? .07 : .11, coping ? '#9a9cab' : theme.rail, coping ? .5 : .11)
    if (coping) continue
    const posts = Math.max(2, Math.round(f.length / 3))
    for (let i = 0; i <= posts; i++) {
      const t = i / posts, d = f.d0 + (f.d1 - f.d0) * t, x = f.x0 + (f.x1 - f.x0) * t, h = f.h0 + (f.h1 - f.h0) * t
      const foot = pads.find(p => p.top && x >= p.x0 && x <= p.x1 && d >= p.d0 && d <= p.d1)?.top || 0
      bar(spot(x, d, foot), spot(x, d, h), .07, '#f7f1e6')
    }
    for (const [x, d, h] of [[f.x0, f.d0, f.h0], [f.x1, f.d1, f.h1]]) bar(spot(x, d - .08, h), spot(x, d + .08, h), .2, '#231c2c')
  }
  for (let d = 30, i = 0; d < end; d += 44, i++) {
    // Lamp posts on alternating sides, already lit against the dusk.
    const side = i & 1 ? 1 : -1, x = side * (halfWidth + .7)
    bar(spot(x, d, .16), spot(x, d, 7.2), .16, '#3b3550')
    bar(spot(x, d, 7.1), spot(x - side * 2.2, d, 7.5), .1, '#3b3550')
    bar(spot(x - side * 2.3, d - .25, 7.42), spot(x - side * 2.3, d + .25, 7.42), .34, '#fff4c2')
  }
  for (let d = 118, i = 0; d < end - 40; d += 132, i++) {
    // Bunting strung across the street.
    for (let k = 0; k < 30; k++) {
      const u = k / 29, x = -halfWidth - 1 + u * (2 * halfWidth + 2), sag = 8.6 - 1.5 * Math.sin(u * Math.PI)
      if (k < 29) bar(spot(x, d, sag), spot(x + 1.3, d, 8.6 - 1.5 * Math.sin((k + 1) / 29 * Math.PI)), .03, '#3b3550')
      bar(spot(x + .1, d, sag - .05), spot(x + .65, d, sag - .75), .05, flags[(k + i) % flags.length], .5)
    }
  }
  for (const side of [-1, 1]) for (let d = 14; d < end + 40; d += 21 + (d % 7)) {
    // A palm leans out from the kerb, in three bends, with a crown of fronds.
    const x = side * (halfWidth + 1), lean = side * (.3 + (d % 5) * .12), height = 7.5 + (d % 6) * .6
    let foot = spot(x, d, .16)
    for (let k = 1; k <= 3; k++) {
      const t = k / 3, next = spot(x + lean * t * t * 3, d + Math.sin(d) * t, .16 + height * t)
      bar(foot, next, .36 - k * .05, k & 1 ? '#8a5a44' : '#9a6a4c')
      foot = next
    }
    for (let i = 0; i < 9; i++) {
      const turn = i * Math.PI * 2 / 9 + d, reach = 2.2 + (i % 3) * .5
      const mid = foot.clone().add(from.set(Math.cos(turn) * reach * .55, .5, Math.sin(turn) * reach * .55))
      const tip = foot.clone().add(to.set(Math.cos(turn) * reach, -.9 - .4 * (i % 2), Math.sin(turn) * reach))
      bar(foot, mid, .1, theme.leaf[i & 1], .55)
      bar(mid, tip, .08, theme.leaf[(i + 1) & 1], .42)
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), bars.length)
  bars.forEach(({ p, q, thick, wide, hex }, i) => {
    dummy.position.copy(p).add(q).multiplyScalar(.5)
    dummy.quaternion.setFromUnitVectors(up, to.subVectors(q, p).normalize())
    dummy.scale.set(wide, thick, p.distanceTo(q))
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, tint.set(hex))
  })
  mesh.frustumCulled = false
  scene.add(mesh)

  // The painted sunset rides down the hill with the rider, so the horizon
  // stays at eye level and the sea opens up below the road.
  coast(scene, false, panorama)
  const sky = scene.children.at(-1)
  return (timer, d) => sky.position.set(0, baseAt(d) - gradeAt(d) * 40 - 6, -d)
}
