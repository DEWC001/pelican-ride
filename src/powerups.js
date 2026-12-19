import * as THREE from 'three'
import { box, group, mesh, oval, ring, rod, tau } from './geometry.js'
import { laneWidth, units, POWERUPS } from './ride.js'
import { roadHeight } from './terrain.js'

function emissiveMat(color, intensity = .55) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: .28,
    metalness: .25
  })
}

function buildPickup(parent, kind) {
  const root = group(parent)
  const spec = POWERUPS[kind]
  const glow = emissiveMat(spec.hex, .55)
  const white = emissiveMat(0xffffff, .35)
  const core = group(root)
  root.userData.core = core

  // Outer glowing halo ring
  const halo = ring(root, new THREE.MeshBasicMaterial({
    color: spec.hex, transparent: true, opacity: .55, depthWrite: false
  }), [0, 0, 0], .72, .055)
  root.userData.halo = halo

  if (kind === 'shield') {
    // Glowing cyan 5-point starfish / crest inside bubble
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5
      const arm = box(core, glow, [Math.cos(a) * .22, Math.sin(a) * .22, 0], [.42, .16, .14], .04)
      arm.rotation.z = a
    }
    oval(core, white, [0, 0, 0], [.18, .18, .16])
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(.56, 18, 14),
      new THREE.MeshBasicMaterial({ color: spec.hex, transparent: true, opacity: .24, depthWrite: false })
    )
    core.add(shell)
  } else if (kind === 'magnet') {
    // Classic U-shaped magnet with silver pole tips
    const uCurve = new THREE.Mesh(new THREE.TorusGeometry(.32, .11, 10, 18, Math.PI), glow)
    uCurve.position.y = .08
    core.add(uCurve)
    for (const side of [-1, 1]) {
      box(core, glow, [side * .32, -.08, 0], [.2, .32, .2], .03)
      box(core, white, [side * .32, -.28, 0], [.21, .16, .21], .02)
    }
  } else if (kind === 'boost') {
    // Twin-wing aerodynamic turbo bolt
    const body = box(core, glow, [0, 0, 0], [.62, .24, .24], .08)
    body.rotation.z = .18
    for (const side of [-1, 1]) {
      const wing = box(core, white, [-.05, .12, side * .26], [.44, .06, .34], .02)
      wing.rotation.x = side * .32
      wing.rotation.y = -side * .25
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(.15, .36, 10), emissiveMat(0xffe156, .85))
    flame.rotation.z = Math.PI / 2
    flame.position.set(-.45, -.05, 0)
    core.add(flame)
  } else if (kind === 'double') {
    // Golden double-ring coin emblem
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .12, 22), glow)
    coin.rotation.x = Math.PI / 2
    core.add(coin)
    ring(core, white, [0, 0, .06], .28, .04)
    ring(core, white, [0, 0, -.06], .28, .04)
    box(core, white, [0, 0, 0], [.28, .09, .16], .02).rotation.z = Math.PI / 4
    box(core, white, [0, 0, 0], [.28, .09, .16], .02).rotation.z = -Math.PI / 4
  } else {
    // Emerald spring coil with wing tips
    for (let i = 0; i < 3; i++) {
      const coil = ring(core, glow, [0, -.26 + i * .22, 0], .28, .055)
      coil.rotation.x = Math.PI / 2 + .14
    }
    box(core, white, [0, .32, 0], [.64, .1, .34], .03)
    box(core, white, [0, -.36, 0], [.52, .08, .28], .02)
  }

  root.traverse(node => { node.castShadow = node.receiveShadow = false })
  return root
}

export function createPowerups(world, rider) {
  const pools = new Map()

  // Ground beacon circle for pickups
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, depthWrite: false })
  const beaconGeo = new THREE.RingGeometry(.42, .72, 24)
  beaconGeo.rotateX(-Math.PI / 2)

  // Rider active power-up visuals
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 22, 16),
    new THREE.MeshBasicMaterial({ color: POWERUPS.shield.hex, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide })
  )
  shieldBubble.position.set(.15, 2.05, 0)
  shieldBubble.visible = false
  rider.add(shieldBubble)

  const shieldRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, .055, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x99f3ff, transparent: true, opacity: .55, depthWrite: false })
  )
  shieldRim.position.set(.15, 2.05, 0)
  shieldRim.visible = false
  rider.add(shieldRim)

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, .065, 8, 32),
    new THREE.MeshBasicMaterial({ color: POWERUPS.magnet.hex, transparent: true, opacity: .55, depthWrite: false })
  )
  magnetRing.rotation.x = Math.PI / 2
  magnetRing.position.set(0, 1.45, 0)
  magnetRing.visible = false
  rider.add(magnetRing)

  const jumpRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, .07, 8, 28),
    new THREE.MeshBasicMaterial({ color: POWERUPS.jump.hex, transparent: true, opacity: .6, depthWrite: false })
  )
  jumpRing.rotation.x = Math.PI / 2
  jumpRing.position.set(0, .28, 0)
  jumpRing.visible = false
  rider.add(jumpRing)

  const boostGroup = group(rider, [-1.95, 1.55, 0])
  const boostStreaks = []
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6
    const streak = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, .11),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff7326 : 0xffe04a, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false })
    )
    streak.position.set(-1.3, Math.sin(a) * .95, Math.cos(a) * .85)
    boostGroup.add(streak)
    boostStreaks.push(streak)
  }
  boostGroup.visible = false

  return (ride, lighting = { night: 0 }) => {
    for (const items of pools.values()) for (const item of items) item.visible = false

    const time = ride.elapsed
    if (ride.mode === 'race') {
      const ahead = Math.max(54, Math.min(135, ride.speed / 3.6 * 2.35))
      for (const grp of ride.queue) {
        const p = grp.powerup
        if (!p || p.collected) continue
        const at = grp.at + p.offsetMeters
        const gap = at - ride.meters
        if (gap < -4 || gap > ahead) continue
        if (!pools.has(p.kind)) pools.set(p.kind, [])
        const pool = pools.get(p.kind)
        let node = pool.find(item => !item.visible)
        if (!node) {
          node = buildPickup(world, p.kind)
          const beacon = new THREE.Mesh(beaconGeo, beaconMat.clone())
          beacon.material.color.setHex(POWERUPS[p.kind].hex)
          node.userData.beacon = beacon
          node.add(beacon)
          pool.push(node)
        }
        node.visible = true
        const bob = Math.sin(time * 4.2 + p.lane * 1.3) * .22
        const y = roadHeight(at) + p.height + bob
        node.position.set(gap * units, y, p.lane * laneWidth)
        node.userData.core.rotation.y = time * 2.6
        node.userData.halo.rotation.y = -time * 1.8
        node.userData.halo.rotation.x = Math.sin(time * 2.1) * .35
        node.userData.beacon.position.y = -(p.height + bob) + .04
        const pulse = .88 + .18 * Math.sin(time * 5.2)
        node.userData.beacon.scale.setScalar(pulse)
        node.userData.beacon.material.opacity = .35 + (lighting.night || 0) * .45
      }
    }

    const active = ride.mode === 'race'
    // Shield bubble & break flash
    const hasShield = active && ride.powerups.shield
    const breaking = active && ride.shieldBreakFlash > 0
    shieldBubble.visible = hasShield || breaking || (active && ride.invincible > 0)
    shieldRim.visible = hasShield || breaking
    if (shieldBubble.visible) {
      if (breaking) {
        const t = 1 - ride.shieldBreakFlash / .65
        shieldBubble.scale.setScalar(1 + t * .85)
        shieldBubble.material.opacity = .48 * (1 - t)
        shieldRim.scale.setScalar(1 + t * 1.2)
        shieldRim.material.opacity = .85 * (1 - t)
      } else if (hasShield) {
        const pulse = 1 + .035 * Math.sin(time * 5)
        shieldBubble.scale.setScalar(pulse)
        shieldBubble.material.color.setHex(POWERUPS.shield.hex)
        shieldBubble.material.opacity = .18 + .05 * Math.sin(time * 4)
        shieldRim.scale.setScalar(pulse)
        shieldRim.rotation.y = time * 1.9
        shieldRim.rotation.x = .6 + Math.sin(time * 1.4) * .4
        shieldRim.material.opacity = .52
      } else {
        // Post-boost/shield brief invincibility shimmer
        const blink = Math.sin(time * 28) > 0 ? .22 : .06
        shieldBubble.scale.setScalar(.96)
        shieldBubble.material.color.setHex(0xffe785)
        shieldBubble.material.opacity = blink
      }
    }

    // Magnet aura
    magnetRing.visible = active && ride.powerups.magnet > 0
    if (magnetRing.visible) {
      const warn = ride.powerups.magnet < 2 && Math.sin(time * 18) < 0
      magnetRing.scale.setScalar(1 + .12 * Math.sin(time * 7))
      magnetRing.rotation.z = time * 3.4
      magnetRing.material.opacity = warn ? .15 : .55
    }

    // Super Jump ring
    jumpRing.visible = active && ride.powerups.jump > 0
    if (jumpRing.visible) {
      const warn = ride.powerups.jump < 2 && Math.sin(time * 18) < 0
      jumpRing.scale.setScalar(.92 + .14 * Math.sin(time * 8))
      jumpRing.material.opacity = warn ? .15 : .6
    }

    // Boost wind streaks
    boostGroup.visible = active && ride.powerups.boost > 0
    if (boostGroup.visible) {
      const warn = ride.powerups.boost < 1.2 && Math.sin(time * 24) < 0
      boostStreaks.forEach((streak, i) => {
        const phase = (time * 9 + i * .37) % 1
        streak.position.x = -.6 - phase * 2.8
        streak.material.opacity = (warn ? .22 : .78) * (1 - phase)
      })
    }
  }
}
