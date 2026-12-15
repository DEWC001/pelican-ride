import * as THREE from 'three'
import { group, tau } from './geometry.js'
import { scenery } from './scenery.js'
import { shop, palm, ferrisWheel } from './city.js'
import { units } from './ride.js'

const districts = ['阳光海岸', '滨海商业街', '海滨游乐园', '棕榈大道', '跨海大桥', '黄昏海岸']
const section = 200
const loop = section * districts.length
const chunkMeters = 20
const length = chunkMeters * units
const white = 0xfff9e5
const red = 0xef5141
const aqua = 0x10b9b3
const gold = 0xffc43e
const navy = 0x276083

// 路灯按场景配置：滨海商业街、棕榈大道和黄昏海岸有路灯，
// 阳光海岸、海滨游乐园和跨海大桥不设普通路灯。
function marketLamp(add, left, depth, color) {
  add('block', 0xd8976c, [left, .35, depth], [.16, .7, .16])
  add('pole', navy, [left, 2.1, depth], [.07, 3.5, .07])
  add('pole', white, [left, 3.82, depth], [.76, .07, .76])
  add('cone', color, [left, 4.08, depth], [1.35, .58, 1.35])
  add('ball', 0xffe29a, [left, 3.58, depth], [.56, .56, .56])
}

function market(add, parent) {
  const shops = scenery()
  const frontage = group(parent)
  frontage.rotation.y = Math.PI
  add('block', 0xe0aa75, [0, -.097, -12], [length, .17, 10])
  for (const [index, left] of [-18, -11, -4, 14].entries()) {
    shop(shops.add, -left, 11.4, [3, 0, 1, 5][index], index % 2 + 1)
    add('block', 0xd8976c, [left, .67, -9], [.17, 1.34, .17])
    add('pole', white, [left, 1.338, -9], [1.51, .118, 1.51])
    add('pole', navy, [left, 2.16, -9], [.055, 1.6, .055])
    add('cone', index % 2 ? red : aqua, [left, 3, -9], [3.46, .9, 3.46])
    add('pole', white, [left, 2.55, -9], [3.48, .093, 3.48])
  }
  for (const side of [-1, 1]) {
    marketLamp(add, 0, side * 7.8, side < 0 ? aqua : red)
  }
  shops.build(frontage)
  add('block', 0xffb755, [5, 1, -9.2], [3.74, 1.68, 1.92])
  add('block', white, [5, 1.86, -9.2], [4, .169, 2.12])
  for (const side of [-1, 1]) {
    add('ball', navy, [5 + side * 1.21, .45, -8.27], [.9, .9, .24])
    add('pole', white, [5 + side * 1.72, 2.58, -9.2], [.089, 1.63, .089])
  }
  for (let stripe = -4; stripe <= 4; stripe++) {
    add('block', stripe % 2 ? red : white, [5 + stripe * .49, 3.41, -9.2], [.491, .36, 2.55], [.21, 0, 0])
  }
  add('cone', 0xf4b756, [5, 4.46, -9.4], [1.3, 1.83, 1.3], [Math.PI, 0, 0])
  add('ball', 0xff98a6, [5, 5.54, -9.4], [1.64, 1.62, 1.64])
  add('ball', red, [5, 6.4, -9.4], [.4, .4, .4])
}

function carnival(add) {
  add('block', 0xf4d295, [0, -.098, -14], [length, .17, 14.1])
  for (const left of [-16, 8]) {
    add('pole', white, [left, 1.23, -12], [5.47, 2.5, 5.47])
    for (let index = 0; index < 12; index++) {
      const angle = tau * index / 12
      add('block', index % 2 ? red : white, [left + 2.68 * Math.cos(angle), 1.28, -12 + 2.68 * Math.sin(angle)], [.2, 2.56, 1.449], [0, -angle, 0])
    }
    add('cone', left > 0 ? aqua : red, [left, 4.02, -12], [7.6, 3.1, 7.6])
    add('pole', white, [left, 5.81, -12], [.1, 1.71, .1])
    add('block', gold, [left - .7, 6.43, -12], [1.4, .67, .12])
  }
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index++) {
      const height = 4.1 + Math.sin(index * 3.7) * 1.7 + index * .48
      const left = index * .91 - 2
      add('pole', white, [left, height / 2, 8.3 * side], [.034, height, .034])
      add('ball', [aqua, red, gold, 0x9a73ea, 0xff779e][index], [left, height, 8.3 * side], [1.23, 1.58, 1.23])
      add('ball', white, [left - .49, height + .26, 8.3 * side], [.19, .32, .19])
    }
  }
}

function avenue(add) {
  for (const side of [-1, 1]) {
    add('block', 0x9bcc73, [0, -.129, side * 8.41], [length, .249, 3.3])
    for (let index = -2; index <= 2; index++) {
      const left = index * length / 5
      palm(add, left, side * 7.9, 5.79 + Math.cos(index * 5.4))
      add('block', white, [left, .286, side * 7.85], [4.36, .59, 1.61])
      for (let flower = -3; flower <= 3; flower++) {
        add('leaf', 0x50ac70, [left + flower * .55, .65, side * 7.85], [.83, .63, .99])
        add('leaf', flower % 2 ? gold : 0xff606f, [left + flower * .55, .929, side * 7.64], [.299, .32, .35])
      }
    }
    for (const left of [-length / 4, length / 4]) {
      add('pole', navy, [left, 1.88, side * 7.57], [.127, 3.76, .127])
      add('ball', 0xffedac, [left, 3.91, side * 7.57], [.72, .79, .72])
      add('cone', navy, [left, 4.43, side * 7.57], [.93, .4, .93])
    }
  }
}

function bridge(add) {
  const height = left => 4.4 + 9.1 * (Math.abs(left) / (length / 2)) ** 2
  for (const side of [-1, 1]) {
    const depth = side * 6.48
    add('block', 0xc64536, [0, .35, depth], [length, .77, .51])
    add('block', white, [0, 1.27, depth], [length, .16, .19])
    add('block', red, [-length / 2, 7.2, depth], [1.18, 14.4, 1.4])
    add('block', white, [-length / 2, 13.5, depth], [1.219, .47, 1.44])
    for (let index = 0; index < 16; index++) {
      const segment = length / 16
      const left = index * segment - length / 2
      const top = height(left)
      const rise = height(left + segment) - top
      add('pole', red, [left, top / 2, depth], [.095, top, .095])
      add('pole', red, [left + segment / 2, top + rise / 2, depth], [.26, Math.hypot(segment, rise) + .08, .26], [0, 0, Math.atan2(rise, segment) - Math.PI / 2])
    }
  }
  for (const top of [10.5, 12.7]) add('block', 0xf25444, [-length / 2, top, 0], [.91, .85, 13])
  for (let cross = -2; cross <= 2; cross++) {
    add('block', red, [-length / 2, 11.68, cross * 2.49], [.52, 3.19, .31], [cross % 2 ? .856 : -.856, 0, 0])
  }
}

function twilight(add) {
  for (const side of [-1, 1]) {
    for (let index = -2; index <= 2; index++) {
      const left = index * length / 5
      add('pole', navy, [left, 2.49, side * 6.91], [.117, 4.98, .117])
      add('block', navy, [left, 4.88, side * 6.09], [.178, .143, 1.85])
      add('cone', navy, [left, 4.69, side * 5.31], [1.1, .61, 1.1])
      add('ball', 0xffe17c, [left, 4.372, side * 5.31], [.68, .62, .68])
    }
  }
}

export function createRoute(world) {
  const layers = [null, market, carnival, avenue, bridge, twilight].map(build => {
    if (!build) return null
    const sectionModel = group(world)
    const parts = scenery()
    build(parts.add, sectionModel)
    parts.build(sectionModel)
    return Array.from({length: 5}, (_, index) => {
      if (!index) return sectionModel
      const copy = sectionModel.clone()
      world.add(copy)
      return copy
    })
  })
  const pier = group(world)
  const spin = ferrisWheel(pier)
  pier.rotation.y = Math.PI - .55
  pier.scale.setScalar(1.56)
  const wheelOffset = new THREE.Vector3(4.4, 0, 40).multiplyScalar(pier.scale.x).applyEuler(pier.rotation)
  const district = document.querySelector('#district')
  const progress = document.querySelector('#progress')
  return ride => {
    const meters = ride.meters % loop
    const current = Math.floor(meters / section)
    if (district.textContent !== districts[current]) district.textContent = districts[current]
    if (ride.mode === 'race') progress.style.setProperty('--part', meters % section / section)
    const segment = Math.floor(meters / chunkMeters)
    for (let offset = -1; offset <= 3; offset++) {
      const slot = offset + 1
      const zone = Math.floor(THREE.MathUtils.euclideanModulo((segment + offset) * chunkMeters, loop) / section)
      for (let index = 1; index < layers.length; index++) {
        const chunk = layers[index][slot]
        chunk.visible = index === zone
        if (chunk.visible) chunk.position.x = (offset + .5) * length - meters % chunkMeters * units
      }
    }
    const nextPier = 401 + Math.ceil((meters - 409) / 60) * 60
    const wheelDistance = (nextPier - meters) * units
    pier.visible = nextPier >= 401 && nextPier < 600 && wheelDistance < 125
    if (pier.visible) {
      pier.position.set(wheelDistance - wheelOffset.x, 0, -18 - wheelOffset.z)
      spin(ride.travel * units)
    }
    return THREE.MathUtils.smoothstep(meters, 970, 1040) * (1 - THREE.MathUtils.smoothstep(meters, 1150, 1200))
  }
}
