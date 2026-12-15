import * as THREE from 'three'
import { box, flat, group, mesh, oval, ring, rod } from './geometry.js'
import { units, duration, laneWidth, obstacles } from './ride.js'
import { scenery } from './scenery.js'
import { roadHeight, roadPitch } from './terrain.js'

const orange = 0xff5525
const ivory = 0xfff7df
const black = 0x25334a
const byKind = new Map(obstacles.map(item => [item.kind, item]))
const reflectMaterial = new THREE.MeshBasicMaterial({
  color: 0xfff1a8, transparent: true, opacity: 0, depthWrite: false
})

function build(parent, kind) {
  const model = group(parent)
  if (kind === 'board') {
    box(model, 0xc86c30, [0, .16, 0], [.45, .32, 3.5], .043)
    box(model, 0xffbb63, [0, .31, 0], [.443, .04, 3.46], .016)
    for (const side of [-1, 1]) {
      box(model, orange, [0, .17, side * 1.36], [.478, .36, .524], .035)
      box(model, ivory, [0, .17, side * 1.36], [.489, .37, .2], .021)
      for (const position of [.46, .75, 1.04]) {
        box(model, ivory, [-.231, .156, position * side], [.014, .221, .092], .006).rotation.x = side * .55
      }
    }
  } else if (kind === 'barrier') {
    for (const side of [-1, 1]) {
      box(model, black, [0, .068, side * 1.3], [.4, .136, .45], .046)
      box(model, orange, [0, .363, side * 1.3], [.186, .52, .186], .018)
    }
    box(model, orange, [0, .538, 0], [.224, .444, 3.42], .032)
    for (let stripe = -3; stripe <= 3; stripe++) {
      box(model, ivory, [0, .538, stripe * .45], [.23, .397, .189], .009).rotation.x = -.47
    }
  } else if (kind === 'box') {
    for (const across of [-.75, 0, .75]) {
      box(model, 0xd98948, [0, .36, across], [.69, .72, .732], .032)
      box(model, 0xffc776, [0, .36, across], [.695, .729, .155], .013)
      box(model, ivory, [-.35, .308, across - .194], [.014, .204, .222], .007)
      for (let row = 0; row < 3; row++) box(model, black, [-.36, .258 + .045 * row, across - .194], [.009, .013, .155], .004)
    }
  } else if (kind === 'tire') {
    for (const across of [-1.09, 0, 1.09]) {
      ring(model, black, [0, .195, across], .34, .195).rotation.x = Math.PI / 2
      ring(model, 0xf99833, [0, .353, across], .46, .022).rotation.x = Math.PI / 2
    }
  } else if (kind === 'buoy') {
    for (const across of [-1.1, 0, 1.1]) {
      rod(model, 0xf9692a, [0, .244, across - .53], [0, .244, across + .53], .243)
      for (const side of [-1, 1]) {
        ring(model, ivory, [0, .244, across + side * .302], .213, .045)
        rod(model, black, [0, .244, across + side * .528], [0, .244, across + side * .559], .094)
      }
    }
  } else if (kind === 'cooler') {
    for (const across of [-1, 0, 1]) {
      box(model, across ? 0x0087b0 : 0xf25440, [0, .27, across], [.72, .54, .94], .075)
      box(model, ivory, [0, .567, across], [.745, .162, .974], .052)
      box(model, black, [-.361, .448, across], [.054, .162, .183], .021)
      box(model, ivory, [-.362, .22, across], [.029, .068, .42], .012)
    }
  } else if (kind === 'cone') {
    for (const across of [-1.36, -.68, 0, .68, 1.36]) {
      box(model, black, [0, .061, across], [.57, .122, .57], .051)
      const bands = [.235, .168, .111, .046]
      for (let index = 0; index < 3; index++) {
        const geometry = new THREE.CylinderGeometry(bands[index + 1], bands[index], .232, 16)
        mesh(model, geometry, index === 1 ? ivory : orange, [0, .232 + .23 * index, across])
      }
    }
  } else if (kind === 'drum') {
    rod(model, 0x2363ae, [0, .37, -1.49], [0, .37, 1.49], .37)
    for (const side of [-1, 1]) {
      rod(model, 0xfbc337, [0, .37, .42 * side], [0, .37, .78 * side], .378)
      ring(model, black, [0, .37, 1.45 * side], .347, .032)
      ring(model, ivory, [0, .37, 1.126 * side], .352, .028)
    }
  } else if (kind === 'gate') {
    for (const side of [-1, 1]) {
      box(model, black, [0, .08, side * 1.72], [.54, .16, .46], .05)
      box(model, 0xffb84d, [0, 1.7, side * 1.72], [.19, 3.24, .22], .025)
      box(model, ivory, [0, .58, side * 1.72], [.21, .15, .24], .012)
      box(model, orange, [0, 2.2, side * 1.72], [.205, .16, .235], .012)
    }
    box(model, orange, [0, 3.25, 0], [.36, .38, 3.62], .038)
    for (let stripe = -3; stripe <= 3; stripe++) {
      box(model, ivory, [0, 3.25, stripe * .48], [.372, .31, .2], .012).rotation.x = -.47
    }
    box(model, black, [0, 3.465, 0], [.375, .05, 3.5], .012)
  } else if (kind === 'limbo') {
    for (const side of [-1, 1]) {
      box(model, black, [0, .08, side * 1.72], [.56, .16, .46], .05)
      box(model, ivory, [0, 1.64, side * 1.72], [.18, 3.12, .2], .024)
      box(model, orange, [0, 3.02, side * 1.72], [.21, .28, .23], .03)
    }
    rod(model, orange, [0, 3.24, -1.7], [0, 3.24, 1.7], .16)
    for (const across of [-1.26, -.63, 0, .63, 1.26]) {
      rod(model, ivory, [0, 3.24, across - .1], [0, 3.24, across + .1], .169)
    }
    for (const across of [-.95, 0, .95]) {
      box(model, 0x04a594, [0, 3.52, across], [.28, .2, .26], .025)
    }
  } else {
    rod(model, 0x995430, [0, .31, -1.74], [0, .31, 1.74], .31)
    for (const side of [-1, 1]) {
      rod(model, 0xf5b574, [0, .31, 1.741 * side], [0, .31, 1.757 * side], .271)
      ring(model, 0xcb814c, [0, .31, 1.761 * side], .158, .021)
      rod(model, orange, [0, .31, 1.212 * side], [0, .31, 1.42 * side], .321)
    }
  }
  const config = byKind.get(kind)
  if (config?.overhead) {
    box(model, reflectMaterial, [-(config.length / 2 + .027), 3.1, 0], [.014, .1, 2.9], .004)
  } else if (config) {
    box(model, reflectMaterial, [-(config.length / 2 + .026), config.height * .68, 0], [.014, .075, 2.6], .004)
  }
  if (!config?.overhead) {
    oval(model, new THREE.MeshBasicMaterial({color: 0x703e24, transparent: true, opacity: .21, depthWrite: false}), [-.084, .003, 0], [.55, .007, kind === 'box' ? 1.37 : 1.97])
  }
  model.traverse(node => { node.castShadow = node.receiveShadow = false })
  return model
}

export function createCourse(world) {
  const dust = group(world)
  const cloud = new THREE.MeshBasicMaterial({color: 0xfff5d4, transparent: true, depthWrite: false})
  for (let index = 0; index < 12; index++) {
    const puff = oval(dust, cloud, [0, 0, 0], [1, 1, 1])
    puff.castShadow = puff.receiveShadow = false
  }
  const roadside = []
  for (let index = 0; index < 9; index++) {
    const stretch = group(world)
    const { add, build } = scenery()
    for (const left of [-7, 0, 7]) {
      add('pole', 0xfffbeb, [left, .44, -6.76], [.227, .88, .227])
      add('pole', 0x28a5b4, [left, .65, -6.76], [.233, .214, .233])
      add('ball', 0xfffbeb, [left, .89, -6.76], [.23, .102, .23])
      add('block', 0x51b1af, [left, .154, 6.75], [.38, .308, .38])
      add('block', 0xfff1cb, [left, .46, 6.75], [.25, .55, .25])
    }
    add('pole', 0xe3f4ee, [3.5, 2, 7.25], [.089, 4, .089])
    add('ball', 0xffbc4f, [3.5, 4.02, 7.25], [.183, .183, .183])
    add('block', index % 2 ? 0x04a594 : 0xff6248, [3.5, 2.96, 7.861], [.063, 1.92, 1.224])
    for (const row of [2.66, 2.96, 3.26]) {
      add('block', 0xfffbde, [3.5, row, 7.861], [.076, .108, .619], [.38, 0, 0])
    }
    build(stretch)
    roadside.push(stretch)
  }

  // Dashed lane dividers on the road between the three lanes.
  const lineMaterial = flat(0xfff5dc)
  const lineGeometry = new THREE.BoxGeometry(1, 1, 1)
  const total = 164.5
  const dashes = []
  for (const across of [-1, 1]) {
    for (let index = 0; index < 14; index++) {
      const dash = mesh(world, lineGeometry, lineMaterial, [0, .012, across * laneWidth / 2])
      dash.scale.set(4.7, .012, .13)
      dash.castShadow = dash.receiveShadow = false
      dashes.push({ node: dash, base: index * 11.75 })
    }
  }

  // Night street lamps, light pools and bridge outline lights. All of them are
  // instanced/unlit so the night scene adds no dynamic shadows.
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xffe7a6, transparent: true, opacity: 0, depthWrite: false })
  const poolMaterial = new THREE.MeshBasicMaterial({ color: 0xffdc8c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const bulbGeometry = new THREE.SphereGeometry(.17, 10, 8)
  const poolGeometry = new THREE.CircleGeometry(1, 24)
  poolGeometry.rotateX(-Math.PI / 2)
  const bulbs = new THREE.InstancedMesh(bulbGeometry, lampMaterial, 32)
  const lightPools = new THREE.InstancedMesh(poolGeometry, poolMaterial, 32)
  bulbs.frustumCulled = lightPools.frustumCulled = false
  bulbs.castShadow = bulbs.receiveShadow = lightPools.castShadow = lightPools.receiveShadow = false
  world.add(bulbs, lightPools)
  const bridgeMaterial = new THREE.MeshBasicMaterial({ color: 0x86e9ff, transparent: true, opacity: 0, depthWrite: false })
  const bridgeLights = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bridgeMaterial, 32)
  bridgeLights.frustumCulled = false
  bridgeLights.castShadow = bridgeLights.receiveShadow = false
  world.add(bridgeLights)
  const lampDummy = new THREE.Object3D()
  const lampSpan = 16 * 8 * units
  const beam = mesh(world, new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0xffefb5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), [4.6, .021, 0])
  beam.rotation.x = -Math.PI / 2
  beam.scale.set(4.6, 2.15, 1)
  beam.castShadow = beam.receiveShadow = false

  const pools = new Map()
  const marker = group(world)
  for (const across of [-1.16, 1.16]) {
    for (const position of [-.19, .19]) {
      const chevron = box(marker, flat(0xfffaf0), [0, .011, across + position], [.134, .017, .54], .005)
      chevron.rotation.y = -Math.sign(position) * .69
      chevron.castShadow = chevron.receiveShadow = false
    }
  }
  return (ride, lighting = { night: 0, lamps: 0 }) => {
    const { night = 0, lamps = 0 } = lighting
    const fade = ride.dust
    dust.visible = fade < 1
    if (dust.visible) {
      cloud.opacity = .76 * (1 - fade)
      dust.children.forEach((puff, index) => {
        const side = index % 2 ? 1 : -1
        puff.position.set(side * 1.37 - fade * (1.34 + index * .117), ride.roadY + .055 + fade * (index % 3 + 1) * .156, ride.lateralZ + Math.sin(index * 4) * (.17 + fade * .31))
        puff.scale.setScalar(.054 + fade * .14)
      })
    }
    for (const dash of dashes) {
      dash.node.position.x = THREE.MathUtils.euclideanModulo(dash.base - ride.travel * units, total) - 20
      const at = ride.meters + dash.node.position.x / units
      dash.node.position.y = roadHeight(at) + .012
      dash.node.rotation.z = roadPitch(at)
    }
    roadside.forEach((stretch, index) => {
      stretch.visible = ride.mode !== 'free'
      stretch.scale.y = Math.max(.001, THREE.MathUtils.smoothstep(ride.blend, .76, 1))
      stretch.position.x = THREE.MathUtils.euclideanModulo(21 * index - ride.travel * units + 24, 189) - 24
    })
    for (const models of pools.values()) for (const model of models) model.visible = false
    const ahead = Math.max(41, Math.min(92, ride.speed / 3.6 * 1.4))
    for (const group of ride.queue) {
      const gap = group.at - ride.meters + ride.remaining * 5
      if (gap < -6 || gap > ahead) continue
      for (const block of group.blocks) {
        if (!pools.has(block.kind)) pools.set(block.kind, [])
        const models = pools.get(block.kind)
        let model = models.find(item => !item.visible)
        if (!model) {
          model = build(world, block.kind)
          models.push(model)
        }
        model.visible = true
        const at = group.at + ride.remaining * 5
        model.position.set(gap * units, roadHeight(at), block.lane * laneWidth)
        model.rotation.z = roadPitch(at)
      }
    }
    reflectMaterial.opacity = night * .86
    lampMaterial.opacity = lamps * .92
    poolMaterial.opacity = lamps * .13
    bridgeMaterial.opacity = night * .92
    bulbs.visible = lightPools.visible = lamps > .02
    for (let index = 0; index < 32; index++) {
      const side = index < 16 ? -1 : 1
      const slot = index % 16
      const across = THREE.MathUtils.euclideanModulo(slot * 8 * units - ride.travel * units, lampSpan) - 20
      const at = ride.meters + across / units
      lampDummy.rotation.set(0, 0, 0)
      lampDummy.position.set(across, 4.24 + roadHeight(at), side * 6.05)
      lampDummy.scale.set(1, 1, 1)
      lampDummy.updateMatrix()
      bulbs.setMatrixAt(index, lampDummy.matrix)
      lampDummy.position.set(across, .018 + roadHeight(at), side * 2.9)
      lampDummy.rotation.z = roadPitch(at)
      lampDummy.scale.set(4.7, 1, 2.1)
      lampDummy.updateMatrix()
      lightPools.setMatrixAt(index, lampDummy.matrix)
    }
    bulbs.instanceMatrix.needsUpdate = lightPools.instanceMatrix.needsUpdate = true
    const bridgeZone = Math.floor((((ride.meters % 1200) + 1200) % 1200) / 200) === 4
    bridgeLights.visible = lamps > .02 && bridgeZone
    if (bridgeLights.visible) {
      for (let index = 0; index < 32; index++) {
        const side = index < 16 ? -1 : 1
        const slot = index % 16
        const across = THREE.MathUtils.euclideanModulo(slot * 5 * units - ride.travel * units, 16 * 5 * units) - 20
        const at = ride.meters + across / units
        lampDummy.rotation.set(0, 0, 0)
        lampDummy.position.set(across, .82 + roadHeight(at), side * 6.52)
        lampDummy.rotation.z = roadPitch(at)
        lampDummy.scale.set(.62, .085, .13)
        lampDummy.updateMatrix()
        bridgeLights.setMatrixAt(index, lampDummy.matrix)
      }
      bridgeLights.instanceMatrix.needsUpdate = true
    }
    beam.visible = night > .02
    beam.material.opacity = night * .19
    beam.position.y = roadHeight(ride.meters + 4.6 / units) + .021
    beam.position.z = ride.lateralZ
    const blocker = ride.blocker
    marker.visible = ride.mode === 'race' && !ride.remaining && !!blocker && !blocker.block.overhead && ride.airTime >= duration
    if (marker.visible) {
      marker.position.x = (blocker.group.at - ride.meters - ride.speed / 3.6 * .45) * units
      const at = blocker.group.at - ride.speed / 3.6 * .45
      marker.position.y = roadHeight(at)
      marker.position.z = blocker.block.lane * laneWidth
      marker.rotation.z = roadPitch(at)
    }
  }
}
