// Sundown Grade: one long descent with forks, rooftops, gaps and rail lines.
// x is across the hill and d is distance down it, both in metres. Heights are
// measured from the slope itself, so a flat pad is a ledge that follows the hill.
export const hill = {
  name: 'Sundown Grade', event: 'Sundown Descent', kind: 'Downhill', length: 1460, limit: 80,
  goal: 'Reach the pier in 80 seconds or less.',
  tip: 'Every fork has a fast line and a high-scoring one. Pump off the kickers and land tricks for speed.',
}
export const halfWidth = 18

// The hill gets steeper through the plaza and the final chute.
const grades = [[0, .05], [60, .11], [330, .2], [420, .1], [760, .04], [830, .13], [1150, .18], [1400, .03]]
export function gradeAt(d) {
  let grade = grades[0][1]
  for (const [from, g] of grades) if (d >= from) grade = g
  return grade
}
export function baseAt(d) {
  let y = 0
  for (let i = 0; i < grades.length; i++) {
    const [from, g] = grades[i], to = grades[i + 1]?.[0] ?? Infinity
    if (d <= from) break
    y -= g * (Math.min(d, to) - from)
  }
  return y
}

export const pads = [], rails = [], pits = []
const pad = (kind, x0, x1, d0, d1, top, more = {}) => {
  const p = { kind, x0, x1, d0, d1, top, ...more }
  pads.push(p)
  return p
}
// A rail runs downhill from one end to the other and may change height.
const rail = (x0, d0, h0, x1 = x0, d1 = d0 + 30, h1 = h0) => {
  const length = Math.hypot(x1 - x0, d1 - d0)
  rails.push({ x0, d0, h0, x1, d1, h1, length, sin: (x1 - x0) / length, cos: (d1 - d0) / length, angle: Math.atan2(x1 - x0, d1 - d0) })
}
const kicker = (x, d, width = 5, length = 6, height = 1.6, from = 0) =>
  pad('ramp', x - width / 2, x + width / 2, d, d + length, 0, { rise: [from, from + height] })
const lander = (x, d, width, length, height) =>
  pad('lander', x - width / 2, x + width / 2, d, d + length, 0, { rise: [height, 0] })
const block = (kind, x, d, width, length, height) =>
  pad(kind, x - width / 2, x + width / 2, d, d + length, height)
const car = (x, d) => block('car', x, d, 2, 4.4, 1.3)
const ledge = (x, d, length, height = .55) => {
  block('ledge', x, d, .9, length, height)
  // The rail starts just uphill so the skates lock on before the block.
  rail(x, d - 2, height, x, d + length, height)
}
const divider = (x, d0, d1) => pad('wall', x - 1, x + 1, d0, d1, 6)

// 1. The drop-in: an easy rail on each side and a kicker down the middle.
rail(-8, 26, .75, -8, 58, .75)
rail(8, 46, .75, 8, 82, .75)
kicker(0, 40, 6)
ledge(0, 72, 30)
kicker(-9, 96)
kicker(9, 112)
car(-3, 124)
car(4, 132)

// 2. First fork. Left climbs onto the rooftops, the middle is the main
// street and the right is a banked gully.
divider(-6, 160, 320)
divider(6, 160, 320)
pad('ramp', -16, -9, 150, 163, 0, { rise: [0, 3.2] })
for (const [d0, d1] of [[163, 205], [214, 252], [262, 300]]) pad('roof', -17, -8, d0, d1, 3.2)
// A lip at the end of the first two roofs throws you across the alley.
for (const d of [201, 248]) pad('ramp', -17, -8, d, d + 4, 0, { rise: [3.2, 4] })
rail(-10, 168, 3.9, -10, 199, 3.9)
rail(-15, 218, 3.9, -15, 246, 3.9)
rail(-12, 264, 3.9, -12, 298, 3.9)
lander(-12.5, 300, 9, 12, 3.2)
for (const d of [209, 256]) block('crate', -12, d, 3, 2, .9)
rail(0, 165, .8, 0, 225, .8)
car(3, 188)
car(-3, 208)
kicker(-2.5, 236)
kicker(2.5, 266)
car(0, 288)
ledge(3.5, 296, 22)
pad('bank', 7, 10, 160, 320, 0, { rise: [1.9, 0], across: true })
pad('bank', 15, 18, 160, 320, 0, { rise: [0, 1.9], across: true })
rail(7.4, 168, 2.1, 7.4, 250, 2.1)
rail(17.6, 200, 2.1, 17.6, 310, 2.1)
kicker(12.5, 196, 4)
block('crate', 12.5, 228, 4, 1.2, .9)
kicker(12.5, 252, 4)
block('crate', 12.5, 284, 4, 1.2, .9)

// 3. The plaza: the steepest pitch, three handrails and a gap over the planter.
for (const x of [-11, 0, 11]) rail(x, 334, .85, x, 416, .85)
kicker(5.5, 330, 6, 7, 1.9)
block('planter', 5.5, 344, 6, 16, 1.2)
block('planter', -5.5, 352, 4, 6, 1.2)
block('planter', -5.5, 388, 4, 6, 1.2)
kicker(-5.5, 372, 4, 6, 1.5)

// 4. Second fork. Left is the truck yard, right is a chain of rails.
divider(0, 440, 740)
kicker(-9, 456, 4, 9, 2.8)
block('truck', -9, 465, 2.8, 10, 2.8)
rail(-9, 466, 3.5, -9, 474, 3.5)
block('truck', -9, 488, 2.8, 10, 2.8)
lander(-9, 498, 2.8, 8, 2.8)
for (const [x, d] of [[-14, 520], [-5, 545], [-12, 580], [-4, 610], [-15, 705]]) car(x, d)
kicker(-13, 548)
rail(-15.5, 618, .8, -15.5, 684, .8)
kicker(-8, 640)
ledge(-4, 660, 34)
kicker(-10, 712, 6, 7, 1.9)
rail(5, 448, .8, 5, 490, .8)
rail(8.5, 500, .8, 8.5, 540, .8)
rail(5, 552, .8, 9, 600, .8)
rail(12, 612, .8, 8, 660, .8)
rail(5, 672, .8, 5, 730, .8)
for (const [x, d] of [[13, 520], [15, 596], [2.4, 640]]) block('crate', x, d, 3.4, 1.2, .9)
kicker(13.5, 560)
kicker(13, 690, 6, 7, 1.9)

// 5. The canal. One narrow bridge, or a kicker on either side to clear it.
pits.push({ x0: -halfWidth, x1: halfWidth, d0: 790, d1: 804, depth: 3.5, exit: 809 })
pad('bridge', -2, 2, 789.5, 804.5, 0)
kicker(-10, 779, 7, 9, 2)
kicker(10, 779, 7, 9, 2)
ledge(0, 810, 18)

// 6. Staggered walls keep changing which lane is open.
divider(-6, 860, 940)
divider(6, 900, 1000)
divider(0, 1010, 1100)
rail(-12, 850, .8, -12, 900, .8)
kicker(0, 852)
car(-1, 880)
kicker(12, 868)
rail(12, 910, .8, 12, 960, .8)
rail(-1, 892, .8, -1, 932, .8)
pad('ramp', -4, 4, 938, 950, 0, { rise: [0, 2] })
pad('roof', -4, 4, 950, 990, 2)
rail(-3.4, 952, 2.7, -3.4, 988, 2.7)
rail(3.4, 952, 2.7, 3.4, 988, 2.7)
kicker(0, 982, 5, 6, 1.2, 2)
for (const [x, d] of [[-12, 960], [-10, 1000], [12, 1020], [6, 1060], [-3.5, 1050]]) car(x, d)
kicker(-12, 1024)
rail(-8, 1040, .8, -8, 1096, .8)
rail(8, 1030, .8, 13, 1090, .8)
kicker(8, 1104, 6, 7, 1.9)
kicker(-8, 1116, 6, 7, 1.9)

// 7. The chute to the pier: back-to-back kickers and two long rails.
rail(-10, 1160, .85, -10, 1300, .85)
rail(10, 1190, .85, 10, 1330, .85)
for (const d of [1172, 1230, 1288]) kicker(0, d, 7, 7, 1.8)
for (const [x, d] of [[-4.5, 1200], [4.5, 1255], [-4.5, 1300], [5, 1318]]) block('crate', x, d, 3.4, 1.2, .9)
kicker(0, 1348, 12, 10, 2.5)
ledge(-6, 1400, 30)
ledge(6, 1400, 30)

const cell = 20, grid = new Map()
for (const p of pads) {
  for (let i = Math.floor(p.d0 / cell); i <= Math.floor(p.d1 / cell); i++) {
    if (!grid.has(i)) grid.set(i, [])
    grid.get(i).push(p)
  }
}

// Height above the slope at a point, with the slope of whatever is there.
export function surface(x, d) {
  if (Math.abs(x) > halfWidth) return { h: 99, sx: 0, sd: 0, pad: null }
  let h = 0, sx = 0, sd = 0, top = null, pit = null
  for (const p of pits) if (d > p.d0 && d < p.d1 && x >= p.x0 && x <= p.x1) { pit = p; h = -p.depth }
  for (const p of grid.get(Math.floor(d / cell)) || []) {
    if (x < p.x0 || x > p.x1 || d < p.d0 || d > p.d1) continue
    let height = p.top, gx = 0, gd = 0
    if (p.rise) {
      const [a, b] = p.rise
      if (p.across) { gx = (b - a) / (p.x1 - p.x0); height = a + gx * (x - p.x0) }
      else { gd = (b - a) / (p.d1 - p.d0); height = a + gd * (d - p.d0) }
    }
    if (height > h || (pit && !top)) { h = height; sx = gx; sd = gd; top = p }
  }
  return { h, sx, sd, pad: top, pit: top ? null : pit }
}
