import { axle, radius, crank } from './bike.js'
import { roadHeight, roadSlope } from './terrain.js'

export const units = 2.35
export const laneWidth = 3.6
export const laneChangeTime = .24
export const lanes = [-1, 0, 1]
export const bikeHalfWidth = .42

export const POWERUPS = {
  shield: { id: 'shield', name: '海星护盾', short: '护盾', color: '#25c8f0', hex: 0x25c8f0, duration: 0, note: '抵挡一次碰撞' },
  magnet: { id: 'magnet', name: '金币磁铁', short: '磁铁', color: '#df4cf7', hex: 0xdf4cf7, duration: 10, note: '自动吸附三道金币' },
  boost: { id: 'boost', name: '顺风冲刺', short: '冲刺', color: '#ff7326', hex: 0xff7326, duration: 4.5, note: '高速无敌冲刺' },
  double: { id: 'double', name: '双倍金币', short: '双倍', color: '#ffc229', hex: 0xffc229, duration: 12, note: '金币收益翻倍' },
  jump: { id: 'jump', name: '超级弹簧', short: '弹跳', color: '#27d67b', hex: 0x27d67b, duration: 10, note: '跳跃高度大幅提升' }
}
export const POWERUP_LIST = Object.values(POWERUPS)

export const obstacles = [
  // Jumpable ground obstacles (support speed-safe random longitudinal repeats/length)
  { kind: 'board', height: .32, length: .45, halfWidth: 1.75, unlock: 0, maxRepeat: 2 },
  { kind: 'buoy', height: .49, length: .61, halfWidth: 1.87, unlock: 25, maxRepeat: 2 },
  { kind: 'barrier', height: .76, length: .4, halfWidth: 1.71, unlock: 40, maxRepeat: 2 },
  { kind: 'cooler', height: .65, length: .74, halfWidth: 1.5, unlock: 60, maxRepeat: 2 },
  { kind: 'box', height: .72, length: .69, halfWidth: 1.13, unlock: 80, maxRepeat: 2 },
  { kind: 'cone', height: .81, length: .57, halfWidth: 1.65, unlock: 100, maxRepeat: 2 },
  { kind: 'tire', height: .39, length: 1.07, halfWidth: 1.55, unlock: 120, maxRepeat: 2 },
  { kind: 'drum', height: .74, length: .74, halfWidth: 1.5, unlock: 140, maxRepeat: 2 },
  { kind: 'log', height: .62, length: .62, halfWidth: 1.75, unlock: 165, maxRepeat: 2 },
  // Overhead slide-under obstacles
  { kind: 'gate', height: .42, length: .36, halfWidth: 1.72, unlock: 12, overhead: true },
  { kind: 'limbo', height: .34, length: .36, halfWidth: 1.68, unlock: 45, overhead: true },
  { kind: 'canopy', height: .44, length: 1.45, halfWidth: 1.74, unlock: 70, overhead: true, segmentLength: 1.45, minSegments: 1, maxSegments: 3 },
  // Full-lane solid blockers (MUST change lane; variable styles and random lengths)
  { kind: 'pedestrian', height: 2.8, length: 1.05, halfWidth: 1.58, unlock: 24, solid: true, underDeckSafe: true },
  { kind: 'fence', height: 3.6, length: 2.35, halfWidth: 1.68, unlock: 48, solid: true, segmentLength: 2.35, minSegments: 1, maxSegments: 4 },
  { kind: 'van', height: 4.3, length: 6.2, halfWidth: 1.56, unlock: 75, solid: true, minLength: 5.2, maxLength: 10.6 },
  { kind: 'tower', height: 5.2, length: 2.2, halfWidth: 1.58, unlock: 105, solid: true }
]

export const duration = .92
export const slideDuration = 1
export const groundCoinHeight = .74
export const flightMinSpeed = 25
export const flightLift = .48
export const flightMaxVelocity = 12.5
export const flightGravity = 31
export const deckHeight = 3.55
export const rampHeight = 2.55

const helicopterBarTop = 3.55
const superJumpScale = 1.46
const boostMultiplier = 1.35
const landDuration = .24
const coyoteLimit = .11

const smooth = value => {
  const part = Math.min(1, Math.max(0, value))
  return part * part * (3 - 2 * part)
}

// Piecewise C1-continuous fast-ramping speed curve (km/h), unbounded:
// 0..60s: 22 -> 55 km/h (+0.55/s)
// 60..180s: 55 -> 103 km/h (+0.40/s)
// 180s+: +0.30/s unbounded
const startSpeedKmh = 22
const accelStage1 = .55
const accelStage2 = .40
const accelStage3 = .30
const freeAcceleration = .35

export function speedAt(seconds) {
  const t = Math.max(0, seconds)
  if (t <= 60) return startSpeedKmh + accelStage1 * t
  if (t <= 180) return startSpeedKmh + accelStage1 * 60 + accelStage2 * (t - 60)
  return startSpeedKmh + accelStage1 * 60 + accelStage2 * 120 + accelStage3 * (t - 180)
}

export function raceDistance(seconds) {
  const t = Math.max(0, seconds)
  const t1 = Math.min(t, 60)
  let meters = (startSpeedKmh + .5 * accelStage1 * t1) * t1 / 3.6
  if (t > 60) {
    const t2 = Math.min(t - 60, 120)
    const v1 = startSpeedKmh + accelStage1 * 60
    meters += (v1 + .5 * accelStage2 * t2) * t2 / 3.6
  }
  if (t > 180) {
    const t3 = t - 180
    const v2 = startSpeedKmh + accelStage1 * 60 + accelStage2 * 120
    meters += (v2 + .5 * accelStage3 * t3) * t3 / 3.6
  }
  return meters
}

function arc(time, start, end) {
  const part = (time - start) / (end - start)
  return Math.max(0, 4 * part * (1 - part))
}

// Snappy 4-stage BMX bunny-hop pose:
// 0..0.09s crisp preload -> 0.025s instant front wheelie -> 0.095s rear pop ->
// smooth apex tuck -> 0.81..0.92s soft landing settle.
export function pose(time, scale = 1) {
  const rear = 1.58 * scale * arc(time, .095, .82)
  const front = 1.58 * scale * arc(time, .025, .845)
  const angle = Math.asin(Math.max(-.92, Math.min(.92, (front - rear) / (2 * axle))))
  const preload = arc(time, 0, .095)
  const pull = arc(time, .03, .31)
  const tuck = arc(time, .24, .74)
  const land = arc(time, .81, duration)
  return {
    rear, front, angle,
    height: (front + rear) / 2 + radius * (1 - Math.cos(angle)),
    crouch: -.16 * preload + .24 * pull + .095 * tuck - .17 * land,
    shift: -.15 * pull + .175 * tuck + .08 * land,
    lean: -.11 * preload + .10 * pull - .105 * tuck - .11 * land,
    lock: smooth(time / .11) * smooth((duration - time) / .13),
    land
  }
}

export function slidePose(time) {
  const t = Math.max(0, Math.min(slideDuration, time))
  const enter = smooth(t / .2)
  const exit = smooth((slideDuration - t) / .26)
  const amount = Math.min(enter, exit)
  return {
    amount,
    roll: 0,
    lift: 0,
    lateral: 0,
    yaw: 0,
    lead: 0,
    bikeYaw: 0,
    bikeRoll: 0,
    tuck: amount
  }
}

// Exact height & slope of an elevated deck or launch ramp at logical meters.
export function platformSurface(platform, meters) {
  if (meters < platform.startAt || meters > platform.endAt) return null
  const road = roadHeight(meters)
  const rSlope = roadSlope(meters)
  if (meters <= platform.startAt + platform.rampLen) {
    const t = Math.max(0, Math.min(1, (meters - platform.startAt) / platform.rampLen))
    const s = t * t * (3 - 2 * t)
    const ds = 6 * t * (1 - t) / platform.rampLen
    return {
      y: road + platform.height * s,
      slope: rSlope + platform.height * ds,
      onRamp: true,
      elevation: platform.height * s
    }
  }
  return {
    y: road + platform.height,
    slope: rSlope,
    onRamp: false,
    elevation: platform.height
  }
}

function hits(obstacle, gap, jump, air = 0) {
  const cosine = Math.cos(jump.angle), sine = Math.sin(jump.angle)
  for (const side of [-1, 1]) {
    const center = side * axle * cosine - radius * sine
    const clearance = side > 0 ? jump.front : jump.rear
    const horizontal = Math.max(0, Math.abs(gap - center) - obstacle.length / 2)
    const vertical = Math.max(0, radius + air + clearance - obstacle.height)
    if (horizontal ** 2 + vertical ** 2 < (radius - .055) ** 2) return true
  }
  const chainring = crank[0] * cosine - crank[1] * sine
  const bottom = air + jump.height + crank[1] * cosine + crank[0] * sine - .235
  return Math.abs(gap - chainring) < obstacle.length / 2 + .139 && bottom < obstacle.height - .035
}

function reactionAt(meters) {
  const d = Math.min(1, meters / 650)
  return .33 - .08 * d // 0.33s -> 0.25s
}

function actionGapAt(meters) {
  const d = Math.min(1, meters / 650)
  return 1.16 - .08 * d // 1.16s -> 1.08s (clean margin above 1.0s slide & 0.92s jump even at 30 FPS)
}

function laneSteps(seconds, reaction = .31) {
  return Math.max(0, Math.floor((seconds - reaction) / laneChangeTime + 1e-9))
}

function reachableLanes(states, seconds, reaction = .31) {
  const steps = laneSteps(seconds, reaction)
  const reachable = new Set()
  for (const lane of lanes) {
    if (states[lane + 1] === null) continue
    for (const candidate of lanes) {
      if (Math.abs(candidate - lane) <= steps) reachable.add(candidate)
    }
  }
  return reachable
}

function rollObstacle(template, speedMs, at, lane) {
  const variant = Math.floor(Math.random() * 4)
  if (template.kind === 'pedestrian') {
    const crowd = 1 + Math.floor(Math.random() * 3)
    const length = crowd === 1 ? .95 : crowd === 2 ? 1.25 : 1.55
    return { ...template, lane, length, segments: crowd, variant, smashed: false, smashTime: 0 }
  }
  if (template.kind === 'fence') {
    const cap = at < 130 ? 2 : at < 260 ? 3 : template.maxSegments
    const segments = template.minSegments + Math.floor(Math.random() * (cap - template.minSegments + 1))
    return { ...template, lane, length: segments * template.segmentLength, segments, variant, smashed: false, smashTime: 0 }
  }
  if (template.kind === 'van') {
    const maxLen = at < 150 ? 7.4 : template.maxLength
    const length = +(template.minLength + Math.random() * (maxLen - template.minLength)).toFixed(2)
    return { ...template, lane, length, segments: 1, variant: variant % 3, smashed: false, smashTime: 0 }
  }
  if (template.kind === 'tower') {
    const length = +(2.0 + Math.random() * .6).toFixed(2)
    return { ...template, lane, length, segments: 1, variant, smashed: false, smashTime: 0 }
  }
  if (template.kind === 'canopy') {
    const safeLen = Math.max(template.segmentLength, speedMs * .54 * units - 3.68)
    const maxSeg = Math.max(1, Math.min(template.maxSegments, Math.floor(safeLen / template.segmentLength)))
    const segments = 1 + Math.floor(Math.random() * maxSeg)
    return { ...template, lane, length: +(segments * template.segmentLength).toFixed(2), segments, variant, smashed: false, smashTime: 0 }
  }
  if (template.overhead) {
    return { ...template, lane, segments: 1, variant, smashed: false, smashTime: 0 }
  }
  let segments = 1
  let length = template.length
  const maxSafeJumpLen = speedMs * .28 * units - 2.05
  if (template.maxRepeat > 1 && at >= 45 && template.length * 2.15 <= maxSafeJumpLen && Math.random() < .42) {
    segments = 2
    length = +(template.length * 2.15).toFixed(2)
  } else if (at >= 30) {
    const jitter = .94 + Math.random() * .24
    length = +(Math.min(template.length * jitter, Math.max(template.length, maxSafeJumpLen))).toFixed(2)
  }
  return { ...template, lane, length, segments, variant, smashed: false, smashTime: 0 }
}

function chooseKind(at, excluded, { allowSolid = true, forceSolid = false, underDeck = false, slideBias = .32 } = {}) {
  const available = obstacles.filter(item => {
    if (item.unlock > at) return false
    if (!allowSolid && item.solid) return false
    // Under an elevated deck, avoid tall obstacles/overhead bars that poke through the deck floor
    if (underDeck && (item.overhead || (item.solid && !item.underDeckSafe))) return false
    return true
  })
  const solids = available.filter(item => item.solid)
  const low = available.filter(item => item.overhead)
  const ground = available.filter(item => !item.overhead && !item.solid)

  let pool
  if (forceSolid && solids.length) {
    pool = solids
  } else if (allowSolid && solids.length && Math.random() < Math.min(.46, .24 + at / 1100)) {
    pool = solids
  } else if (Math.random() < slideBias && low.length) {
    pool = low
  } else {
    pool = ground.length ? ground : available
  }

  let choices = pool.filter(item => !excluded.has(item.kind))
  if (!choices.length) choices = available.filter(item => !excluded.has(item.kind))
  if (!choices.length) choices = pool.length ? pool : available
  return choices[Math.floor(Math.random() * choices.length)]
}

function coinId(groupId, prefix, index) {
  return `${groupId}-${prefix}${index}`
}

export class Ride {
  constructor() {
    this.reset('free')
  }

  reset(mode, transition = 0) {
    this.entrySpeed = transition ? this.speed : startSpeedKmh
    this.transition = transition
    this.remaining = transition
    this.mode = mode
    this.elapsed = 0
    this.meters = 0
    this.grounded = true
    this.onDeck = false
    this.onRamp = false
    this.activePlatform = null
    this.coyoteTime = 0
    this.flyTime = 0
    this.flyVelocity = 0
    this.flyY = 0
    this.lastLandingMeters = -Infinity
    this.lastLaunchMeters = -Infinity
    this.terrainY = 0
    this.terrainAir = 0
    this.terrainPitch = 0
    this.roadY = roadHeight(0)
    this.prevSlope = roadSlope(0)

    // Refined jump / dive / landing suspension flow
    this.diving = false
    this.landTimer = landDuration
    this.landStrength = 0
    this.landSquash = 0
    this.lastLandImpact = 0
    this.landSeq = 0
    this.diveSeq = 0
    this.rampSeq = 0

    this.cleared = 0
    this.perfect = 0
    this.streak = 0
    this.lastPerfect = false
    this.lastClear = ''
    this.rainbow = 0
    this.flash = 0
    this.bypass = 0
    this.coinFlash = 0
    this.coins = 0
    this.takeoff = -1
    this.takeoffMeters = 0
    this.takeoffSpeed = startSpeedKmh / 3.6
    this.jumpBoosted = false
    this.paused = false
    this.crash = 0
    this.groupSeq = 0
    this.platformSeq = 0
    this.burstLeft = 0
    this.nextPlatformAt = 48
    this.runId = mode === 'race' ? this.createRunId() : null
    this.lane = 0
    this.targetLane = 0
    this.fromLane = 0
    this.toLane = 0
    this.laneElapsed = laneChangeTime
    this.queuedLane = 0
    this.lateralZ = 0
    this.slideTime = slideDuration
    this.slideStart = -1
    this.bufferedSlide = false
    this.bufferedJump = false

    // Power-up state
    this.powerups = { shield: false, magnet: 0, boost: 0, double: 0, jump: 0 }
    this.invincible = 0
    this.shieldBreakFlash = 0
    this.powerupSeq = 0
    this.lastPowerup = null
    this.shieldBreakSeq = 0
    this.smashSeq = 0
    this.superClearSeq = 0
    this.nextPowerupIn = 2

    if (!transition) {
      this.travel = 0
      this.airTime = duration
      this.jump = pose(duration)
      this.phase = .52
      this.dust = 1
    }
    this.buffered = false
    this.queue = []
    this.platforms = []
    if (mode === 'race') {
      const origin = { at: 0, headAt: 0, tailAt: 0, arrival: 0, headArrival: 0, tailArrival: 0, blocks: [], safe: [null, -1e9, null] }
      const blocks = [rollObstacle(obstacles[0], startSpeedKmh / 3.6, 0, 0)]
      blocks[0].length = obstacles[0].length
      blocks[0].segments = 1
      this.queue.push(this.makeGroup(blocks, 3.8, origin, false))
      const low = obstacles.find(item => item.kind === 'gate')
      if (low) this.queue.push(this.makeGroup([rollObstacle(low, speedAt(6.9) / 3.6, 25, 0)], 6.9, this.queue.at(-1), false))
    }
    this.fill()
  }

  createRunId() {
    const uuid = globalThis.crypto?.randomUUID?.()
    if (uuid) return uuid
    return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }

  deckAt(meters, lane) {
    for (const p of this.platforms) {
      if (meters >= p.startAt - 2 && meters <= p.endAt + 2 && p.lanes.includes(lane)) return p
    }
    return null
  }

  maybeSpawnPlatform(nearMeters, preferredLanes) {
    if (nearMeters < this.nextPlatformAt) return
    const lastPlat = this.platforms.at(-1)
    if (lastPlat && nearMeters < lastPlat.endAt + 14) return

    const isDeck = Math.random() < .68
    const startAt = nearMeters + 3 + Math.random() * 4
    let pLanes
    if (isDeck && Math.random() < .52) {
      // 2-lane elevated coastal boardwalk / container deck
      pLanes = Math.random() < .5 ? [-1, 0] : [0, 1]
    } else {
      const pool = preferredLanes.length ? preferredLanes : lanes
      pLanes = [pool[Math.floor(Math.random() * pool.length)]]
    }
    const rampLen = isDeck ? 6.5 : 5.2 + Math.random() * 1.8
    const flatLen = isDeck ? 15 + Math.random() * 17 : 0
    const platform = {
      id: `p${this.platformSeq++}`,
      kind: isDeck ? 'deck' : 'ramp',
      lanes: pLanes,
      startAt,
      rampLen,
      flatLen,
      endAt: startAt + rampLen + flatLen,
      height: isDeck ? deckHeight : rampHeight,
      variant: Math.floor(Math.random() * 2)
    }
    this.platforms.push(platform)
    this.nextPlatformAt = platform.endAt + 22 + Math.random() * 26
  }

  fill() {
    if (this.mode !== 'race') return
    const lookaheadMeters = Math.max(95, this.speed / 3.6 * 8.5)
    while (this.queue.at(-1).at < this.meters + lookaheadMeters) {
      this.queue.push(this.nextGroup(this.queue.at(-1)))
    }
  }

  statesAfter(previous, headArrival, arrival, blocks, atMeters) {
    const clearSeconds = Math.max(0, headArrival - previous.tailArrival)
    const reaction = reactionAt(atMeters)
    const gapReq = actionGapAt(atMeters)
    const steps = laneSteps(clearSeconds, reaction)
    const actionAt = headArrival - .45
    const next = [null, null, null]
    for (const lane of lanes) {
      const block = blocks.find(item => item.lane === lane)
      if (block?.solid) {
        next[lane + 1] = null
        continue
      }
      let best = null
      for (const previousLane of lanes) {
        const last = previous.safe[previousLane + 1]
        if (last === null || last === undefined) continue
        if (Math.abs(lane - previousLane) > steps) continue
        let candidate = last
        if (block) {
          if (actionAt - last < gapReq - 1e-9) continue
          candidate = Math.max(actionAt, arrival - .45)
        }
        if (best === null || candidate < best) best = candidate
      }
      next[lane + 1] = best
    }
    return next
  }

  choosePowerupKind(at) {
    const weights = {
      shield: this.powerups.shield ? .35 : (at < 90 ? 1.5 : 1.05),
      magnet: at < 90 ? 1.6 : 1.15,
      boost: at < 60 ? .55 : 1.0,
      double: 1.05,
      jump: 1.05
    }
    const entries = Object.entries(weights)
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
    let pick = Math.random() * total
    for (const [kind, weight] of entries) {
      pick -= weight
      if (pick <= 0) return kind
    }
    return 'magnet'
  }

  makePowerup(groupId, blocks, open, at) {
    if (this.nextPowerupIn > 0) {
      this.nextPowerupIn--
      return null
    }
    this.nextPowerupIn = 2 + Math.floor(Math.random() * 3)
    const kind = this.choosePowerupKind(at)

    // Bonus: place power-up on top of an overlapping elevated deck 50% of the time!
    for (const lane of lanes) {
      const deck = this.deckAt(at, lane)
      if (deck && deck.kind === 'deck' && at > deck.startAt + deck.rampLen && at < deck.endAt - 2 && Math.random() < .55) {
        return {
          id: `${groupId}-p`,
          kind,
          lane,
          offsetMeters: 0,
          height: deck.height + 1.15,
          collected: false
        }
      }
    }

    if (open.length) {
      const lane = open[Math.floor(Math.random() * open.length)]
      return {
        id: `${groupId}-p`,
        kind,
        lane,
        offsetMeters: Math.random() * 1.2 - .6,
        height: 1.15,
        collected: false
      }
    }
    const jumpable = blocks.filter(b => !b.solid && !b.overhead)
    if (jumpable.length) {
      const block = jumpable[Math.floor(Math.random() * jumpable.length)]
      return {
        id: `${groupId}-p`,
        kind,
        lane: block.lane,
        offsetMeters: 0,
        height: 1.65 + pose(.45).height,
        collected: false
      }
    }
    return null
  }

  makeGroup(blocks, arrival, previous, allowPowerup = true, explicitAt = null) {
    const id = `g${this.groupSeq++}`
    const speedMs = speedAt(arrival) / 3.6
    const maxHalfLenMeters = blocks.length ? Math.max(...blocks.map(b => b.length / 2 / units)) : 0
    const at = explicitAt !== null ? explicitAt : raceDistance(arrival)
    const headAt = at - maxHalfLenMeters
    const tailAt = at + maxHalfLenMeters
    const headArrival = arrival - maxHalfLenMeters / speedMs
    const tailArrival = arrival + maxHalfLenMeters / speedMs
    const open = lanes.filter(lane => !blocks.some(block => block.lane === lane))
    const safe = this.statesAfter(previous, headArrival, arrival, blocks, at)
    const reachableOpen = open.filter(lane => safe[lane + 1] !== null)
    const powerup = allowPowerup ? this.makePowerup(id, blocks, reachableOpen.length ? reachableOpen : open, at) : null
    const coins = this.makeCoins(id, blocks, reachableOpen.length ? reachableOpen : open, arrival, at, powerup)
    return {
      id, at, headAt, tailAt, arrival, headArrival, tailArrival, blocks,
      openLanes: open,
      safe,
      coins,
      powerup,
      cleared: false
    }
  }

  makeCoins(id, blocks, open, arrival, at, powerup) {
    const coins = []
    const speed = speedAt(arrival) / 3.6

    // Upper-deck sky coin strings whenever an elevated deck overlaps this group
    for (const lane of lanes) {
      const plat = this.deckAt(at, lane)
      if (!plat) continue
      const surf = platformSurface(plat, at)
      if (!surf || surf.elevation < 1.2) continue
      const count = 4
      for (let i = 0; i < count; i++) {
        const offsetMeters = (i - 1.5) * .9
        const sample = platformSurface(plat, at + offsetMeters)
        if (!sample) continue
        if (powerup && powerup.lane === lane && Math.abs(offsetMeters - powerup.offsetMeters) < .8) continue
        coins.push({
          id: coinId(id, `u${lane + 1}_`, i),
          lane,
          offsetMeters,
          height: sample.elevation + groundCoinHeight + (plat.kind === 'ramp' ? .45 : 0),
          collected: false,
          pull: 0
        })
      }
    }

    if (open.length) {
      const preferred = open.filter(lane => !powerup || powerup.lane !== lane)
      const lane = (preferred.length ? preferred : open)[Math.floor(Math.random() * (preferred.length ? preferred : open).length)]
      const count = 3 + Math.floor(Math.random() * 3)
      const spacing = .68
      const span = (count - 1) * spacing
      const start = -span / 2 - .2 + (Math.random() * .4 - .2)
      for (let index = 0; index < count; index++) {
        const offsetMeters = start + index * spacing
        if (powerup && powerup.lane === lane && Math.abs(offsetMeters - powerup.offsetMeters) < .8) continue
        coins.push({
          id: coinId(id, 'g', index),
          lane,
          offsetMeters,
          height: groundCoinHeight,
          collected: false,
          pull: 0
        })
      }
    }
    const actionable = blocks.filter(block => !block.solid)
    if (actionable.length) {
      const block = actionable[Math.floor(Math.random() * actionable.length)]
      if (block.overhead) {
        const count = block.length > 2.2 ? 6 : 5
        const step = Math.max(.34, (block.length / units) / count)
        for (let index = 0; index < count; index++) {
          coins.push({
            id: coinId(id, 's', index),
            lane: block.lane,
            offsetMeters: (index - (count - 1) / 2) * step,
            height: groundCoinHeight,
            collected: false,
            pull: 0
          })
        }
      } else {
        const times = [.18, .31, .44, .57, .70]
        for (let index = 0; index < times.length; index++) {
          const time = times[index]
          const offsetMeters = (time - .44) * speed
          if (powerup && powerup.lane === block.lane && Math.abs(offsetMeters - powerup.offsetMeters) < .7) continue
          coins.push({
            id: coinId(id, 'a', index),
            lane: block.lane,
            offsetMeters,
            height: 1.55 + pose(time).height,
            collected: false,
            pull: 0
          })
        }
      }
    }
    return coins
  }

  pickPacingGap(difficulty) {
    // 3-tier randomized pacing: tight bursts, varied mid-range, occasional wide stretch
    if (this.burstLeft > 0) {
      this.burstLeft--
      return { mode: 'burst', seconds: .60 - .04 * difficulty + Math.random() * .24 }
    }
    const burstChance = .16 + .28 * difficulty
    const stretchChance = .17
    const roll = Math.random()
    if (roll < burstChance) {
      this.burstLeft = 1 + Math.floor(Math.random() * 2) // 2-3 rapid rows
      return { mode: 'burst', seconds: .60 - .04 * difficulty + Math.random() * .25 }
    }
    if (roll < burstChance + stretchChance) {
      return { mode: 'stretch', seconds: 1.42 + Math.random() * .66 }
    }
    return { mode: 'varied', seconds: .82 - .06 * difficulty + Math.random() * .62 }
  }

  nextGroup(previous) {
    const difficulty = Math.min(1, previous.tailAt / 700)
    const pacing = this.pickPacingGap(difficulty)
    const clearSeconds = pacing.seconds
    const headArrival = previous.tailArrival + clearSeconds
    const avgSpeedMs = (speedAt(previous.tailArrival) + speedAt(headArrival)) / 2 / 3.6
    const speedMs = speedAt(headArrival) / 3.6
    const headAt = previous.tailAt + clearSeconds * avgSpeedMs
    const atEstimate = headAt
    const reaction = reactionAt(atEstimate)
    const reachable = reachableLanes(previous.safe, clearSeconds, reaction)

    // Spawn elevated decks or launch ramps periodically (especially on stretch or varied openings)
    if (atEstimate >= this.nextPlatformAt) {
      const pref = lanes.filter(l => reachable.has(l))
      this.maybeSpawnPlatform(previous.tailAt + 2, pref)
    }

    const tripleChance = atEstimate < 90 ? 0 : Math.min(.52, .12 + (atEstimate - 90) / 900)
    const twoChance = atEstimate < 30 ? 0 : Math.min(.86, .38 + (atEstimate - 30) / 620)
    const count = Math.random() < tripleChance ? 3 : Math.random() < twoChance ? 2 : 1
    const usedKinds = new Set(previous.blocks.map(block => block.kind))
    const counts = [count, 2, 1].filter((value, index, array) => value <= count && array.indexOf(value) === index)

    let blocks = null
    let chosenArrival = headArrival
    for (const candidateCount of counts) {
      for (let attempt = 0; attempt < 10 && !blocks; attempt++) {
        let blocked
        if (candidateCount === 3) {
          blocked = [...lanes]
        } else if (candidateCount === 2) {
          const openChoices = lanes.filter(lane => reachable.has(lane))
          const pool = openChoices.length ? openChoices : lanes
          const openLane = pool[Math.floor(Math.random() * pool.length)]
          blocked = lanes.filter(lane => lane !== openLane)
        } else {
          const candidates = lanes.filter(lane => lanes.some(open => open !== lane && reachable.has(open)))
          const pool = candidates.length ? candidates : lanes
          blocked = [pool[Math.floor(Math.random() * pool.length)]]
        }

        // Avoid blocking the entry ramp mouth of a platform so the player can climb up smoothly!
        blocked = blocked.filter(lane => {
          const p = this.deckAt(atEstimate, lane)
          return !(p && atEstimate >= p.startAt - 2 && atEstimate <= p.startAt + p.rampLen + 2)
        })
        if (!blocked.length) continue

        const used = new Set(usedKinds)
        let solidCount = 0
        const maxSolids = blocked.length === 3 ? 1 : blocked.length
        const wantSolidWave = blocked.length <= 2 && atEstimate >= 24 && Math.random() < Math.min(.54, .28 + atEstimate / 1100)

        const candidate = blocked.map((lane, idx) => {
          const underDeck = !!this.deckAt(atEstimate, lane)
          const allowSolid = solidCount < maxSolids
          const forceSolid = wantSolidWave && allowSolid && !underDeck && (idx === 0 || Math.random() < .62)
          const template = chooseKind(atEstimate, used, { allowSolid, forceSolid, underDeck })
          if (template.solid) solidCount++
          used.add(template.kind)
          return rollObstacle(template, speedMs, atEstimate, lane)
        })

        if (candidate.every(item => item.solid) && candidate.length >= 3) continue
        const openLanes = lanes.filter(lane => !candidate.some(b => b.lane === lane))
        if (solidCount >= 2 && !openLanes.some(lane => reachable.has(lane))) continue

        const maxHalfLenMeters = Math.max(...candidate.map(b => b.length / 2 / units))
        const arrival = headArrival + maxHalfLenMeters / speedMs
        const nextSafe = this.statesAfter(previous, headArrival, arrival, candidate, atEstimate)
        if (nextSafe.some(value => value !== null)) {
          blocks = candidate
          chosenArrival = arrival
        }
      }
      if (blocks) break
    }

    if (!blocks) {
      const safeLane = lanes.find(lane => reachable.has(lane)) ?? 0
      const blockedLane = lanes.find(lane => lane !== safeLane) ?? safeLane
      const underDeck = !!this.deckAt(atEstimate, blockedLane)
      const fallback = rollObstacle(chooseKind(atEstimate, new Set(), { allowSolid: false, underDeck }), speedMs, atEstimate, blockedLane)
      blocks = [fallback]
      chosenArrival = headArrival + fallback.length / 2 / units / speedMs
    }

    const maxHalfLenMeters = Math.max(...blocks.map(b => b.length / 2 / units))
    return this.makeGroup(blocks, chosenArrival, previous, true, headAt + maxHalfLenMeters)
  }

  get blend() {
    return this.remaining ? smooth(1 - this.remaining / this.transition) : 1
  }

  get baseSpeed() {
    if (this.mode === 'free') return this.entrySpeed + freeAcceleration * this.elapsed
    if (this.remaining) return this.entrySpeed + (startSpeedKmh - this.entrySpeed) * this.blend
    return speedAt(this.elapsed)
  }

  get speed() {
    const base = this.baseSpeed
    if (this.mode !== 'race' || this.remaining) return base
    const boostFactor = this.powerups.boost > 0
      ? 1 + (boostMultiplier - 1) * smooth(Math.min(1, this.powerups.boost / .65))
      : 1
    return base * boostFactor
  }

  setFreeSpeed(speed) {
    this.entrySpeed = speed
    this.elapsed = 0
  }

  get upcoming() {
    return this.queue.find(item => !item.cleared)
  }

  get blocker() {
    const lane = this.targetLane
    if (this.onDeck) return null
    for (const group of this.queue) {
      if (group.cleared) continue
      const block = group.blocks.find(item => item.lane === lane && !item.smashed)
      if (block) return { group, block }
    }
    return null
  }

  leadSeconds(group, block = null) {
    const targetMeters = block && (block.solid || block.overhead)
      ? group.at - block.length / 2 / units
      : group.at
    return (targetMeters - this.meters) / Math.max(1, this.speed / 3.6)
  }

  changeLane(direction) {
    if (this.paused || this.mode !== 'race' || this.remaining) return
    const dir = Math.sign(direction)
    if (!dir) return
    if (this.laneElapsed < laneChangeTime) {
      const queuedTarget = this.toLane + dir
      if (dir === this.toLane - this.fromLane && queuedTarget >= -1 && queuedTarget <= 1 && !this.queuedLane) {
        this.queuedLane = dir
      }
      return
    }
    const next = this.lane + dir
    if (next < -1 || next > 1) return
    this.beginLane(next)
  }

  beginLane(next) {
    this.fromLane = this.lane
    this.toLane = next
    this.targetLane = next
    this.laneElapsed = 0
    this.queuedLane = 0
  }

  updateLane(elapsed) {
    if (this.laneElapsed >= laneChangeTime) {
      this.lateralZ = this.lane * laneWidth
      this.targetLane = this.lane
      return
    }
    this.laneElapsed = Math.min(laneChangeTime, this.laneElapsed + elapsed)
    const part = smooth(this.laneElapsed / laneChangeTime)
    this.lateralZ = (this.fromLane + (this.toLane - this.fromLane) * part) * laneWidth
    if (this.laneElapsed >= laneChangeTime) {
      this.lane = this.toLane
      this.targetLane = this.lane
      this.lateralZ = this.lane * laneWidth
      if (this.queuedLane) {
        const dir = this.queuedLane
        this.queuedLane = 0
        const next = this.lane + dir
        if (next >= -1 && next <= 1) this.beginLane(next)
      }
    }
  }

  get sliding() {
    return this.slideTime < slideDuration
  }

  triggerLanding(strength = .62) {
    this.landStrength = Math.max(.42, Math.min(1.4, strength))
    this.landTimer = 0
    this.lastLandImpact = this.landStrength
    this.dust = 0
    this.landSeq++
  }

  startJump() {
    this.airTime = 0
    this.diving = false
    this.coyoteTime = 0
    this.takeoff = this.elapsed
    this.takeoffMeters = this.meters
    this.takeoffSpeed = Math.max(1, this.speed / 3.6)
    this.jumpBoosted = this.powerups.jump > 0
    this.level = Math.round(this.phase / Math.PI) * Math.PI
    this.jump = pose(0, this.jumpBoosted ? superJumpScale : 1)
    this.buffered = false
    this.bufferedJump = false
    this.bufferedSlide = false
  }

  startSlide() {
    this.slideTime = 0
    this.slideStart = this.elapsed
    this.diving = false
    this.bufferedSlide = false
    this.bufferedJump = false
  }

  hop() {
    if (this.paused || !['race', 'free'].includes(this.mode)) return
    if (this.sliding) {
      if (this.slideTime >= .42) {
        // Responsive slide-recovery jump cancel so slide -> jump combos never feel locked out
        this.slideTime = slideDuration
        this.startJump()
        return
      }
      this.bufferedJump = true
      return
    }
    if (this.airTime < duration) {
      if (this.airTime >= duration - .15) this.buffered = true
      return
    }
    this.startJump()
  }

  slide() {
    if (this.paused || !['race', 'free'].includes(this.mode)) return
    const inManualAir = this.airTime < duration - .12
    const inFlight = !this.grounded
    if (inManualAir) {
      if (!this.diving && this.airTime > .1) {
        this.diving = true
        this.diveSeq++
      }
      if (this.airTime >= duration - .16) this.bufferedSlide = true
      return
    }
    if (inFlight) {
      if (!this.diving) {
        this.diving = true
        this.diveSeq++
        if (this.flyVelocity > -4.5) this.flyVelocity = Math.min(this.flyVelocity, -5.5)
      }
      if (this.terrainAir < 1.6 && !this.sliding) {
        this.slideTime = 0
        this.slideStart = this.elapsed
        this.bufferedSlide = false
        this.bufferedJump = false
      } else {
        this.bufferedSlide = true
      }
      return
    }
    if (this.sliding) return
    this.startSlide()
  }

  activatePowerup(kind) {
    const spec = POWERUPS[kind]
    if (!spec) return
    if (kind === 'shield') {
      this.powerups.shield = true
    } else {
      this.powerups[kind] = spec.duration
    }
    this.powerupSeq++
    this.lastPowerup = { id: kind, seq: this.powerupSeq }
  }

  updatePowerups(elapsed) {
    const wasBoosting = this.powerups.boost > 0
    for (const key of ['magnet', 'boost', 'double', 'jump']) {
      if (this.powerups[key] > 0) this.powerups[key] = Math.max(0, this.powerups[key] - elapsed)
    }
    if (wasBoosting && this.powerups.boost === 0) {
      this.invincible = Math.max(this.invincible, .85)
    }
    this.invincible = Math.max(0, this.invincible - elapsed)
    this.shieldBreakFlash = Math.max(0, this.shieldBreakFlash - elapsed)
  }

  findSupport(meters, lateralZ, currentY) {
    const road = roadHeight(meters)
    const rSlope = roadSlope(meters)
    let best = { y: road, slope: rSlope, platform: null, onRamp: false, onDeck: false }
    if (this.mode !== 'race') return best

    for (const p of this.platforms) {
      if (meters < p.startAt || meters > p.endAt) continue
      const inLane = p.lanes.some(lane => Math.abs(lateralZ - lane * laneWidth) <= 1.78)
      if (!inLane) continue
      const surf = platformSurface(p, meters)
      if (!surf) continue
      // One-way platform support: support rider if already on/above surface (or climbing the entry lip)
      const tolerance = surf.onRamp && surf.elevation < 1.1 ? 1.25 : .88
      if (currentY >= surf.y - tolerance && surf.y > best.y) {
        best = { y: surf.y, slope: surf.slope, platform: p, onRamp: surf.onRamp, onDeck: !surf.onRamp }
      }
    }
    return best
  }

  updateTerrain(elapsed) {
    const road = roadHeight(this.meters)
    const slope = roadSlope(this.meters)
    const speedMs = this.speed / 3.6
    this.roadY = road

    const prevPlatform = this.activePlatform
    const prevSupportY = this.grounded ? this.terrainY : this.flyY
    const riderFootY = prevSupportY + this.jump.height
    const support = this.findSupport(this.meters, this.lateralZ, riderFootY)

    if (this.grounded) {
      // Detect riding off the end of a launch ramp or elevated deck!
      const leftRamp = prevPlatform?.kind === 'ramp' && support.platform !== prevPlatform
      const leftDeck = prevPlatform?.kind === 'deck' && support.platform !== prevPlatform && prevSupportY > support.y + .45
      const crest = !support.platform && this.prevSlope > 0 && slope <= 0
      const drop = road - roadHeight(this.meters + 4.8)

      if (leftRamp) {
        this.grounded = false
        this.onDeck = false
        this.onRamp = false
        this.activePlatform = null
        this.coyoteTime = coyoteLimit
        this.flyTime = 0
        this.flyVelocity = Math.min(14, Math.max(6.8, speedMs * .58 + 4.2))
        this.flyY = prevSupportY
        this.lastLaunchMeters = this.meters
        this.rampSeq++
      } else if (leftDeck) {
        this.grounded = false
        this.onDeck = false
        this.onRamp = false
        this.activePlatform = null
        this.coyoteTime = coyoteLimit
        this.flyTime = 0
        this.flyVelocity = Math.max(1.2, Math.min(5.2, this.prevSlope / units * speedMs))
        this.flyY = prevSupportY
        this.lastLaunchMeters = this.meters
      } else if (crest && drop > .065 && speedMs * 3.6 >= flightMinSpeed && this.meters - this.lastLandingMeters > 3.5) {
        this.grounded = false
        this.onDeck = false
        this.onRamp = false
        this.activePlatform = null
        this.coyoteTime = 0
        this.flyTime = 0
        this.flyVelocity = Math.min(flightMaxVelocity, flightLift * speedMs)
        this.flyY = road
        this.lastLaunchMeters = this.meters
      } else {
        this.activePlatform = support.platform
        this.onDeck = support.onDeck
        this.onRamp = support.onRamp
        this.flyY = support.y
        this.flyVelocity = 0
        this.terrainY = support.y
        this.terrainAir = Math.max(0, support.y - road)
        this.terrainPitch = Math.atan2(support.slope, units)
      }
    }

    if (!this.grounded) {
      this.coyoteTime = Math.max(0, this.coyoteTime - elapsed)
      this.flyTime += elapsed
      const grav = flightGravity * (this.diving ? 2.45 : 1)
      this.flyVelocity -= grav * elapsed
      this.flyY += this.flyVelocity * elapsed

      const landSupport = this.findSupport(this.meters, this.lateralZ, this.flyY + this.jump.height)
      if (this.flyY <= landSupport.y && this.flyVelocity <= 0) {
        const impact = -this.flyVelocity
        this.grounded = true
        this.diving = false
        this.activePlatform = landSupport.platform
        this.onDeck = landSupport.onDeck
        this.onRamp = landSupport.onRamp
        this.flyTime = 0
        this.flyVelocity = 0
        this.flyY = landSupport.y
        this.terrainY = landSupport.y
        this.terrainAir = Math.max(0, landSupport.y - road)
        this.terrainPitch = Math.atan2(landSupport.slope, units)
        this.lastLandingMeters = this.meters
        if (impact > 3.2) this.triggerLanding(impact / 9.2)
        if (this.buffered) this.hop()
        else if (this.bufferedSlide) this.slide()
      } else {
        this.terrainY = this.flyY
        this.terrainAir = Math.max(0, this.flyY - road)
        this.terrainPitch = Math.atan2(this.flyVelocity, Math.max(speedMs * units, .001))
      }
    }
    this.prevSlope = support.slope
  }

  collectPowerups(fromMeters, toMeters) {
    for (const group of this.queue) {
      const item = group.powerup
      if (!item || item.collected) continue
      const at = group.at + item.offsetMeters
      if (at < fromMeters - .5 || at > toMeters + .5) continue
      if (Math.abs(this.lateralZ - item.lane * laneWidth) > 1.3) continue
      const riderHeight = (this.terrainY - this.roadY) + this.jump.height
      const low = riderHeight - .25
      const high = riderHeight + 2.65
      if (item.height < low || item.height > high) continue
      item.collected = true
      this.activatePowerup(item.kind)
    }
  }

  collectCoins(fromMeters, toMeters, elapsed) {
    const magnet = this.powerups.magnet > 0
    const coinValue = this.powerups.double > 0 ? 2 : 1
    const riderHeight = (this.terrainY - this.roadY) + this.jump.height
    for (const group of this.queue) {
      for (const coin of group.coins) {
        if (coin.collected) continue
        const at = group.at + coin.offsetMeters
        if (magnet && at >= this.meters - 1.5 && at <= this.meters + 13.5) {
          coin.pull = Math.min(1, (coin.pull || 0) + elapsed * 4.8)
          if (coin.pull >= .86 || (at <= toMeters + .45 && at >= fromMeters - .8)) {
            coin.collected = true
            this.coins += coinValue
            this.coinFlash = .32
            continue
          }
        }
        if (at < fromMeters - .05 || at > toMeters + .05) continue
        if (Math.abs(this.lateralZ - coin.lane * laneWidth) > .98) continue
        const low = riderHeight + .05
        const high = riderHeight + 2.35
        if (coin.height < low || coin.height > high) continue
        coin.collected = true
        this.coins += coinValue
        this.coinFlash = .32
      }
    }
  }

  advance(delta) {
    if (this.paused || this.mode === 'over') return
    if (this.mode === 'crash') {
      this.crash += delta
      if (this.crash > 1.45) this.mode = 'over'
      return
    }
    const steps = Math.ceil(delta * Math.max(120, this.speed * units / 3.6 / .25))
    for (let index = 0; index < steps; index++) {
      const elapsed = delta / steps
      const fromMeters = this.meters
      const speedBefore = this.speed
      const entering = Math.min(this.remaining, elapsed)
      this.remaining -= entering
      const activeElapsed = elapsed - entering
      this.elapsed += activeElapsed
      if (this.mode === 'race' && !this.remaining) this.updatePowerups(activeElapsed)
      const speedAfter = this.speed
      const progress = (speedBefore + speedAfter) * .5 / 3.6 * elapsed
      this.travel += progress
      if (this.mode === 'race') this.meters += (speedBefore + speedAfter) * .5 / 3.6 * activeElapsed
      else if (this.mode === 'free') this.meters = this.travel

      this.flash = Math.max(0, this.flash - elapsed)
      this.bypass = Math.max(0, this.bypass - elapsed)
      this.coinFlash = Math.max(0, this.coinFlash - elapsed)
      this.rainbow = Math.max(0, this.rainbow - elapsed)
      this.dust = Math.min(1, this.dust + elapsed * 3.6)

      // Smooth spring landing squash envelope
      if (this.landTimer < landDuration) {
        this.landTimer = Math.min(landDuration, this.landTimer + elapsed)
        const lt = this.landTimer / landDuration
        this.landSquash = this.landStrength * Math.sin(lt * Math.PI) * (1 - lt) ** .55
      } else {
        this.landSquash = 0
      }

      let jumped = false
      if (this.sliding) {
        this.slideTime = Math.min(slideDuration, this.slideTime + elapsed)
        if (this.slideTime === slideDuration && this.bufferedJump) {
          this.startJump()
          jumped = true
        }
      }
      if (!jumped) {
        const prevAir = this.airTime
        const diveRate = this.diving && this.airTime > .32 ? 2.35 : 1
        this.airTime = Math.min(duration, this.airTime + elapsed * diveRate)
        if (prevAir < .82 && this.airTime >= .82) {
          this.triggerLanding(this.diving ? 1.15 : .62)
          this.diving = false
        }
        this.jump = pose(this.airTime, this.jumpBoosted ? superJumpScale : 1)
        if (this.airTime < .12) {
          this.phase += (this.level - this.phase) * Math.min(1, elapsed / (.12 - this.airTime))
        } else this.phase += progress * Math.PI * 2 / 4.82 * (1 - this.jump.lock)
        if (this.airTime === duration) {
          this.jumpBoosted = false
          this.diving = false
          if (this.buffered) this.hop()
          else if (this.bufferedSlide) this.slide()
        }
      }

      this.updateTerrain(elapsed)
      if (this.mode !== 'race' || this.remaining) continue
      this.updateLane(elapsed)

      for (const group of this.queue) {
        for (const block of group.blocks) {
          if (block.smashed) block.smashTime += elapsed
        }
      }

      const elevationAboveRoad = Math.max(0, this.terrainY - this.roadY)
      const totalAir = elevationAboveRoad + this.jump.height

      let crashed = false
      for (const group of this.queue) {
        if (group.cleared) continue
        const gap = (group.at - this.meters) * units
        for (const block of group.blocks) {
          if (block.smashed) continue
          if (Math.abs(this.lateralZ - block.lane * laneWidth) >= block.halfWidth + bikeHalfWidth) continue
          const overBar = (totalAir > helicopterBarTop) || (this.jumpBoosted && this.jump.height > 1.1)
          // Riding high on an upper deck or soaring off a ramp clears lower-road obstacles cleanly!
          const clearedOverhead = elevationAboveRoad >= Math.max(2.9, block.height - .25)
          let hit = false
          if (clearedOverhead) {
            hit = false
          } else if (block.solid) {
            hit = totalAir < block.height - .15 && Math.abs(gap) < block.length / 2 + axle + radius - .12
          } else if (block.overhead) {
            hit = !this.sliding && !overBar && Math.abs(gap) < block.length / 2 + axle + radius
          } else {
            hit = hits(block, gap, this.jump, elevationAboveRoad)
          }
          if (hit) {
            if (this.powerups.boost > 0) {
              block.smashed = true
              block.smashTime = 0
              this.smashSeq++
              continue
            }
            if (this.invincible > 0) continue
            if (this.powerups.shield) {
              this.powerups.shield = false
              this.invincible = 1.25
              this.shieldBreakFlash = .65
              this.shieldBreakSeq++
              block.smashed = true
              block.smashTime = 0
              continue
            }
            this.mode = 'crash'
            this.crash = 0
            crashed = true
            break
          }
        }
        if (crashed) break
      }
      if (crashed) break

      this.collectPowerups(fromMeters, this.meters)
      this.collectCoins(fromMeters, this.meters, elapsed)

      for (const group of this.queue) {
        if (group.cleared) continue
        const clearance = Math.max(...group.blocks.map(block => axle + radius + block.length / 2))
        if ((group.at - this.meters) * units >= -clearance) continue
        group.cleared = true
        const matched = group.blocks.find(block =>
          Math.abs(this.lateralZ - block.lane * laneWidth) < block.halfWidth + bikeHalfWidth)
        if (matched && !matched.smashed && !matched.solid) {
          this.cleared++
          this.streak++
          const overhead = !!matched.overhead
          const superVault = overhead && !this.sliding && (this.jumpBoosted || elevationAboveRoad > 2.8)
          const etaAtTakeoff = (group.at - this.takeoffMeters) / this.takeoffSpeed
          this.lastPerfect = (!overhead && Math.abs(etaAtTakeoff - .44) <= .075) || superVault
          if (this.lastPerfect) this.perfect++
          if (superVault) this.superClearSeq++
          this.lastClear = superVault ? 'super' : overhead ? 'slide' : 'jump'
          this.flash = .8
          if (this.streak % 10 === 0) this.rainbow = 3.6
        } else if (matched?.smashed) {
          this.cleared++
          this.streak++
          this.lastPerfect = false
          this.lastClear = 'smash'
          this.flash = .7
          if (this.streak % 10 === 0) this.rainbow = 3.6
        } else if (matched?.solid && elevationAboveRoad >= 2.8) {
          this.cleared++
          this.streak++
          this.lastPerfect = true
          this.perfect++
          this.lastClear = 'sky'
          this.flash = .8
          if (this.streak % 10 === 0) this.rainbow = 3.6
        } else {
          this.streak = 0
          this.lastPerfect = false
          this.lastClear = 'bypass'
          this.bypass = .5
        }
      }
      while (this.queue.length && this.queue[0].cleared && this.queue[0].tailAt < this.meters - 10) this.queue.shift()
      while (this.platforms.length && this.platforms[0].endAt < this.meters - 15) this.platforms.shift()
      this.fill()
    }
  }
}
