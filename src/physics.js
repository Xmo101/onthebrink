// The force model for skating: power in, drag and rolling loss out, gravity
// along whatever slope is under the wheels, and grip that limits how hard the
// skates can turn. Units are metres, seconds, kilograms, newtons and watts.
// The laws are real. The rider is tuned stunt-strong so speeds and airs are
// arcade sized. Sundown Grade runs on this, and other spots can adopt it.
export const physics = {
  gravity: 9.81,
  mass: 75,
  air: 1.2,              // air density, kg/m³
  // Drag area (Cd × frontal area, m²) for each posture.
  upright: .6, stride: .38, tuck: .26,
  rolling: .01,          // urethane on smooth asphalt
  pushForce: 520,        // most a stride delivers from a standstill, N
  cruisePower: 400,      // easy stride held without input, W
  cruiseSpeed: 9,        // above this the easy stride stops and the rider tucks
  sprintPower: 1000,     // holding accelerate
  burstPower: 1800,      // after landing a trick
  rushPower: 3000,       // during a Soul Rush
  brake: .5,             // T-stop deceleration, in g
  slide: .35,            // extra scrub when braking into a turn, in g
  carve: 1,              // sideways grip used for steering, in g
  jump: 5.2,             // take-off speed of a jump, m/s
  railFriction: .04,     // plastic on heavily waxed steel
  balance: .95,          // height of the body above a rail, m
  reflex: 4,             // strongest balance correction the rider makes, rad/s²
  fall: .6,              // lean that ends a grind, rad
  slam: 13,              // landing speed that no legs absorb, m/s
  wobble: 27,            // upright above this speed starts a speed wobble
  // The halfpipe.
  pipePower: 380,        // steady stride across the flat of the pipe, W
  legLimit: 3.4,         // load in g that stops the legs extending
  reflexPump: .55,       // how far the rider stays crouched without a timed pump
  crouched: .5, standing: 1, // height of the body above the skates, m
}

// Acceleration along the direction of travel for a rider on a surface.
// `slope` is rise per metre along the heading and `power` is in watts.
export function drive(speed, { power = 0, area = physics.tuck, slope = 0, rolling = physics.rolling, braking = 0, strong = true }) {
  const p = physics, steep = Math.hypot(1, slope)
  const thrust = power ? Math.min(strong ? p.pushForce : 200, power / Math.max(speed, .5)) / p.mass : 0
  const drag = .5 * p.air * area * speed * speed / p.mass
  return thrust - drag - p.gravity * slope / steep - (rolling + braking) * p.gravity / steep
}

// Fastest turn the grip allows at a speed, in radians per second.
export const turnRate = (speed, grip = physics.carve) => Math.min(2.8, grip * physics.gravity / Math.max(speed, .1))
