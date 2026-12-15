import * as THREE from 'three'
import { laneWidth } from './ride.js'
import { roadHeight } from './terrain.js'

const CAPACITY = 256
const dummy = new THREE.Object3D()

export function createCoins(world) {
  const geometry = new THREE.CylinderGeometry(.32, .32, .075, 24)
  geometry.rotateZ(Math.PI / 2)
  const material = new THREE.MeshStandardMaterial({
    color: 0xffc83d,
    roughness: .3,
    metalness: .45,
    emissive: 0x7a4100,
    emissiveIntensity: .35
  })
  const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY)
  mesh.frustumCulled = false
  mesh.castShadow = true
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  world.add(mesh)
  let visible = 0

  return (ride, lighting = { night: 0 }) => {
    material.emissiveIntensity = .35 + (lighting.night || 0) * 1.35
    visible = 0
    if (ride.mode === 'race') {
      const ahead = Math.max(45, ride.speed / 3.6 * 2.1)
      for (const group of ride.queue) {
        for (const coin of group.coins) {
          if (coin.collected) continue
          const gap = group.at + coin.offsetMeters - ride.meters
          if (gap < -3 || gap > ahead) continue
          if (visible >= CAPACITY) break
          dummy.position.set(gap * 2.35, roadHeight(group.at + coin.offsetMeters) + coin.height, coin.lane * laneWidth)
          dummy.rotation.set(0, ride.travel * 2.2 + (visible % 7) * .37, 0)
          dummy.scale.setScalar(1)
          dummy.updateMatrix()
          mesh.setMatrixAt(visible++, dummy.matrix)
        }
      }
    }
    mesh.count = visible
    mesh.instanceMatrix.needsUpdate = true
    mesh.visible = visible > 0
  }
}
