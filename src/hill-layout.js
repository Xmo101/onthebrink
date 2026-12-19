// Downhill courses: long descents with forks, rooftops, gaps and rail lines.
// x is across the hill and d is distance down it, both in metres. Heights are
// measured from the slope itself, so a flat pad is a ledge that follows the hill.
export const halfWidth = 18

// Build a course from its grade profile and a function that lays out the
// features. Every course gets its own pads, rails, pits and ground lookup.
function createCourse(stage, grades, build) {
  const pads = [], rails = [], pits = [], gaps = []
  const gradeAt = d => {
    let grade = grades[0][1]
    for (const [from, g] of grades) if (d >= from) grade = g
    return grade
  }
  const baseAt = d => {
    let y = 0
    for (let i = 0; i < grades.length; i++) {
      const [from, g] = grades[i], to = grades[i + 1]?.[0] ?? Infinity
      if (d <= from) break
      y -= g * (Math.min(d, to) - from)
    }
    return y
  }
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
  // A named gap pays out when the rider crosses it without touching the ground.
  const gap = (name, x0, x1, d0, d1, points = 400) => gaps.push({ name, x0, x1, d0, d1, points })
  const pit = (d0, d1, depth = 3.5, name = 'Canal Gap') => {
    pits.push({ x0: -halfWidth, x1: halfWidth, d0, d1, depth, exit: d1 + 5 })
    gap(name, -halfWidth, halfWidth, d0, d1, 600)
  }
  build({ pad, rail, kicker, lander, block, car, ledge, divider, pit, gap })

  const cell = 20, grid = new Map()
  for (const p of pads) {
    for (let i = Math.floor(p.d0 / cell); i <= Math.floor(p.d1 / cell); i++) {
      if (!grid.has(i)) grid.set(i, [])
      grid.get(i).push(p)
    }
  }
  // Height above the slope at a point, with the slope of whatever is there.
  const surface = (x, d) => {
    if (Math.abs(x) > halfWidth) return { h: 99, sx: 0, sd: 0, pad: null }
    let h = 0, sx = 0, sd = 0, top = null, hole = null
    for (const p of pits) if (d > p.d0 && d < p.d1 && x >= p.x0 && x <= p.x1) { hole = p; h = -p.depth }
    for (const p of grid.get(Math.floor(d / cell)) || []) {
      if (x < p.x0 || x > p.x1 || d < p.d0 || d > p.d1) continue
      let height = p.top, gx = 0, gd = 0
      if (p.rise) {
        const [a, b] = p.rise
        if (p.across) { gx = (b - a) / (p.x1 - p.x0); height = a + gx * (x - p.x0) }
        else { gd = (b - a) / (p.d1 - p.d0); height = a + gd * (d - p.d0) }
      }
      if (height > h || (hole && !top)) { h = height; sx = gx; sd = gd; top = p }
    }
    return { h, sx, sd, pad: top, pit: top ? null : hole }
  }
  return { stage, grades, pads, rails, pits, gaps, gradeAt, baseAt, surface, breaks: grades.map(g => g[0]) }
}

// Sundown Grade: the hill above Venice Beach, down to the pier.
export const sundown = createCourse({
  name: 'Sundown Grade', event: 'Sundown Descent', kind: 'Downhill', length: 1460, limit: 80, theme: 'beach',
  goal: 'Reach the pier in 80 seconds or less.',
  tip: 'Every fork has a fast line and a high-scoring one. Pump off the kickers and land tricks for speed.',
}, [[0, .05], [60, .11], [330, .2], [420, .1], [760, .04], [830, .13], [1150, .18], [1400, .03]],
({ pad, rail, kicker, lander, block, car, ledge, divider, pit, gap }) => {
  // 1. The drop-in: an easy rail on each side and a kicker down the middle.
  rail(-8, 26, .75, -8, 58, .75)
  rail(8, 46, .75, 8, 82, .75)
  kicker(0, 40, 6)
  ledge(0, 72, 30)
  kicker(-9, 96)
  car(-9, 105)
  car(-9, 111)
  gap('Car Hop', -11.5, -6.5, 102, 116)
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
  rail(-12, 264, 3.9, -12, 296, 3.9)
  // A rail off the last roof drops all the way back to the street.
  rail(-9, 286, 3.9, -9, 322, .9)
  gap('Roof Gap', -17, -8, 205, 214, 500)
  gap('Roof Gap', -17, -8, 252, 262, 500)
  lander(-12.5, 300, 9, 12, 3.2)
  for (const d of [209, 256]) block('crate', -12, d, 3, 2, .9)
  rail(0, 165, .8, 0, 225, .8)
  car(3, 188)
  car(-3, 208)
  kicker(-2.5, 236)
  car(-2.5, 246)
  car(-2.5, 252)
  gap('Car Hop', -5, 0, 242, 257)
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
  gap('Planter Gap', 2.5, 8.5, 337, 360, 500)
  block('planter', -5.5, 352, 4, 6, 1.2)
  block('planter', -5.5, 388, 4, 6, 1.2)
  kicker(-5.5, 372, 4, 6, 1.5)

  // 4. Second fork. Left is the truck yard, right is a chain of rails.
  divider(0, 440, 740)
  kicker(-9, 456, 4, 9, 2.8)
  block('truck', -9, 465, 2.8, 10, 2.8)
  rail(-9, 466, 3.5, -9, 474, 3.5)
  block('truck', -9, 488, 2.8, 10, 2.8)
  gap('Truck Gap', -10.4, -7.6, 475, 488, 600)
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
  pit(790, 804)
  // Or grind straight across the water.
  rail(-6, 780, .8, -6, 812, .8)
  rail(6, 780, .8, 6, 812, .8)
  pad('bridge', -2, 2, 789.5, 804.5, 0)
  kicker(-10, 779, 7, 9, 2)
  kicker(10, 779, 7, 9, 2)
  ledge(0, 810, 18)

  // 6. Staggered walls keep changing which lane is open.
  divider(-6, 860, 940)
  divider(6, 900, 1000)
  divider(0, 1040, 1100)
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
  lander(0, 1012, 8, 12, 2)
  gap('Deck Drop', -4, 4, 990, 1012, 500)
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
  car(0, 1184)
  car(0, 1190)
  gap('Car Hop', -3.5, 3.5, 1180, 1195)
  for (const [x, d] of [[-4.5, 1200], [4.5, 1255], [-4.5, 1300], [5, 1318]]) block('crate', x, d, 3.4, 1.2, .9)
  // The last gap: a channel before the pier. Clear it off the big kicker,
  // grind a rail across, or take a narrow bridge at either edge.
  kicker(0, 1348, 12, 10, 2.5)
  pit(1372, 1392, 3.5, 'Pier Gap')
  for (const x of [-10, 10]) rail(x, 1360, .85, x, 1398, .85)
  for (const x of [-15, 15]) pad('bridge', x - 1.5, x + 1.5, 1371.5, 1392.5, 0)
  ledge(-6, 1400, 30)
  ledge(6, 1400, 30)
})

export const hill = sundown.stage
export const { pads, rails, pits, surface, baseAt, gradeAt } = sundown

// Pacific High: a campus built down a hillside, from the front gate to the gym.
export const campus = createCourse({
  length: 1080, theme: 'school',
}, [[0, .06], [40, .2], [110, .09], [420, .18], [500, .1], [760, .04], [830, .14], [1040, .03]],
({ pad, rail, kicker, lander, block, car, ledge, divider, pit, gap }) => {
  const table = (x, d) => block('table', x, d, 2, 2.4, .8)
  const bus = (x, d) => block('bus', x, d, 2.8, 11, 2.8)

  // 1. The front steps: three handrails, a ledge and a gap over the planter.
  rail(-8, 12, .75, -8, 34, .75)
  for (const x of [-10, 0, 10]) rail(x, 44, .85, x, 106, .85)
  kicker(5.5, 37, 6, 7, 1.9)
  block('planter', 5.5, 52, 6, 14, 1.2)
  gap('Planter Gap', 2.5, 8.5, 44, 66, 500)
  ledge(-5, 60, 30, .6)

  // 2. The quad. Lockers split it into the covered walk, the planters and
  // the lunch court.
  divider(-6, 130, 260)
  divider(6, 150, 300)
  rail(-12, 135, .8, -12, 175, .8)
  rail(-15, 185, .8, -15, 225, .8)
  rail(-11, 235, .8, -14, 285, .8)
  for (const [x, d] of [[-9, 160], [-16, 205], [-10, 255]]) table(x, d)
  kicker(-13, 292)
  block('planter', 0, 150, 4, 8, 1.2)
  ledge(-3, 170, 26)
  ledge(3, 205, 26)
  kicker(0, 240)
  table(2.5, 262)
  table(-2.5, 275)
  rail(0, 285, .8, 0, 328, .8)
  for (const [x, d] of [[9, 165], [13, 180], [16, 165], [10, 200], [14.5, 215], [9, 235], [13, 250], [16.5, 240]]) table(x, d)
  kicker(12.5, 270)
  table(12.5, 279)
  table(12.5, 283)
  gap('Table Hop', 10, 15, 276, 286)
  ledge(16, 280, 30)

  // 3. The bus loop: a kicker onto the roofs, or weave between them.
  kicker(-9, 338, 4, 9, 2.8)
  bus(-9, 347)
  rail(-9, 348, 3.5, -9, 357, 3.5)
  bus(-9, 371)
  gap('Bus Gap', -10.4, -7.6, 358, 371, 600)
  lander(-9, 382, 2.8, 8, 2.8)
  kicker(8, 330)
  bus(9, 356)
  car(6, 372)
  block('planter', -1, 352, 4, 10, 1.2)
  ledge(3.5, 384, 30)
  rail(13, 345, .8, 13, 405, .8)

  // 4. The library stairs, the steepest pitch on campus.
  for (const x of [-11, 0, 11]) rail(x, 424, .85, x, 496, .85)
  kicker(-5.5, 420, 6, 7, 1.9)
  block('planter', -5.5, 434, 6, 14, 1.2)
  gap('Planter Gap', -8.5, -2.5, 427, 448, 500)
  block('planter', 5.5, 450, 4, 6, 1.2)
  kicker(5.5, 470, 4, 6, 1.5)

  // 5. The breezeway fork. Left runs under the bleachers, right is a rail chain.
  divider(0, 520, 740)
  pad('bank', -18, -13, 520, 740, 0, { rise: [2.2, 0], across: true })
  rail(-17.5, 530, 2.4, -17.5, 700, 2.4)
  kicker(-8, 560)
  kicker(-6, 640)
  for (const [x, d] of [[-9.6, 600], [-4, 585], [-8, 690]]) table(x, d)
  rail(-5, 660, .8, -5, 718, .8)
  kicker(-9, 722, 6, 7, 1.9)
  rail(6, 528, .8, 6, 568, .8)
  rail(10, 580, .8, 10, 620, .8)
  rail(6, 632, .8, 10, 680, .8)
  rail(13, 692, .8, 13, 738, .8)
  for (const [x, d] of [[14, 550], [4, 600], [15, 640]]) table(x, d)
  kicker(4.5, 700)

  // 6. The pool. Take the diving boards or clear it off a kicker.
  pit(790, 804, 3, 'Pool Gap')
  rail(-6, 780, .8, -6, 812, .8)
  rail(6, 780, .8, 6, 812, .8)
  pad('bridge', -2, 2, 789.5, 804.5, 0)
  kicker(-10, 779, 7, 9, 2)
  kicker(10, 779, 7, 9, 2)

  // 7. Across the field to the gym doors.
  divider(-6, 850, 930)
  divider(6, 890, 980)
  rail(-12, 845, .8, -12, 895, .8)
  rail(0, 870, .8, 0, 920, .8)
  rail(12, 905, .8, 12, 960, .8)
  kicker(0, 848)
  kicker(12, 870)
  kicker(-12, 940)
  kicker(0, 960, 7, 7, 1.8)
  table(-15.5, 975)
  table(6.5, 1000)
  kicker(0, 1005, 10, 9, 2.3)
  ledge(-6, 1040, 24)
  ledge(6, 1040, 24)
})
// [metres down the course, red helmet's line, gold helmet's line]. Both
// lines stay clear of anything solid and ride the kickers in their way.
campus.lines = [
  [0, -3.2, 3.2], [40, -2.5, 1.5], [110, -2.5, 1.5], [135, -13, 11.5], [300, -13, 11.5],
  [330, -13.5, 14.5], [420, -14.5, 14.5], [505, -14.5, 14.5], [530, -11.7, 8], [700, -11.7, 8],
  [760, -10, 10], [830, -10, 10], [850, -11, 12], [1000, -11, 12], [1040, -3, 3],
]
