// Rolling coastal road profile shared by physics, rendering, platforms, and
// obstacle placement. Distances are in game metres (1 m = 2.35 world units).
export const terrainStart = 18
export const terrainSpan = 38
export const terrainWaves = [
  { amplitude: 3.05, length: 42, phase: 0 },
  { amplitude: 1.65, length: 24, phase: 1.2 },
  { amplitude: 1.05, length: 74, phase: 2.3 }
]

const clamp01 = value => Math.min(1, Math.max(0, value))

function envelope(meters) {
  const part = clamp01((meters - terrainStart) / terrainSpan)
  return part * part * (3 - 2 * part)
}

function envelopeSlope(meters) {
  const part = clamp01((meters - terrainStart) / terrainSpan)
  if (part <= 0 || part >= 1) return 0
  return 6 * part * (1 - part) / terrainSpan
}

function baseHeight(meters) {
  let height = 0
  for (const wave of terrainWaves) {
    const angle = Math.PI * 2 * meters / wave.length + wave.phase
    height += wave.amplitude * (1 - Math.cos(angle)) * .5
  }
  return height
}

function baseSlope(meters) {
  let slope = 0
  for (const wave of terrainWaves) {
    const angle = Math.PI * 2 * meters / wave.length + wave.phase
    slope += wave.amplitude * Math.PI / wave.length * Math.sin(angle)
  }
  return slope
}

export function roadHeight(meters) {
  return envelope(meters) * baseHeight(meters)
}

export function roadSlope(meters) {
  return envelopeSlope(meters) * baseHeight(meters) + envelope(meters) * baseSlope(meters)
}

export function roadPitch(meters) {
  return Math.atan2(roadSlope(meters), 2.35)
}
