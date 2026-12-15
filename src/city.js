import * as THREE from 'three'
import { group, tau } from './geometry.js'
import { ground, noise, scenery } from './scenery.js'

const cream = 0xfff6df
const glass = 0x44849a
const walls = [0xffb693, 0xffda80, 0xfeecbd, 0x8addcd, 0xffb6a1, 0xb0dcf0]
const shades = [0xf15345, 0x1d9989, 0x448ec1, 0xed7349, 0x359a8e, 0xef5361]

export function shop(add, left, front, type, levels) {
  const height = levels * 1.49 + 2.13
  const wall = walls[type]
  const trim = shades[type]
  add('block', wall, [left, height / 2, front + 2.4], [4.89, height, 4.8])
  add('block', cream, [left, height, front + 2.4], [5.02, .19, 4.98])
  add('block', wall, [left, height + .18, front + 2.32], [4.76, .29, 4.54])
  add('block', cream, [left, 2.08, front - .034], [4.92, .103, .16])
  if (type % 2) {
    add('block', wall, [left - .7, height + .595, front + 2.11], [1.87, .59, 1.43])
    add('block', cream, [left - .7, height + .91, front + 2.11], [1.94, .11, 1.5])
  }
  for (let floor = 0; floor < levels; floor++) {
    const top = 2.82 + floor * 1.49
    for (const corner of [-1.57, 0, 1.57]) {
      const windowLeft = left + corner
      add('block', cream, [windowLeft, top, front - .029], [.975, 1.11, .072])
      add('block', glass, [windowLeft, top, front - .078], [.791, .956, .044])
      add('block', 0x85cad4, [windowLeft, top + .269, front - .104], [.793, .373, .026])
      add('block', cream, [windowLeft, top, front - .119], [.043, .96, .033])
      add('block', cream, [windowLeft, top - .51, front - .122], [1.06, .111, .224])
      if (type % 3 === 0) {
        for (const side of [-1, 1]) add('block', trim, [windowLeft + side * .565, top, front - .066], [.187, .986, .089])
      }
    }
  }
  for (const offset of [-1.35, 0, 1.35]) {
    add('block', cream, [left + offset, .85, front - .042], [1.29, 1.7, .12])
    add('block', 0x387487, [left + offset, .876, front - .126], [1.115, 1.53, .061])
    add('block', 0x81bcc5, [left + offset, .633, front - .164], [1.113, .74, .026])
    add('block', cream, [left + offset, .808, front - .189], [.05, 1.61, .04])
  }
  for (let stripe = 0; stripe < 13; stripe++) {
    const awning = stripe % 2 ? cream : trim
    const across = left - 2.04 + .34 * stripe
    add('block', awning, [across, 1.73, front - .49], [.341, .122, 1.04], [-.31, 0, 0])
    add('block', awning, [across, 1.49, front - .96], [.34, .226, .102])
  }
}

export function palm(add, left, depth, height) {
  const length = height * .38
  add('tower', 0xad7152, [left - .19, height / 2, depth], [.245, height, .245], [0, 0, -.38 / height])
  for (let index = 0; index < 9; index++) {
    const angle = index * tau / 9
    const rise = index % 2 ? .29 : -.078
    const color = [0x35ae7e, 0x228f75, 0x73c979][index % 3]
    for (let step = 0; step < 3; step++) {
      const radius = length * (step + .5) / 3
      const sway = rise + .32 - .28 * step
      const point = [left + radius * Math.cos(angle), height + radius * sway, depth + radius * Math.sin(angle)]
      add('leaf', color, point, [length * .53, .16, length * (.26 - .048 * step)], [0, -angle, sway - .29 * step])
    }
  }
  add('ball', 0x88613c, [left, height - .13, depth], [.47, .4, .47])
}

function shopGlow(add, left, front, levels) {
  for (let floor = 0; floor < levels; floor++) {
    const top = 2.82 + floor * 1.49
    for (const corner of [-1.57, 0, 1.57]) {
      add('block', 0xffe0a0, [left + corner, top, front - .132], [.72, .86, .012])
    }
  }
}

function skyline(world) {
  const city = scenery()
  const colors = [0x82c7d7, 0x71bbd0, 0x9bd6df, 0x92cfcb]
  for (let index = -27; index <= 27; index++) {
    const left = index * 4.4
    const height = 4.7 + noise(index + 129) * 6.45
    const depth = 51 + noise(index + 517) * 15
    const width = 3 + noise(index + 31) * 3.3
    const main = colors[Math.abs(index) % 4]
    city.add('block', main, [left, height / 2, depth], [width, height, 5])
    if (index % 3) city.add('block', main, [left, height, depth], [width * .65, 1.79, 3.9])
    for (let floor = 2; floor < height - .5; floor += .9) {
      city.add('block', 0xc8e8e8, [left, floor, depth - 2.51], [width * .874, .285, .064])
    }
  }
  city.build(world)
}

export function ferrisWheel(world) {
  const fair = group(world, [4.4, 6.17, 40])
  fair.scale.setScalar(.765)
  fair.rotation.y = .2
  const wheel = group(fair)
  const rim = new THREE.MeshBasicMaterial({color: 0xf4795b})
  for (const radius of [5.65, 5.28]) {
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(radius, .087, 6, 72), rim))
  }
  const support = scenery()
  for (const side of [-1, 1]) {
    support.add('pole', 0x408eae, [1.21 * side, -3.5, -.26], [.36, 7.56, .36], [0, 0, side * .334])
  }
  support.build(fair)
  const frame = scenery()
  frame.add('ball', 0xff634f, [0, 0, 0], [1.5, 1.5, 1])
  frame.add('ball', cream, [0, 0, -.46], [.81, .81, .2])
  const cars = []
  for (let index = 0; index < 16; index++) {
    const angle = tau * index / 16
    frame.add('pole', cream, [0, 0, 0], [.071, 11.32, .071], [0, 0, angle / 2])
    const car = group(wheel, [Math.cos(angle) * 5.65, Math.sin(angle) * 5.65, -.18])
    const cabin = scenery()
    const paint = [0xf75448, 0xfcb928, 0x139c9b, 0x4792d4][index % 4]
    cabin.add('block', paint, [0, -.52, 0], [.88, .37, .76])
    cabin.add('block', 0xd6f9ff, [0, -.16, 0], [.772, .38, .69])
    cabin.add('block', paint, [0, .063, 0], [.89, .144, .811])
    cabin.build(car)
    cars.push(car)
  }
  frame.build(wheel)
  return distance => {
    wheel.rotation.z = distance * .017
    for (const car of cars) car.rotation.z = -wheel.rotation.z
  }
}

export function createCity(world) {
  skyline(world)
  const spin = ferrisWheel(world)
  ground(world, 0xfadab9, 23.5, 13, -.004)
  ground(world, 0xffefce, 16.89, .47, .002)
  const streets = []
  const windowMaterial = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, depthWrite: false })
  for (let block = 0; block < 10; block++) {
    const street = group(world)
    const { add, build } = scenery()
    const lights = scenery(windowMaterial)
    for (let index = 0; index < 4; index++) {
      const type = (index + 3 * block) % 6
      const left = 5 * index - 7.5
      const front = 21 + noise(index + block * 4)
      const levels = 1 + Math.round(noise(34 + index + block * 4))
      shop(add, left, front, type, levels)
      shopGlow(lights.add, left, front, levels)
    }
    for (const left of [-6.4, 5.4]) {
      palm(add, left, 16.64, 4.8 + noise(block * 6 + left) * 1.16)
    }
    for (let index = 0; index < 28; index++) {
      const across = index * .785 - 10.6
      add('ball', index % 3 ? 0x64b981 : 0x98cf69, [across, .24, 16.04], [1.34, .72 + noise(index) * .66, 1.18])
    }
    add('block', cream, [0, .139, 15.46], [22, .31, .223])
    build(street)
    lights.build(street)
    street.scale.y = .89
    streets.push(street)
  }
  return (distance, lighting = { night: 0 }) => {
    spin(distance)
    windowMaterial.visible = lighting.night > .02
    windowMaterial.opacity = lighting.night * .86
    streets.forEach((street, index) => {
      street.position.x = THREE.MathUtils.euclideanModulo(index * 22 - distance + 110, 220) - 110
    })
  }
}
