const PERIOD = 2400
// Key frames: [meters, warmth, night, lamps]. Smoothstep interpolation keeps the
// boundaries, including the 2400 -> 0 wrap, free of visible jumps.
const KEYS = [
  [0, 0, 0, 0],
  [900, 0, 0, 0],
  [1070, 1, .18, .82],
  [1200, .16, 1, 1],
  [2100, .16, 1, 1],
  [2260, .92, .42, .7],
  [2400, 0, 0, 0]
]

const smooth = value => value * value * (3 - 2 * value)

export function sampleLighting(meters, mode = 'auto') {
  if (mode === 'day') return { warmth: 0, night: 0, lamps: 0, cycle: ((meters % PERIOD) + PERIOD) % PERIOD }
  const cycle = ((meters % PERIOD) + PERIOD) % PERIOD
  let index = 0
  while (index < KEYS.length - 2 && cycle >= KEYS[index + 1][0]) index++
  const [from, warmthA, nightA, lampsA] = KEYS[index]
  const [to, warmthB, nightB, lampsB] = KEYS[index + 1]
  const t = smooth(Math.min(1, Math.max(0, (cycle - from) / (to - from))))
  return {
    warmth: warmthA + (warmthB - warmthA) * t,
    night: nightA + (nightB - nightA) * t,
    lamps: lampsA + (lampsB - lampsA) * t,
    cycle
  }
}
