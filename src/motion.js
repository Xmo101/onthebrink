export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
export const approach = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
export const gravity = 18
export const balanceTime = 2.4
export const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
