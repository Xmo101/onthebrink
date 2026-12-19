// Course coordinates are metres. Positive d points down the negative Z axis.
// Ramps are symmetrical so you can ride the same line in both directions.
export const halfWidth = 32, halfLength = 48, radius = 3
const straight = 0, across = Math.PI / 2
function feature(x, d, length, height, angle, width) {
  const item = { x, d, length, height, angle, width, sin: Math.sin(angle), cos: Math.cos(angle) }
  // Keep the triangular end faces rideable when crossing a ramp sideways.
  if (width) {
    item.base = width/2 + .9
    item.ridge = width/2 - .55
  }
  return item
}

export const parkRamps = [
  feature(0, -21, 10, 1.55, straight, 5),
  feature(0, 23, 11, 1.8, straight, 5),
  feature(-16, -5, 10, 1.65, across, 5),
  feature(16, 5, 10, 1.65, across, 5),
  feature(20, -30, 9, 1.4, -.48, 5),
  feature(-20, 30, 9, 1.4, -.48, 5),
  feature(-18, -27, 10, 1.9, .59, 6),
  feature(18, 27, 10, 1.9, .59, 6),
]

export const parkRails = [
  feature(0, 1, 22, .78, straight),
  feature(-8, -23, 18, .65, straight),
  feature(8, 23, 18, .65, straight),
  feature(9.5, -15, 15, .8, -.48),
  feature(-9.5, 15, 15, .8, -.48),
  feature(-23, 12, 15, .7, straight),
  feature(23, -12, 15, .7, straight),
  feature(0, -37, 22, .85, across),
  feature(0, 37, 22, .85, across),
  feature(-14, -15, 10, .72, across),
  feature(14, 15, 10, .72, across),
]

// A quarter circle meets the deck at each edge.
export function ground(x, d) {
  const inset = Math.min(halfWidth - Math.abs(x), halfLength - Math.abs(d))
  const s = Math.min(radius, Math.max(0, radius - inset))
  return radius - Math.sqrt(radius * radius - s * s)
}
