import * as THREE from 'three'
import { halfWidth } from './hill-layout.js'

// Draws a downhill course from the same pads and rails the simulation rides.
// Light is baked into the vertex colours like the other locations.
const paint = ['#d9534a', '#3f7f9c', '#f1c453', '#e8e2d6', '#5e4b7a', '#4f9a7b']
const sun = new THREE.Vector3(-45, 30, -42).normalize()
// Each theme dresses the same shapes differently.
const themes = {
  beach: {
    sky: '#f4a27e', fog: '#e7a488', road: ['#5c5266', '#6f6377'], verge: ['#b97c62', '#c98a68'],
    walls: ['#f2c7a0', '#f6dfb4', '#e9a98f', '#bcd3c2', '#f0b8a6', '#d9c7e0'], roof: '#b4573f',
    divider: '#8e4a4f', finish: '#ff5c3a', water: ['#5aa7b5', '#6fb9c4'], apron: '#c9a27a', beyond: '#e08f7c',
  },
  school: {
    sky: '#f6b48a', fog: '#eab592', road: ['#77707f', '#8b8492'], verge: ['#7f9a5d', '#93ad68'],
    walls: ['#c96f55', '#e7d3b6', '#b85f4c', '#ecdcc0', '#c97a5c', '#d8c3a4'], roof: '#6f5a66',
    divider: '#2f7f86', finish: '#2f6fb0', water: ['#3f9fc4', '#5fb8d6'], apron: '#c9a676', beyond: '#8fae6a',
  },
}

export function buildHill(scene, course) {
  const { pads, rails, pits, baseAt, gradeAt, breaks } = course
  const hill = course.stage, theme = themes[hill.theme] || themes.beach
  const pastel = theme.walls
  scene.background = new THREE.Color(theme.sky)
  scene.fog = new THREE.FogExp2(theme.fog, .0062)
  let seed = 1998
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const position = [], color = []
  const tint = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  const triangle = (p, q, r, hex) => {
    a.fromArray(p); b.fromArray(q); c.fromArray(r)
    n.subVectors(b, a).cross(c.sub(a)).normalize()
    tint.set(hex).multiplyScalar(.66 + .34 * Math.max(0, n.dot(sun)) + .1 * Math.max(0, n.y))
    for (const v of [p, q, r]) { position.push(...v); color.push(tint.r, tint.g, tint.b) }
  }
  const quad = (p, q, r, s, hex) => { triangle(p, q, r, hex); triangle(p, r, s, hex) }
  // A box that follows the hill. Heights are above the slope at each corner.
  const piece = (x0, x1, d0, d1, low, high, hex, topHex = hex) => {
    const at = (x, d, h) => [x, baseAt(d) + h, -d]
    const f = typeof high === 'function' ? high : () => high
    const [A, B, C, D] = [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => at(x, d, low))
    const [E, F, G, H] = [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => at(x, d, f(x, d)))
    quad(E, F, G, H, topHex)
    quad(A, B, F, E, hex)
    quad(C, D, H, G, hex)
    quad(D, A, E, H, hex)
    quad(B, C, G, F, hex)
  }
  // Split long pieces where the grade changes so they stay on the ground.
  const solid = (x0, x1, d0, d1, low, high, hex, topHex) => {
    const cuts = [d0, ...breaks.filter(v => v > d0 && v < d1), d1]
    for (let i = 0; i < cuts.length - 1; i++) piece(x0, x1, cuts[i], cuts[i + 1], low, high, hex, topHex)
  }

  // The road, the hillside either side of it and the houses that line it.
  solid(-halfWidth, halfWidth, -40, hill.length + 60, -3, 0, ...theme.road)
  for (const side of [-1, 1]) {
    solid(side < 0 ? -260 : halfWidth + 13, side < 0 ? -halfWidth - 13 : 260, -40, hill.length + 60, -3, .4, ...theme.verge)
    solid(side * halfWidth - .2, side * halfWidth + .2, -40, hill.length + 60, 0, .02, '#f3e3c8')
    for (let d = -30; d < hill.length + 40;) {
      const length = 11 + random() * 7, height = 4.5 + random() * 5
      const x0 = side < 0 ? -halfWidth - 12 : halfWidth, shade = pastel[Math.floor(random() * 6)]
      piece(x0, x0 + 12, d, d + length, -2, height, shade, theme.roof)
      const face = side < 0 ? x0 + 12 : x0
      for (let w = d + 2; w < d + length - 2; w += 3.6) {
        piece(face - .06, face + .06, w, w + 1.5, 1.6, 2.9, '#ffe7a6')
        if (height > 6.5) piece(face - .06, face + .06, w, w + 1.5, 4.6, 5.9, '#ffe7a6')
      }
      d += length + (random() > .7 ? 5 : .4)
    }
  }
  for (let d = 4; d < hill.length; d += 9) {
    if (!pads.some(p => p.x0 < .2 && p.x1 > -.2 && p.d0 < d + 3 && p.d1 > d)) piece(-.1, .1, d, d + 3, 0, .02, '#f3e3c8')
  }
  for (const p of pits) {
    solid(p.x0, p.x1, p.d0, p.d1, -p.depth - 1, -p.depth, ...theme.water)
    piece(p.x0, p.x1, p.d0 - .4, p.d0, -p.depth, .25, '#cdb6a6')
    piece(p.x0, p.x1, p.d1, p.d1 + .4, -p.depth, .25, '#cdb6a6')
  }
  // Start and finish arches, and the pier past the line.
  for (const [d, hex] of [[1, '#ffca08'], [hill.length, theme.finish]]) {
    for (const x of [-halfWidth + 1, halfWidth - 1.6]) piece(x, x + .6, d, d + .6, 0, 7, '#2f2540')
    piece(-halfWidth + 1, halfWidth - 1, d, d + .6, 5.6, 7, hex)
  }
  solid(-halfWidth, halfWidth, hill.length, hill.length + 60, 0, .03, theme.apron)

  for (const p of pads) {
    const { x0, x1, d0, d1, top } = p
    const slope = p.rise && ((x, d) => p.across
      ? p.rise[0] + (p.rise[1] - p.rise[0]) * (x - x0) / (x1 - x0)
      : p.rise[0] + (p.rise[1] - p.rise[0]) * (d - d0) / (d1 - d0))
    switch (p.kind) {
      case 'ramp': case 'lander': solid(x0, x1, d0, d1, 0, slope, '#a8703f', '#d79a5e'); break
      case 'bank': solid(x0, x1, d0, d1, 0, slope, '#bfa797', '#d6bfb0'); break
      case 'roof': solid(x0, x1, d0, d1, 0, top, pastel[Math.floor(d0 / 7) % 6], theme.roof); break
      case 'bridge': solid(x0, x1, d0, d1, -.4, top, '#8a5a44', '#c9a27a'); break
      case 'ledge': case 'planter':
        solid(x0, x1, d0, d1, 0, top, '#cdb6a6', p.kind === 'planter' ? '#7fa565' : '#d8c5b8')
        break
      case 'crate': solid(x0, x1, d0, d1, 0, top, '#b98a5a', '#d2a56f'); break
      case 'car': {
        const shade = paint[Math.floor(d0 / 3) % 6]
        piece(x0, x1, d0, d1, .28, .85, shade)
        piece(x0 + .15, x1 - .15, d0 + .9, d1 - .7, .85, top, '#3b3550')
        for (const x of [x0, x1 - .25]) for (const d of [d0 + .4, d1 - 1.1]) piece(x, x + .25, d, d + .7, 0, .62, '#231c2c')
        break
      }
      case 'table':
        // A lunch table: a top on a pedestal with a bench either side.
        piece(x0 + .2, x1 - .2, d0, d1, top - .08, top, '#e9dcc8')
        piece(x0 + .8, x1 - .8, d0 + .9, d1 - .9, 0, top - .08, '#6b6475')
        for (const x of [x0, x1 - .35]) piece(x, x + .35, d0 + .1, d1 - .1, .4, .48, '#c2553f')
        break
      case 'bus':
        piece(x0, x1, d0, d1, .5, top, '#f2b632', '#f7c95a')
        for (const x of [x0 - .03, x1 - .03]) {
          piece(x, x + .06, d0 + .6, d1 - .6, 1.5, 2.3, '#3b3550')
          piece(x, x + .06, d0, d1, 1.05, 1.2, '#231c2c')
        }
        for (const x of [x0, x1 - .3]) for (const d of [d0 + 1.2, d1 - 2]) piece(x, x + .3, d, d + .9, 0, .9, '#231c2c')
        break
      case 'truck':
        piece(x0, x1, d0, d1, .5, top, '#eee6da', '#f8f2e8')
        piece(x0 + .2, x1 - .2, d1, d1 + 2, .5, 2, '#d9534a')
        for (const x of [x0, x1 - .3]) for (const d of [d0 + 1, d1 - 1.6]) piece(x, x + .3, d, d + .9, 0, .9, '#231c2c')
        break
      case 'wall':
        if (hill.theme === 'school') {
          // A divider is a covered row of lockers.
          for (let d = d0; d < d1; d += 1.2) piece(x0, x1, d, Math.min(d1, d + 1.1), 0, 2.2, Math.floor(d / 1.2) % 2 ? '#2f7f86' : '#3a939a')
          solid(x0 - .8, x1 + .8, d0, d1, 3, 3.3, '#e9dcc8', '#b85f4c')
          for (let d = d0 + 1; d < d1; d += 8) piece(-.12 + (x0 + x1) / 2, .12 + (x0 + x1) / 2, d, d + .25, 2.2, 3, '#6b6475')
          break
        }
        // A divider is a terrace of narrow houses.
        for (let d = d0; d < d1; d += 16) {
          const end = Math.min(d1, d + 15.6), shade = pastel[Math.floor(d / 16) % 6]
          piece(x0, x1, d, end, 0, 5.2 + (Math.floor(d / 16) % 3) * .9, shade, theme.divider)
          for (const face of [x0, x1]) for (let w = d + 2; w < end - 2; w += 3.8) piece(face - .05, face + .05, w, w + 1.4, 1.5, 2.8, '#ffe7a6')
        }
        break
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true })))

  // Rails and palms are instanced boxes.
  const bars = [], dummy = new THREE.Object3D(), from = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1)
  const bar = (p, q, thick, hex) => bars.push({ p: p.clone(), q: q.clone(), thick, hex })
  for (const f of rails) {
    from.set(f.x0, baseAt(f.d0) + f.h0, -f.d0)
    to.set(f.x1, baseAt(f.d1) + f.h1, -f.d1)
    bar(from, to, .09, '#f1ecf6')
    const posts = Math.max(2, Math.round(f.length / 3))
    for (let i = 0; i <= posts; i++) {
      const t = i / posts, d = f.d0 + (f.d1 - f.d0) * t, x = f.x0 + (f.x1 - f.x0) * t
      const y = baseAt(d) + f.h0 + (f.h1 - f.h0) * t
      bar(from.set(x, y - .78, -d), to.set(x, y, -d), .06, '#bdb7c9')
    }
  }
  for (const side of [-1, 1]) for (let d = 12; d < hill.length + 30; d += 23 + (d % 7)) {
    const x = side * (halfWidth + .8), y = baseAt(d), height = 7 + (d % 5) * .5
    bar(from.set(x, y, -d), to.set(x + side * .5, y + height, -d), .3, '#8a5a44')
    for (let i = 0; i < 6; i++) {
      const turn = i * Math.PI / 3 + d
      bar(from.set(x + side * .5, y + height, -d),
        to.set(x + side * .5 + Math.cos(turn) * 2.8, y + height - 1.1 - .3 * (i % 2), -d + Math.sin(turn) * 2.8), .34, i % 2 ? '#4f7a52' : '#5f8a55')
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), bars.length)
  bars.forEach(({ p, q, thick, hex }, i) => {
    dummy.position.copy(p).add(q).multiplyScalar(.5)
    dummy.quaternion.setFromUnitVectors(up, to.subVectors(q, p).normalize())
    dummy.scale.set(thick, thick, p.distanceTo(q))
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, tint.set(hex))
  })
  mesh.frustumCulled = false
  scene.add(mesh)

  // The sea and the low sun stay ahead of the rider all the way down.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 900),
    new THREE.MeshBasicMaterial({ color: theme.beyond, fog: false }))
  sea.rotation.x = -Math.PI / 2
  sea.position.set(0, baseAt(hill.length) - 4, -hill.length - 500)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(26, 40), new THREE.MeshBasicMaterial({ color: '#fff0b8', fog: false }))
  scene.add(sea, disc)
  return (timer, d) => disc.position.set(70, baseAt(d) - gradeAt(d) * 300 + 6, -d - 420)
}
