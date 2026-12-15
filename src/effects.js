import * as THREE from 'three'
import { group, tau } from './geometry.js'
import { noise } from './scenery.js'

function starGeometry() {
  const outline = new THREE.Shape()
  for (let point = 0; point < 10; point++) {
    const length = point % 2 ? .49 : 1
    const angle = point * tau / 10 + Math.PI / 2
    outline[point ? 'lineTo' : 'moveTo'](length * Math.cos(angle), length * Math.sin(angle))
  }
  return new THREE.ShapeGeometry(outline)
}

export function createEffects(world, rider) {
  const shape = starGeometry()
  const stars = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 24)
  stars.frustumCulled = false
  const colors = [0xffb312, 0xfff48b, 0xff6b34, 0xfffcce]
  for (let index = 0; index < stars.count; index++) stars.setColorAt(index, new THREE.Color(colors[index % colors.length]))
  world.add(stars)
  const particle = new THREE.Object3D()
  const trail = group(rider, [-1.53, 3.24, 0])
  const strips = [0xff4c47, 0xff9d29, 0xffe345, 0x49e89c, 0x4ccaff, 0xb287fa].map((color, index) => {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(1, .068, 32, 1), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: false }))
    ribbon.position.y = .14 - index * .065
    ribbon.frustumCulled = false
    trail.add(ribbon)
    return ribbon
  })
  return (ride, camera) => {
    trail.visible = ride.rainbow > 0 && ride.mode === 'race'
    if (trail.visible) {
      const strength = Math.min(1, ride.rainbow * 2.5, (3.6 - ride.rainbow) * 4)
      for (const strip of strips) {
        strip.material.opacity = strength * .87
        const positions = strip.geometry.attributes.position
        for (let vertex = 0; vertex < positions.count; vertex++) {
          const part = vertex % 33 / 32
          const wave = part * 7 - ride.elapsed * 10
          positions.setXYZ(vertex, -part * strength * 3.7, .14 * Math.sin(wave) + (vertex < 33 ? .034 : -.034), -.155 * Math.cos(wave))
        }
        positions.needsUpdate = true
      }
    }
    const hit = ride.mode === 'crash'
    stars.visible = hit || (ride.mode === 'race' && ride.flash > 0)
    if (!stars.visible) return
    stars.count = hit ? 5 : ride.cleared % 5 === 0 ? 24 : ride.lastPerfect ? 14 : 7
    const progress = 1 - ride.flash / .8
    for (let index = 0; index < stars.count; index++) {
      const angle = index * tau / stars.count
      if (hit) {
        const orbit = angle + ride.crash * 5
        particle.position.set(.5 + 1.03 * Math.cos(orbit), 4.84 + .15 * Math.cos(orbit * 2) + ride.terrainY, Math.sin(orbit))
        particle.scale.setScalar(.168 * THREE.MathUtils.smoothstep(ride.crash, .21, .5))
      } else {
        const spread = (.5 + noise(index + 92) * .65) * (1 + progress * 2.35)
        particle.position.set(-1.1 - progress * 1.6, 1.18 + Math.sin(angle) * spread + progress * 2.46 + ride.terrainY, Math.cos(angle) * spread)
        particle.scale.setScalar((.09 + noise(index + 121) * .091) * (1 - progress ** 2))
      }
      particle.quaternion.copy(camera.quaternion)
      particle.rotateZ(angle + (hit ? ride.crash : progress) * 3)
      particle.updateMatrix()
      stars.setMatrixAt(index, particle.matrix)
    }
    stars.instanceMatrix.needsUpdate = true
  }
}
