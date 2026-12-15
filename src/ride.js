import { axle, radius, crank } from './bike.js'
import { roadHeight, roadSlope } from './terrain.js'

export const units = 2.35
export const laneWidth = 3.6
export const laneChangeTime = .24
export const lanes = [-1, 0, 1]
export const bikeHalfWidth = .42
export const obstacles = [
  { kind: 'board', height: .32, length: .45, halfWidth: 1.75, unlock: 0 },
  { kind: 'buoy', height: .49, length: .61, halfWidth: 1.87, unlock: 30 },
  { kind: 'barrier', height: .76, length: .4, halfWidth: 1.71, unlock: 50 },
  { kind: 'cooler', height: .65, length: .74, halfWidth: 1.5, unlock: 75 },
  { kind: 'box', height: .72, length: .69, halfWidth: 1.13, unlock: 100 },
  { kind: 'cone', height: .81, length: .57, halfWidth: 1.65, unlock: 125 },
  { kind: 'tire', height: .39, length: 1.07, halfWidth: 1.55, unlock: 150 },
  { kind: 'drum', height: .74, length: .74, halfWidth: 1.5, unlock: 175 },
  { kind: 'log', height: .62, length: .62, halfWidth: 1.75, unlock: 200 },
  { kind: 'gate', height: .42, length: .36, halfWidth: 1.72, unlock: 12, overhead: true },
  { kind: 'limbo', height: .34, length: .36, halfWidth: 1.68, unlock: 55, overhead: true }
]

export const duration = .95
export const slideDuration = 1
export const groundCoinHeight = .74
export const flightMinSpeed = 32
export const flightLift = .42
export const flightMaxVelocity = 10
export const flightGravity = 30
const helicopterBarTop = 3.55
const rowReaction = .35
const actionGap = 1.2
const smooth = value => {
  const part = Math.min(1, Math.max(0, value))
  return part * part * (3 - 2 * part)
}

const acceleration = .15
export function speedAt(seconds) {
  return 18 + acceleration * seconds
}

export function raceDistance(seconds) {
  return (18 + .5 * acceleration * seconds) * seconds / 3.6
}

function arc(time, start, end) {
  const part = (time - start) / (end - start)
  return Math.max(0, 4 * part * (1 - part))
}

export function pose(time) {
  const rear = 1.54 * arc(time, .183, .84)
  const front = 1.54 * arc(time, .071, .866)
  const angle = Math.asin((front - rear) / (2 * axle))
  const preload = arc(time, 0, .185)
  const land = arc(time, .84, duration)
  const pull = arc(time, .1, .383)
  const tuck = arc(time, .31, .76)
  return {
    rear, front, angle,
    height: (front + rear) / 2 + radius * (1 - Math.cos(angle)),
    crouch: -.158 * preload + .232 * pull + .086 * tuck - .166 * land,
    shift: -.158 * pull + .169 * tuck + .075 * land,
    lean: -.094 * preload + .078 * pull - .095 * tuck - .101 * land,
    lock: smooth(time / .17) * smooth((duration - time) / .143),
    land
  }
}

// A small forward bow and head dip: only the pelican moves while the bicycle
// stays upright and centered. The enter/exit curves are C1-continuous so the
// rig settles without a visible pop when the slide starts or recovers.
export function slidePose(time) {
  const t = Math.max(0, Math.min(slideDuration, time))
  const enter = smooth(t / .22)
  const exit = smooth((slideDuration - t) / .28)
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

function laneSteps(seconds) {
  return Math.max(0, Math.floor((seconds - rowReaction) / laneChangeTime + 1e-9))
}

// Lanes reachable from the set of lanes that still have a passable route.
function reachableLanes(states, seconds) {
  const steps = laneSteps(seconds)
  const reachable = new Set()
  for (const lane of lanes) {
    if (states[lane + 1] === null) continue
    for (const candidate of lanes) {
      if (Math.abs(candidate - lane) <= steps) reachable.add(candidate)
    }
  }
  return reachable
}

function chooseKind(at, excluded, slideBias = .38) {
  const available = obstacles.filter(item => item.unlock <= at)
  const low = available.filter(item => item.overhead)
  const ground = available.filter(item => !item.overhead)
  let pool = Math.random() < slideBias && low.length ? low : ground.length ? ground : low
  let choices = pool.filter(item => !excluded.has(item.kind))
  if (!choices.length) {
    choices = available.filter(item => !excluded.has(item.kind) && !!item.overhead !== !!pool[0]?.overhead)
    if (!choices.length) choices = available.filter(item => !excluded.has(item.kind))
    if (!choices.length) choices = available
  }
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
    this.entrySpeed = transition ? this.speed : 18
    this.transition = transition
    this.remaining = transition
    this.mode = mode
    this.elapsed = 0
    this.meters = 0
    this.grounded = true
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
    this.paused = false
    this.crash = 0
    this.groupSeq = 0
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
    if (!transition) {
      this.travel = 0
      this.airTime = duration
      this.jump = pose(duration)
      this.phase = .52
      this.dust = 1
    }
    this.buffered = false
    this.queue = []
    if (mode === 'race') {
      const origin = { at: 0, arrival: 0, blocks: [], safe: [null, -1e9, null] }
      const blocks = [{ ...obstacles[0], lane: 0 }]
      this.queue.push(this.makeGroup(blocks, 4.4, origin))
      const low = obstacles.find(item => item.kind === 'gate')
      if (low) this.queue.push(this.makeGroup([{ ...low, lane: 0 }], 7.85, this.queue.at(-1)))
    }
    this.fill()
  }

  createRunId() {
    const uuid = globalThis.crypto?.randomUUID?.()
    if (uuid) return uuid
    return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }

  fill() {
    if (this.mode !== 'race') return
    while (this.queue.at(-1).arrival < this.elapsed + 8) {
      this.queue.push(this.nextGroup(this.queue.at(-1)))
    }
  }

  // Minimum last-action time for one passable route ending in each lane.
  // A route only takes an action when its lane is blocked, and consecutive
  // actions are kept at least actionGap apart. null means no route reaches it.
  statesAfter(previous, arrival, blocks) {
    const seconds = arrival - previous.arrival
    const steps = laneSteps(seconds)
    const actionAt = arrival - .45
    const next = [null, null, null]
    for (const lane of lanes) {
      const blocked = blocks.some(block => block.lane === lane)
      let best = null
      for (const previousLane of lanes) {
        const last = previous.safe[previousLane + 1]
        if (last === null || last === undefined) continue
        if (Math.abs(lane - previousLane) > steps) continue
        let candidate = last
        if (blocked) {
          if (actionAt - last < actionGap - 1e-9) continue
          candidate = actionAt
        }
        if (best === null || candidate < best) best = candidate
      }
      next[lane + 1] = best
    }
    return next
  }

  makeGroup(blocks, arrival, previous) {
    const id = `g${this.groupSeq++}`
    const at = raceDistance(arrival)
    const open = lanes.filter(lane => !blocks.some(block => block.lane === lane))
    const group = {
      id, at, arrival, blocks,
      openLanes: open,
      safe: this.statesAfter(previous, arrival, blocks),
      coins: this.makeCoins(id, blocks, open, arrival),
      cleared: false
    }
    return group
  }

  makeCoins(id, blocks, open, arrival) {
    const coins = []
    if (open.length) {
      const lane = open[Math.floor(Math.random() * open.length)]
      const count = 3 + Math.floor(Math.random() * 3)
      const spacing = .68
      const span = (count - 1) * spacing
      const start = -span / 2 - .25 + (Math.random() * .5 - .25)
      for (let index = 0; index < count; index++) {
        coins.push({
          id: coinId(id, 'g', index),
          lane,
          offsetMeters: start + index * spacing,
          height: groundCoinHeight,
          collected: false
        })
      }
    }
    if (blocks.length) {
      const block = blocks[Math.floor(Math.random() * blocks.length)]
      if (block.overhead) {
        // A low line of coins rewards committing to the slide lane.
        for (let index = 0; index < 5; index++) {
          coins.push({
            id: coinId(id, 's', index),
            lane: block.lane,
            offsetMeters: (index - 2) * .34,
            height: groundCoinHeight,
            collected: false
          })
        }
      } else {
        // Sample the ideal jump arc (takeoff .45s before arrival) so a well-timed
        // jump along the blocked lane collects the whole string of five coins.
        const times = [.2, .325, .45, .575, .7]
        const speed = speedAt(arrival) / 3.6
        for (let index = 0; index < times.length; index++) {
          const time = times[index]
          coins.push({
            id: coinId(id, 'a', index),
            lane: block.lane,
            offsetMeters: (time - .45) * speed,
            height: 1.55 + pose(time).height,
            collected: false
          })
        }
      }
    }
    return coins
  }

  nextGroup(previous) {
    const difficulty = Math.min(1, previous.at / 900)
    // Pack rows closer as the distance grows, but never below the time needed
    // for a reaction plus two lane changes at the current speed.
    const spacing = 15.5 - 4 * difficulty + Math.random() * 2.5
    const startSpeed = speedAt(previous.arrival) / 3.6
    let seconds = spacing / startSpeed
    for (let index = 0; index < 3; index++) {
      const average = (speedAt(previous.arrival) + speedAt(previous.arrival + seconds)) / 2 / 3.6
      seconds = spacing / average
    }
    const minimumGap = .9 - .04 * difficulty
    seconds = Math.max(minimumGap, seconds) + Math.random() * .18
    const arrival = previous.arrival + seconds
    const at = raceDistance(arrival)
    const reachable = reachableLanes(previous.safe, seconds)
    const tripleChance = at < 180 ? 0 : Math.min(.42, (at - 180) / 1300)
    const twoChance = at < 80 ? 0 : Math.min(.82, .28 + (at - 80) / 900)
    const count = Math.random() < tripleChance ? 3 : Math.random() < twoChance ? 2 : 1
    const usedKinds = new Set(previous.blocks.map(block => block.kind))
    const counts = [count, 2, 1].filter((value, index, array) => value <= count && array.indexOf(value) === index)
    let blocks = null
    for (const candidateCount of counts) {
      for (let attempt = 0; attempt < 8 && !blocks; attempt++) {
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
        const used = new Set(usedKinds)
        const candidate = blocked.map(lane => {
          const kind = chooseKind(at, used)
          used.add(kind.kind)
          return { ...kind, lane }
        })
        if (this.statesAfter(previous, arrival, candidate).some(value => value !== null)) {
          blocks = candidate
        }
      }
      if (blocks) break
    }
    if (!blocks) {
      // Keep a reachable lane open as a defensive fallback.
      const safeLane = lanes.find(lane => reachable.has(lane)) ?? 0
      const blockedLane = lanes.find(lane => lane !== safeLane) ?? safeLane
      blocks = [{ ...chooseKind(at, new Set()), lane: blockedLane }]
    }
    return this.makeGroup(blocks, arrival, previous)
  }

  get blend() {
    return this.remaining ? smooth(1 - this.remaining / this.transition) : 1
  }

  get speed() {
    if (this.mode === 'free') return this.entrySpeed + acceleration * this.elapsed
    if (this.remaining) return this.entrySpeed + (18 - this.entrySpeed) * this.blend
    return speedAt(this.elapsed)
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
    for (const group of this.queue) {
      if (group.cleared) continue
      const block = group.blocks.find(item => item.lane === lane)
      if (block) return { group, block }
    }
    return null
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

  startJump() {
    this.airTime = 0
    this.takeoff = this.elapsed
    this.level = Math.round(this.phase / Math.PI) * Math.PI
    this.jump = pose(0)
    this.buffered = false
    this.bufferedJump = false
    this.bufferedSlide = false
  }

  startSlide() {
    this.slideTime = 0
    this.slideStart = this.elapsed
    this.bufferedSlide = false
    this.bufferedJump = false
  }

  hop() {
    if (this.paused || !['race', 'free'].includes(this.mode)) return
    if (this.sliding) {
      if (this.slideTime >= slideDuration - .12) this.bufferedJump = true
      return
    }
    if (this.airTime < duration) {
      if (this.airTime >= duration - .1) this.buffered = true
      return
    }
    this.startJump()
  }

  slide() {
    if (this.paused || !['race', 'free'].includes(this.mode)) return
    if (this.airTime < duration) {
      if (this.airTime >= duration - .12) this.bufferedSlide = true
      return
    }
    if (this.sliding) return
    this.startSlide()
  }

  // The road profile is shared by normal riding and launch physics. A crest
  // with real drop ahead pops the bike off the ground once it is fast enough;
  // gravity then decides where it lands.
  updateTerrain(elapsed) {
    const road = roadHeight(this.meters)
    const slope = roadSlope(this.meters)
    const speedMs = this.speed / 3.6
    this.roadY = road
    if (this.grounded) {
      const crest = this.prevSlope > 0 && slope <= 0
      const drop = road - roadHeight(this.meters + 5)
      if (crest && drop > .07 && speedMs * 3.6 >= flightMinSpeed && this.meters - this.lastLandingMeters > 4) {
        this.grounded = false
        this.flyTime = 0
        this.flyVelocity = Math.min(flightMaxVelocity, flightLift * speedMs)
        this.flyY = road
        this.lastLaunchMeters = this.meters
      } else {
        this.flyY = road
        this.flyVelocity = 0
        this.terrainY = road
        this.terrainAir = 0
        this.terrainPitch = Math.atan2(slope, units)
      }
    }
    if (!this.grounded) {
      this.flyTime += elapsed
      this.flyVelocity -= flightGravity * elapsed
      this.flyY += this.flyVelocity * elapsed
      if (this.flyY <= road) {
        const impact = -this.flyVelocity
        this.grounded = true
        this.flyTime = 0
        this.flyVelocity = 0
        this.flyY = road
        this.terrainY = road
        this.terrainAir = 0
        this.terrainPitch = Math.atan2(slope, units)
        this.lastLandingMeters = this.meters
        if (impact > 4.5) this.dust = 0
      } else {
        this.terrainY = this.flyY
        this.terrainAir = this.flyY - road
        this.terrainPitch = Math.atan2(this.flyVelocity, Math.max(speedMs * units, .001))
      }
    }
    this.prevSlope = slope
  }

  collectCoins(fromMeters, toMeters) {
    for (const group of this.queue) {
      for (const coin of group.coins) {
        if (coin.collected) continue
        const at = group.at + coin.offsetMeters
        if (at < fromMeters - .05 || at > toMeters + .05) continue
        if (Math.abs(this.lateralZ - coin.lane * laneWidth) > .95) continue
        const low = this.jump.height + this.terrainAir + .15
        const high = this.jump.height + this.terrainAir + 2
        if (coin.height < low || coin.height > high) continue
        coin.collected = true
        this.coins++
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
      const speed = this.speed
      const entering = Math.min(this.remaining, elapsed)
      this.remaining -= entering
      this.elapsed += elapsed - entering
      const progress = (speed + this.speed) * .5 / 3.6 * elapsed
      this.travel += progress
      if (this.mode === 'race') this.meters = raceDistance(this.elapsed)
      else if (this.mode === 'free') this.meters = this.travel
      this.flash = Math.max(0, this.flash - elapsed)
      this.bypass = Math.max(0, this.bypass - elapsed)
      this.coinFlash = Math.max(0, this.coinFlash - elapsed)
      this.rainbow = Math.max(0, this.rainbow - elapsed)
      this.dust = this.airTime < .84 && this.airTime + elapsed >= .84 ? 0 : Math.min(1, this.dust + elapsed * 3.6)
      let jumped = false
      if (this.sliding) {
        this.slideTime = Math.min(slideDuration, this.slideTime + elapsed)
        if (this.slideTime === slideDuration && this.bufferedJump) {
          this.startJump()
          jumped = true
        }
      }
        if (!jumped) {
        this.airTime = Math.min(duration, this.airTime + elapsed)
        this.jump = pose(this.airTime)
        if (this.airTime < .17) {
          this.phase += (this.level - this.phase) * Math.min(1, elapsed / (.17 - this.airTime))
        } else this.phase += progress * Math.PI * 2 / 4.82 * (1 - this.jump.lock)
        if (this.airTime === duration) {
          if (this.buffered) this.hop()
          else if (this.bufferedSlide) this.slide()
          }
        }
        this.updateTerrain(elapsed)
        if (this.mode !== 'race' || this.remaining) continue
      this.updateLane(elapsed)

      let crashed = false
      for (const group of this.queue) {
        if (group.cleared) continue
        const gap = (group.at - this.meters) * units
        for (const block of group.blocks) {
          if (Math.abs(this.lateralZ - block.lane * laneWidth) >= block.halfWidth + bikeHalfWidth) continue
          const overBar = this.jump.height + this.terrainAir > helicopterBarTop
          const hit = block.overhead
            ? !this.sliding && !overBar && Math.abs(gap) < block.length / 2 + axle + radius
            : hits(block, gap, this.jump, this.terrainAir)
          if (hit) {
            this.mode = 'crash'
            this.crash = 0
            crashed = true
            break
          }
        }
        if (crashed) break
      }
      if (crashed) break

      this.collectCoins(fromMeters, this.meters)

      for (const group of this.queue) {
        if (group.cleared) continue
        const clearance = Math.max(...group.blocks.map(block => axle + radius + block.length / 2))
        if ((group.at - this.meters) * units >= -clearance) continue
        group.cleared = true
        const matched = group.blocks.find(block =>
          Math.abs(this.lateralZ - block.lane * laneWidth) < block.halfWidth + bikeHalfWidth)
        if (matched) {
          this.cleared++
          this.streak++
          const overhead = !!matched.overhead
          this.lastPerfect = !overhead && Math.abs(group.arrival - this.takeoff - .45) <= .065
          if (this.lastPerfect) this.perfect++
          this.lastClear = overhead ? 'slide' : 'jump'
          this.flash = .8
          if (this.streak % 10 === 0) this.rainbow = 3.6
        } else {
          this.streak = 0
          this.lastPerfect = false
          this.lastClear = 'bypass'
          this.bypass = .5
        }
      }
      while (this.queue.length && this.queue[0].cleared && this.queue[0].at < this.meters - 8) this.queue.shift()
      this.fill()
    }
  }
}
