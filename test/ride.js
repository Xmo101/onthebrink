// Ride the downhill along [distance, x] waypoints using only the rider's
// inputs, reacting twenty times a second.
export const street = [[0, 0], [150, 0], [280, 3.5], [330, 0], [425, 5], [740, 5], [770, 10], [806, 9], [1000, 8], [1100, 10], [1150, 0]]
export const rooftops = [[0, 0], [100, -12.5], [310, -11], [425, -9], [520, -9.5], [700, -10], [925, -15.5], [1010, -8], [1150, 0]]
export const quad = [[0, 0], [140, -3], [200, 3], [236, 0], [334, 3.5], [420, 0], [505, 6], [575, 10], [628, 6], [690, 13], [760, 10], [830, 12], [1000, 6]]

export function ride(run, line = street, tricks = true, watch) {
  const keys = new Set()
  while (!run.done && run.time < 200) {
    let target = 0
    for (const [d, x] of line) if (run.d >= d - 12) target = x
    const want = Math.max(-.6, Math.min(.6, (target - run.x) * .16))
    keys.clear()
    keys.add('push')
    if (!run.grind && Math.abs(want - run.angle) > .04) keys.add(want > run.angle ? 'right' : 'left')
    if (run.onRamp && !run.pump) run.action('jump')
    if (tricks && run.playerAir && run.trickTime <= .015 && run.airTricks.length < 2) {
      run.action(['spin', 'grab', 'flip'][run.airTricks.length])
    }
    for (let i = 0; i < 6; i++) run.step(1 / 120, keys)
    watch?.(run)
  }
  return run
}
