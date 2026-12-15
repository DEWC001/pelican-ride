import { axle, radius, crank } from './bike.js'

export const units = 2.35
export const obstacles = [
  { kind: 'board', height: .32, length: .45, unlock: 0 },
  { kind: 'barrier', height: .76, length: .4, unlock: 50 },
  { kind: 'box', height: .72, length: .69, unlock: 100 },
  { kind: 'tire', height: .39, length: 1.07, unlock: 150 },
  { kind: 'log', height: .62, length: .62, unlock: 200 }
]

export const duration = .95
const smooth = value => {
  const part = Math.min(1, Math.max(0, value))
  return part * part * (3 - 2 * part)
}

export function speedAt(meters) {
  return 18 + 18 * Math.min(1, meters / 1100) ** .83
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

function hits(obstacle, gap, jump) {
  const cosine = Math.cos(jump.angle), sine = Math.sin(jump.angle)
  for (const side of [-1, 1]) {
    const center = side * axle * cosine - radius * sine
    const clearance = side > 0 ? jump.front : jump.rear
    const horizontal = Math.max(0, Math.abs(gap - center) - obstacle.length / 2)
    const vertical = Math.max(0, radius + clearance - obstacle.height)
    if (horizontal ** 2 + vertical ** 2 < (radius - .055) ** 2) return true
  }
  const chainring = crank[0] * cosine - crank[1] * sine
  const bottom = jump.height + crank[1] * cosine + crank[0] * sine - .235
  return Math.abs(gap - chainring) < obstacle.length / 2 + .139 && bottom < obstacle.height - .035
}

function nextObstacle(previous) {
  const speed = speedAt(previous.at) / 3.6
  const difficulty = Math.min(1, previous.at / 1000)
  const double = previous.at >= 400 && !previous.double && Math.random() < .21
  const seconds = double ? 1.65 : 3.5 - 1.7 * difficulty + Math.random() * (1.37 - .64 * difficulty)
  const at = previous.at + seconds * speed
  const choices = obstacles.filter(item => item.unlock <= at)
  return { ...choices[Math.floor(Math.random() * choices.length)], at, double }
}

export class Ride {
  constructor() {
    this.reset('home')
  }

  reset(mode) {
    this.mode = mode
    this.meters = 0
    this.cleared = 0
    this.paused = false
    this.airTime = duration
    this.jump = pose(duration)
    this.buffered = false
    this.phase = .52
    this.crash = 0
    this.flash = 0
    this.dust = 1
    this.queue = mode === 'race' ? [{ ...obstacles[0], at: 22 }] : []
    this.fill()
  }

  fill() {
    if (this.mode !== 'race') return
    while (this.queue.at(-1).at < this.meters + 41) this.queue.push(nextObstacle(this.queue.at(-1)))
  }

  get speed() {
    if (this.mode === 'free') return this.freeSpeed ?? 18
    return this.mode === 'home' ? 18 : speedAt(this.meters)
  }

  get upcoming() {
    return this.queue.find(item => !item.cleared)
  }

  hop() {
    if (this.paused || !['race', 'free'].includes(this.mode)) return
    if (this.airTime < duration) {
      if (this.airTime >= duration - .1) this.buffered = true
      return
    }
    this.airTime = 0
    this.level = Math.round(this.phase / Math.PI) * Math.PI
    this.buffered = false
  }

  advance(delta) {
    if (this.paused || this.mode === 'over') return
    if (this.mode === 'crash') {
      this.crash += delta
      if (this.crash > .62) this.mode = 'over'
      return
    }
    const steps = Math.ceil(delta * 120)
    for (let index = 0; index < steps; index++) {
      const elapsed = delta / steps
      const progress = this.speed / 3.6 * elapsed
      this.meters += progress
      this.flash = Math.max(0, this.flash - elapsed)
      this.dust = this.airTime < .84 && this.airTime + elapsed >= .84 ? 0 : Math.min(1, this.dust + elapsed * 3.6)
      this.airTime = Math.min(duration, this.airTime + elapsed)
      this.jump = pose(this.airTime)
      if (this.airTime < .17) {
        this.phase += (this.level - this.phase) * Math.min(1, elapsed / (.17 - this.airTime))
      } else this.phase += progress * Math.PI * 2 / 4.82 * (1 - this.jump.lock)
      if (this.airTime === duration && this.buffered) this.hop()
      if (this.mode !== 'race') continue
      const obstacle = this.upcoming
      const gap = (obstacle.at - this.meters) * units
      if (hits(obstacle, gap, this.jump)) {
        this.mode = 'crash'
        break
      }
      if (gap < -axle - radius - obstacle.length / 2) {
        obstacle.cleared = true
        this.cleared++
        this.flash = .56
      }
      if (this.queue[0].at < this.meters - 8) this.queue.shift()
      this.fill()
    }
  }
}
