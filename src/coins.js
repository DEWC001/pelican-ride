import * as THREE from 'three'
import { laneWidth, units } from './ride.js'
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
    const doubleActive = ride.mode === 'race' && ride.powerups.double > 0
    material.emissiveIntensity = .35 + (lighting.night || 0) * 1.35 + (doubleActive ? .55 : 0)
    visible = 0
    if (ride.mode === 'race') {
      const ahead = Math.max(54, Math.min(135, ride.speed / 3.6 * 2.35))
      const targetY = ride.terrainY + ride.jump.height + 1.25
      const targetZ = ride.lateralZ
      for (const group of ride.queue) {
        for (const coin of group.coins) {
          if (coin.collected) continue
          const at = group.at + coin.offsetMeters
          const gap = at - ride.meters
          if (gap < -3 || gap > ahead) continue
          if (visible >= CAPACITY) break
          const baseX = gap * units
          const baseY = roadHeight(at) + coin.height
          const baseZ = coin.lane * laneWidth
          const pull = coin.pull || 0
          const ease = pull * pull
          const x = baseX * (1 - ease)
          const y = baseY + (targetY - baseY) * ease + Math.sin(Math.PI * pull) * .65
          const z = baseZ + (targetZ - baseZ) * ease
          dummy.position.set(x, y, z)
          dummy.rotation.set(0, ride.travel * 2.2 + (visible % 7) * .37 + pull * 6, 0)
          dummy.scale.setScalar(doubleActive ? 1.14 : 1)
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
