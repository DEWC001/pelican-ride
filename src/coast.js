import * as THREE from 'three'
import { group, tau } from './geometry.js'
import { noise, scenery, texture, ground } from './scenery.js'
import { roadHeight } from './terrain.js'
import { units } from './ride.js'

function sky(world) {
  world.background = new THREE.Color(0x69c7f0)
  world.fog = new THREE.Fog(0xe2f6ef, 13, 119)
  const map = texture(8192, 768, (ink, width, height) => {
    const wash = ink.createLinearGradient(0, 0, 0, height)
    wash.addColorStop(0, '#69c7f0')
    wash.addColorStop(.37, '#85d8f7')
    wash.addColorStop(.49, '#caf3f8')
    wash.addColorStop(.54, '#fffae3')
    wash.addColorStop(1, '#e2f6ef')
    ink.fillStyle = wash
    ink.fillRect(0, 0, width, height)
    const cloud = new Path2D('M-163 0Q-164 -7 -124 -9Q-120 -29 -87 -26C-83 -47 -63 -50 -42 -43C-15 -115 64 -81 66 -33Q103 -40 113 -13Q145 -12 144 -5Q180 -4 177 0Q27 9 -163 0')
    for (let index = 0; index < 52; index++) {
      const size = .21 + noise(index + 121) * .76
      const left = (index + .5) / 52 * width
      for (const location of [left - width, left, left + width]) {
        ink.save()
        ink.translate(location, 175 + noise(index + 6) * 201)
        ink.scale(size, size)
        const cloudFill = ink.createLinearGradient(0, -88, 0, 5)
        cloudFill.addColorStop(0, '#fffffaff')
        cloudFill.addColorStop(1, '#f3fcffbb')
        ink.fillStyle = cloudFill
        ink.fill(cloud)
        ink.fillRect(-102, 10, 106, 3)
        ink.restore()
      }
    }
  })
  map.wrapT = THREE.ClampToEdgeWrapping
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(170, 170, 100, 192, 1, true), new THREE.MeshBasicMaterial({map, side: THREE.BackSide, fog: false, depthWrite: false}))
  dome.renderOrder = -2
  world.add(dome)
  const sunset = texture(4, 256, (ink, width, height) => {
    const wash = ink.createLinearGradient(0, 0, 0, height)
    wash.addColorStop(0, '#6259a0')
    wash.addColorStop(.25, '#ed8299')
    wash.addColorStop(.44, '#ffbe65')
    wash.addColorStop(.58, '#fff3b5')
    wash.addColorStop(1, '#ffac76')
    ink.fillStyle = wash
    ink.fillRect(0, 0, width, height)
  })
  sunset.wrapT = THREE.ClampToEdgeWrapping
  const dusk = new THREE.Mesh(dome.geometry, new THREE.MeshBasicMaterial({map: sunset, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false}))
  dusk.renderOrder = -1
  world.add(dusk)
  const disc = new THREE.Mesh(new THREE.SphereGeometry(4.9, 36, 18), new THREE.MeshBasicMaterial({color: 0xffefab, transparent: true, fog: false, depthWrite: false}))
  disc.position.set(58, 9.8, -21)
  world.add(disc)
  const daySky = world.background.clone(), nightSky = new THREE.Color(0x15234d), sunsetSky = new THREE.Color(0xe699cb)
  const dayFog = world.fog.color.clone(), sunsetFog = new THREE.Color(0xffc18d), nightFog = new THREE.Color(0x16223d)
  const warmTint = new THREE.Color(0xffb183), nightTint = new THREE.Color(0x18305f)
  const moon = new THREE.Color(0xdbe8ff)
  const land = scenery()
  for (let index = 0; index < 42; index++) {
    const angle = index * tau / 42
    if (Math.cos(angle) > .35) continue
    const distance = 82 + noise(index + 56) * 25
    const height = 3 + 10 * noise(index + 66)
    land.add('ball', 0x4897a9, [Math.cos(angle) * distance, -1, Math.sin(angle) * distance], [32, height, 28])
  }
  land.build(world)
  const gull = new THREE.Shape()
  gull.moveTo(-1, .24)
  gull.quadraticCurveTo(-.52, .31, 0, 0)
  gull.quadraticCurveTo(.48, .39, 1, .29)
  gull.quadraticCurveTo(.41, .25, 0, -.16)
  gull.quadraticCurveTo(-.5, .21, -1, .24)
  const wings = new THREE.ShapeGeometry(gull)
  const plumage = new THREE.MeshBasicMaterial({color: 0x296287, side: THREE.DoubleSide})
  for (const [left, elevation, size] of [[-9, 10.3, .64], [-7.5, 9.19, .44], [-11.4, 9.38, .38]]) {
    const bird = new THREE.Mesh(wings, plumage)
    bird.position.set(left, elevation, -60)
    bird.rotation.z = .155
    bird.scale.setScalar(size)
    world.add(bird)
  }
  return ({ warmth, night }) => {
    dusk.visible = warmth > .01
    dusk.material.opacity = warmth * .86
    disc.visible = warmth > .01 || night > .04
    disc.material.opacity = Math.min(1, warmth + night * .72)
    disc.material.color.setHex(0xffefab).lerp(moon, night)
    dome.material.color.setHex(0xffffff).lerp(warmTint, warmth * .45).lerp(nightTint, night)
    world.background.copy(daySky).lerp(sunsetSky, warmth * .55).lerp(nightSky, night)
    world.fog.color.copy(dayFog).lerp(sunsetFog, warmth).lerp(nightFog, night)
  }
}

function terrainRibbon(world, sand) {
  const length = 520
  const width = 13
  const segments = 260
  const step = length / segments
  const positions = new Float32Array((segments + 1) * 2 * 3)
  const uvs = new Float32Array((segments + 1) * 2 * 2)
  const indices = []
  for (let index = 0; index <= segments; index++) {
    const x = -length / 2 + index * step
    positions.set([x, 0, -width / 2], index * 6)
    positions.set([x, 0, width / 2], index * 6 + 3)
    uvs.set([index / segments, 1], index * 4)
    uvs.set([index / segments, 0], index * 4 + 2)
    if (index < segments) {
      const a = index * 2
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  const surface = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: sand, side: THREE.DoubleSide }))
  surface.frustumCulled = false
  surface.castShadow = surface.receiveShadow = false
  world.add(surface)

  const skirts = [-1, 1].map(side => {
    const points = new Float32Array((segments + 1) * 2 * 3)
    const lines = []
    for (let index = 0; index <= segments; index++) {
      const x = -length / 2 + index * step
      points.set([x, 0, side * width / 2], index * 6)
      points.set([x, -.08, side * width / 2], index * 6 + 3)
      if (index < segments) {
        const a = index * 2
        lines.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
    const skirtGeometry = new THREE.BufferGeometry()
    skirtGeometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
    skirtGeometry.setIndex(lines)
    const skirt = new THREE.Mesh(skirtGeometry, new THREE.MeshBasicMaterial({ color: 0xe6c18f, side: THREE.DoubleSide }))
    skirt.frustumCulled = false
    skirt.castShadow = skirt.receiveShadow = false
    world.add(skirt)
    return { points, geometry: skirtGeometry }
  })

  return ride => {
    const origin = ride.meters
    for (let index = 0; index <= segments; index++) {
      const x = -length / 2 + index * step
      const height = roadHeight(origin + x / units)
      positions[index * 6 + 1] = height
      positions[index * 6 + 4] = height
      for (const skirt of skirts) skirt.points[index * 6 + 1] = height
    }
    geometry.attributes.position.needsUpdate = true
    for (const skirt of skirts) skirt.geometry.attributes.position.needsUpdate = true
  }
}

function road(world) {
  const sand = texture(1024, 1024, (ink, width, height) => {
    const color = ink.createLinearGradient(0, 0, 0, height)
    color.addColorStop(0, '#f9dba5')
    color.addColorStop(.5, '#ffe9c0')
    color.addColorStop(1, '#f8d69f')
    ink.fillStyle = color
    ink.fillRect(0, 0, width, height)
    for (let index = 0; index < 660; index++) {
      ink.fillStyle = index % 3 ? '#b8753b30' : '#fffdf19e'
      ink.beginPath()
      ink.ellipse(noise(index) * width, noise(index + 901) * height, 1 + noise(index + 16) * 2, 1 + noise(index + 6) * 2, 0, 0, tau)
      ink.fill()
    }
    ink.fillStyle = '#fffae0'
    for (const border of [34, 980]) {
      ink.fillRect(0, border, width, 9)
      for (let index = 0; index < 4; index++) ink.fillRect(index * 256, border < 500 ? border + 31 : border - 31, 165, 6)
    }
  })
  sand.repeat.x = 40
  const ribbon = terrainRibbon(world, sand)
  ground(world, 0xfff2ce, -6.8, .6, -.008)
  ground(world, 0xecd4b4, 7.8, 2.6, -.009)
  ground(world, 0xfff5d4, 6.65, .3, -.005)
  ground(world, 0xa5d999, 135, 252, -.018)
  return (distance, ride) => {
    sand.offset.x = distance / 13 % 1
    ribbon(ride)
  }
}

function harbor(world) {
  const sea = texture(1024, 1024, (ink, width, height) => {
    const wash = ink.createLinearGradient(0, 0, 0, height)
    wash.addColorStop(0, '#399ec8')
    wash.addColorStop(.87, '#46becd')
    wash.addColorStop(.98, '#77dedc')
    wash.addColorStop(1, '#bbf4df')
    ink.fillStyle = wash
    ink.fillRect(0, 0, width, height)
    for (let index = 0; index < 1450; index++) {
      ink.fillStyle = index % 2 ? '#259cb638' : '#ffffff94'
      ink.beginPath()
      ink.ellipse(noise(index + 4) * width, noise(index + 12) * height, 2 + noise(index + 103) * 31, .41 + noise(index + 659) * .91, 0, 0, tau)
      ink.fill()
    }
  })
  sea.wrapT = THREE.ClampToEdgeWrapping
  sea.repeat.x = 20
  const water = ground(world, 0xffffff, -137, 261, -.24, sea)
  const reflection = new THREE.InstancedMesh(new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial({ color: 0xffdb84, transparent: true, depthWrite: false }), 46)
  world.add(reflection)
  const sunset = new THREE.Color(0xff9a91)
  const shimmer = new THREE.InstancedMesh(new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial({color: 0xffffff}), 140)
  const sparkle = new THREE.Object3D()
  world.add(shimmer)
  const port = scenery()
  const island = group(world, [-3, -.046, -16.2])
  island.scale.setScalar(.7)
  for (let index = 0; index < 16; index++) {
    const across = index - 7.5
    port.add('rock', index % 2 ? 0x56968e : 0x77b4a4, [across, -.23, -54 + noise(index + 8) * 1.5], [3.3, 4.5 - Math.abs(across) * .42, 3.5])
  }
  for (let level = 0; level < 5; level++) {
    const width = 2.1 - level * .159
    port.add('tower', level % 2 ? 0xfb5140 : 0xfffcee, [0, 2.14 + level * 1.15, -54], [width, 1.16, width])
    if (!(level % 2)) port.add('block', 0x285579, [0, 2.14 + level * 1.15, -54 + width * .443], [.245, .46, .15])
  }
  port.add('pole', 0x295675, [0, 7.32, -54], [1.93, .24, 1.93])
  port.add('pole', 0xffcf63, [0, 7.96, -54], [1.19, 1.08, 1.19])
  for (let index = 0; index < 6; index++) port.add('pole', 0x275b74, [.598 * Math.cos(index * tau / 6), 7.95, -54 + .598 * Math.sin(index * tau / 6)], [.101, 1.12, .101])
  port.add('cone', 0xe5423e, [0, 8.93, -54], [2.1, 1.12, 2.1])
  port.add('pole', 0x335472, [0, 9.61, -54], [.108, .77, .108])
  port.add('block', 0xfffbed, [-2.05, 2.15, -54], [2.72, 1.47, 1.89])
  port.add('block', 0xf26242, [-2.05, 2.94, -54], [3.01, .4, 2.22])
  for (const left of [-2.8, -1.97]) port.add('block', 0x215578, [left, 2.23, -53.03], [.414, .524, .14])
  port.build(island)
  const sails = [[-29, -30, 1.07], [-34, -45, .85], [17, -41, 1.41], [40, -26, 1.06], [-52, -14, .8], [57, -14, .6]].map(([left, depth, size]) => {
    const boat = group(world, [left, -.24, depth])
    boat.scale.setScalar(size)
    const parts = scenery()
    parts.add('ball', 0x236383, [0, .105, 0], [2.72, .39, .684])
    parts.add('pole', 0x865844, [0, 1.65, 0], [.038, 3.05, .038])
    parts.build(boat)
    for (const [side, top, bottom, color] of [[-1.22, 2.95, .425, 0xfffffa], [.92, 2.59, .425, 0xfff5d8], [-.623, 3.25, 3.016, 0xf65134]]) {
      const triangle = new THREE.BufferGeometry()
      const gap = Math.sign(side) * .065
      triangle.setAttribute('position', new THREE.Float32BufferAttribute([gap, top, 0, side, bottom, 0, gap, bottom, 0], 3))
      boat.add(new THREE.Mesh(triangle, new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide})))
    }
    boat.rotation.y = Math.atan2(-left, -depth) * .55
    return boat
  })
  const moonSea = new THREE.Color(0x6c89ba)
  const moonGlow = new THREE.Color(0xc9dcff)
  const shimmerDay = new THREE.Color(0xffffff), shimmerNight = new THREE.Color(0x9dbcf5)
  return (distance, { warmth, night }) => {
    const glow = Math.max(warmth * .76, night * .58)
    reflection.visible = glow > .01
    reflection.material.opacity = glow
    reflection.material.color.setHex(0xffdb84).lerp(moonGlow, night)
    water.material.color.setHex(0xffffff).lerp(sunset, warmth).lerp(moonSea, night)
    shimmer.material.color.copy(shimmerDay).lerp(shimmerNight, night)
    if (glow > .01) {
      for (let index = 0; index < reflection.count; index++) {
        const along = index / reflection.count
        sparkle.position.set(20 + along * 40, -.191, -7.8 - along * 13.2 + noise(index) * 1.5)
        sparkle.scale.set(.139, .021, .4 + noise(index + 777) * 2 + .3 * Math.sin(index + distance * .4))
        sparkle.updateMatrix()
        reflection.setMatrixAt(index, sparkle.matrix)
      }
      reflection.instanceMatrix.needsUpdate = true
    }
    sea.offset.x = distance / 26 % 1
    for (let index = 0; index < 70; index++) {
      const radius = .062 * (1 + Math.sin(index * 12.1 + distance * .74))
      sparkle.position.set(noise(index + 160) * 74 - 37, -.204, -8 - noise(index + 428) * 34)
      sparkle.scale.set(radius, radius * .135, radius * .35)
      sparkle.updateMatrix()
      shimmer.setMatrixAt(index * 2, sparkle.matrix)
      sparkle.scale.set(radius * .17, radius * .638, radius * .16)
      sparkle.updateMatrix()
      shimmer.setMatrixAt(index * 2 + 1, sparkle.matrix)
    }
    shimmer.instanceMatrix.needsUpdate = true
    sails.forEach((boat, index) => { boat.rotation.z = .053 * Math.sin(distance * .51 + index * 8) })
  }
}

function wind(rider) {
  const streaks = [[3.46,-1.9,.66],[3.25,-1.97,1.12],[3.09,-2.14,.39],[2.58,-1.86,.86],[2.34,-1.7,1.47],[2.19,-2.52,.59],[1.88,-1.7,.52],[1.41,-2.38,1.05],[1.17,-2.22,.68],[.73,-2.52,1.17],[.54,-2.41,.45]].map(([top, start, length], index) => {
    const material = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false})
    const node = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), material)
    rider.add(node)
    node.position.set(start, top, .37 * Math.sin(index * 41))
    return { node, start, length }
  })
  return (distance, speed, yaw) => {
    for (const [index, streak] of streaks.entries()) {
      const progress = (distance * .29 + noise(index + 1)) % 1
      const extension = streak.length * (.23 + speed / 28)
      streak.node.position.x = streak.start - progress * .9 - extension / 2 + .18
      const weight = Math.sin(progress * Math.PI) ** .5
      streak.node.scale.set(extension * .6, (.012 + .014 * noise(index + 133)) * weight, .013)
      streak.node.material.opacity = weight * Math.min(1, speed / 10) * Math.abs(Math.cos(yaw))
    }
  }
}

export function createCoast(world, rider) {
  const daylight = sky(world)
  const promenade = road(world)
  const waves = harbor(world)
  const breeze = wind(rider)
  return (distance, speed, yaw, lighting, ride) => {
    daylight(lighting)
    promenade(distance, ride)
    waves(distance, lighting)
    breeze(distance, speed, yaw)
  }
}
