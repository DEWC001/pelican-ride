import * as THREE from 'three'
import { box, flat, group, mesh, oval, ring, rod } from './geometry.js'
import { units, duration, laneWidth, obstacles, platformSurface } from './ride.js'
import { scenery } from './scenery.js'
import { roadHeight, roadPitch } from './terrain.js'

const orange = 0xff5525
const ivory = 0xfff7df
const black = 0x25334a
const aqua = 0x10b9b3
const gold = 0xffc43e
const coral = 0xef5141
const byKind = new Map(obstacles.map(item => [item.kind, item]))
const reflectMaterial = new THREE.MeshBasicMaterial({
  color: 0xfff1a8, transparent: true, opacity: 0, depthWrite: false
})
const beaconMaterial = new THREE.MeshBasicMaterial({
  color: 0xffb830, transparent: true, opacity: .95
})
const headlightMaterial = new THREE.MeshBasicMaterial({
  color: 0xfff7cf
})
const deckStripMaterial = new THREE.MeshBasicMaterial({
  color: 0x7ef2ff, transparent: true, opacity: .35
})
const deckWoodMat = new THREE.MeshStandardMaterial({ color: 0xe6ad6d, roughness: .72, side: THREE.DoubleSide })
const deckSteelMat = new THREE.MeshStandardMaterial({ color: 0x268ca8, roughness: .52, side: THREE.DoubleSide })
const deckTrimCoral = new THREE.MeshStandardMaterial({ color: 0xef5141, roughness: .55, side: THREE.DoubleSide })
const deckTrimGold = new THREE.MeshStandardMaterial({ color: 0xffc43e, roughness: .48, side: THREE.DoubleSide })
const deckPillarMat = new THREE.MeshStandardMaterial({ color: 0x2b455e, roughness: .65 })
const deckArrowMat = new THREE.MeshBasicMaterial({ color: 0xfff7cf })

function buildPlatformMesh(platform) {
  const root = new THREE.Group()
  const isDeck = platform.kind === 'deck'
  const laneCount = platform.lanes.length
  const centerZ = (platform.lanes[0] + platform.lanes[laneCount - 1]) * .5 * laneWidth
  const width = laneCount === 2 ? laneWidth + 3.42 : 3.38
  const halfW = width / 2
  const spanMeters = platform.endAt - platform.startAt
  const segs = Math.max(8, Math.ceil(spanMeters / 1.15))

  // Build top surface ribbon + side fascia geometry following exact hill+ramp profile
  const topPos = []
  const topIdx = []
  const sidePos = []
  const sideIdx = []
  const thickness = .26

  for (let i = 0; i <= segs; i++) {
    const m = platform.startAt + (i / segs) * spanMeters
    const surf = platformSurface(platform, m)
    const x = (m - platform.startAt) * units
    const y = surf ? surf.y : roadHeight(m)
    topPos.push(x, y, centerZ - halfW, x, y, centerZ + halfW)
    if (i < segs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3
      topIdx.push(a, b, c, b, d, c)
    }
    // Left and right thickness skirts
    sidePos.push(
      x, y, centerZ - halfW, x, y - thickness, centerZ - halfW,
      x, y, centerZ + halfW, x, y - thickness, centerZ + halfW
    )
    if (i < segs) {
      const base = i * 4
      sideIdx.push(base, base + 4, base + 1, base + 1, base + 4, base + 5)
      sideIdx.push(base + 2, base + 3, base + 6, base + 3, base + 7, base + 6)
    }
  }

  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3))
  topGeo.setIndex(topIdx)
  topGeo.computeVertexNormals()
  const surfaceMat = isDeck ? (platform.variant ? deckSteelMat : deckWoodMat) : deckTrimGold
  const topMesh = new THREE.Mesh(topGeo, surfaceMat)
  root.add(topMesh)

  const sideGeo = new THREE.BufferGeometry()
  sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3))
  sideGeo.setIndex(sideIdx)
  sideGeo.computeVertexNormals()
  const trimMat = isDeck ? (platform.variant ? deckTrimGold : deckTrimCoral) : deckTrimCoral
  root.add(new THREE.Mesh(sideGeo, trimMat))

  // Glowing side edge rails & decorative plank/chevron markers along the platform
  const stepMeters = isDeck ? 2.4 : 1.5
  for (let offset = 1.0; offset < spanMeters - .4; offset += stepMeters) {
    const m = platform.startAt + offset
    const surf = platformSurface(platform, m)
    if (!surf) continue
    const x = offset * units
    const pitch = Math.atan2(surf.slope, units)
    if (surf.onRamp || !isDeck) {
      // Bright launch chevron on the slope
      const chevron = new THREE.Mesh(new THREE.BoxGeometry(.42, .05, width * .58), deckArrowMat)
      chevron.position.set(x, surf.y + .035, centerZ)
      chevron.rotation.z = pitch
      root.add(chevron)
    }
    // Side curb posts & luminous edge strips
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(stepMeters * units * .82, .16, .14), trimMat)
      curb.position.set(x, surf.y + .08, centerZ + side * (halfW - .07))
      curb.rotation.z = pitch
      root.add(curb)

      const strip = new THREE.Mesh(new THREE.BoxGeometry(stepMeters * units * .76, .06, .05), deckStripMaterial)
      strip.position.set(x, surf.y + .04, centerZ + side * (halfW + .02))
      strip.rotation.z = pitch
      root.add(strip)
    }
  }

  // Structural support pillars extending cleanly down to roadHeight along outer edges
  const pillarStart = isDeck ? platform.rampLen * .65 : platform.rampLen * .55
  const pillarStep = isDeck ? 5.2 : 2.2
  for (let offset = pillarStart; offset <= spanMeters - .2; offset += pillarStep) {
    const m = platform.startAt + offset
    const surf = platformSurface(platform, m)
    if (!surf || surf.elevation < .55) continue
    const x = offset * units
    const h = surf.elevation - .12
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(.28, h, .28), deckPillarMat)
      pillar.position.set(x, roadHeight(m) + h / 2, centerZ + side * (halfW - .18))
      root.add(pillar)
    }
  }

  root.traverse(node => { node.castShadow = node.receiveShadow = false })
  return root
}

function buildSingleGround(model, kind) {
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
  } else {
    rod(model, 0x995430, [0, .31, -1.74], [0, .31, 1.74], .31)
    for (const side of [-1, 1]) {
      rod(model, 0xf5b574, [0, .31, 1.741 * side], [0, .31, 1.757 * side], .271)
      ring(model, 0xcb814c, [0, .31, 1.761 * side], .158, .021)
      rod(model, orange, [0, .31, 1.212 * side], [0, .31, 1.42 * side], .321)
    }
  }
}

function buildPerson(parent, pos, palette, holdSign, armsList) {
  const person = group(parent, pos)
  const [shirt, shorts, hat] = palette
  const skin = 0xffcfa8
  // Legs & shoes
  for (const side of [-1, 1]) {
    box(person, black, [0, .12, side * .17], [.34, .18, .2], .05)
    box(person, shorts, [0, .62, side * .17], [.24, .82, .22], .06)
  }
  // Torso (beach shirt / safety vest)
  box(person, shirt, [0, 1.48, 0], [.38, .98, .66], .1)
  box(person, ivory, [-.195, 1.54, 0], [.03, .14, .52], .01)
  box(person, ivory, [-.195, 1.32, 0], [.03, .14, .52], .01)
  // Head & sunglasses facing -X
  oval(person, skin, [0, 2.26, 0], [.31, .34, .31])
  box(person, black, [-.27, 2.29, -.11], [.07, .11, .16], .02)
  box(person, black, [-.27, 2.29, .11], [.07, .11, .16], .02)
  box(person, black, [-.27, 2.31, 0], [.05, .04, .08], .01)
  // Sun hat / hard hat
  oval(person, hat, [0, 2.52, 0], [.34, .16, .34])
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(.48, .5, .05, 16), new THREE.MeshStandardMaterial({ color: hat, roughness: .55 }))
  brim.position.set(-.03, 2.45, 0)
  person.add(brim)
  // Waving arms (pivoted at shoulder)
  for (const side of [-1, 1]) {
    const pivot = group(person, [0, 1.84, side * .42])
    box(pivot, skin, [0, .28, side * .06], [.16, .66, .16], .06)
    oval(pivot, skin, [0, .64, side * .08], [.11, .11, .11])
    pivot.rotation.x = side * .45
    if (holdSign && side === 1) {
      // Red/white STOP paddle facing -X
      rod(pivot, ivory, [-.04, .55, .1], [-.04, 1.5, .1], .04)
      const sign = new THREE.Mesh(new THREE.CylinderGeometry(.44, .44, .06, 8), new THREE.MeshStandardMaterial({ color: coral, roughness: .4 }))
      sign.rotation.z = Math.PI / 2
      sign.position.set(-.05, 1.48, .1)
      pivot.add(sign)
      box(pivot, ivory, [-.09, 1.48, .1], [.02, .12, .52], .008)
    }
    armsList.push({ pivot, side, phase: pos[2] * 2.1 + side })
  }
}

function buildPedestrian(model, crowd, variant) {
  const palettes = [
    [0xffc62e, 0x26547c, 0xff6b35], // safety vest
    [coral, 0x1d4d72, ivory],       // lifeguard
    [aqua, 0xf4a261, 0xffe066],     // coastal tourist
    [0xff758f, 0x355070, 0x70d6ff]  // beach walker
  ]
  const arms = []
  model.userData.arms = arms
  const layouts = crowd === 1
    ? [[0, 0, 0]]
    : crowd === 2
      ? [[-.15, 0, -.78], [.18, 0, .78]]
      : [[-.28, 0, -1.04], [.14, 0, 0], [-.22, 0, 1.04]]
  layouts.forEach((pos, idx) => {
    const pal = palettes[(variant + idx) % palettes.length]
    buildPerson(model, pos, pal, idx === Math.floor(layouts.length / 2), arms)
  })
  // Red/white warning tape or mini cone beside lone pedestrian so lane boundary is unmistakable
  if (crowd === 1) {
    for (const side of [-1, 1]) {
      box(model, black, [0, .08, side * 1.15], [.48, .16, .48], .04)
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(.06, .22, .68, 12), new THREE.MeshStandardMaterial({ color: orange, roughness: .5 }))
      cone.position.set(0, .48, side * 1.15)
      model.add(cone)
      box(model, ivory, [0, .52, side * 1.15], [.3, .12, .3], .02)
    }
  }
}

function buildFence(model, segments, variant) {
  const segLen = 2.35
  const totalLen = segments * segLen
  const primary = variant ? 0xf5b700 : coral
  const secondary = variant ? black : ivory
  const startX = -totalLen / 2

  // Front solid warning wall facing -X
  box(model, primary, [startX + .14, 1.78, 0], [.26, 3.25, 3.3], .04)
  for (let s = -2; s <= 2; s++) {
    box(model, secondary, [startX + .01, 1.82, s * .62], [.04, 2.75, .26], .01).rotation.x = -.32
  }
  box(model, black, [startX + .14, 3.45, 0], [.3, .14, 3.38], .02)

  // Longitudinal side fences along the entire random length
  for (let i = 0; i < segments; i++) {
    const cx = startX + (i + .5) * segLen
    for (const side of [-1, 1]) {
      box(model, black, [cx, .1, side * 1.56], [segLen - .08, .2, .24], .03)
      box(model, primary, [cx, 1.85, side * 1.56], [segLen - .14, 3.15, .14], .03)
      box(model, secondary, [cx, 2.45, side * 1.56], [segLen - .24, .34, .18], .01)
      box(model, secondary, [cx, 1.18, side * 1.56], [segLen - .24, .34, .18], .01)
    }
    // Crossbar roof frame to prevent visual confusion with jumpable barriers
    box(model, black, [cx, 3.42, 0], [.18, .16, 3.24], .02)
    // Top glowing warning beacons
    for (const side of [-1, 1]) {
      const lamp = oval(model, beaconMaterial, [cx, 3.68, side * 1.48], [.16, .18, .16])
      lamp.userData.isBeacon = true
    }
  }
}

function buildVan(model, length, variant) {
  const bodyColors = [
    [0xff7a90, ivory, 0xffe066], // strawberry ice-cream truck
    [0x1ca3c7, ivory, orange],   // coastal surf shuttle
    [0xf7a42c, ivory, coral]     // sunset tour bus
  ]
  const [lower, upper, accent] = bodyColors[variant % bodyColors.length]
  const half = length / 2
  const width = 2.86

  // Chassis & two-tone retro body
  box(model, lower, [0, 1.18, 0], [length, 1.32, width], .18)
  box(model, upper, [.08, 2.34, 0], [length - .24, 1.15, width - .12], .2)
  box(model, accent, [0, 1.78, 0], [length + .04, .18, width + .04], .03)

  // Front windshield & cute retro headlights facing -X
  box(model, 0x2b4560, [-half + .12, 2.34, 0], [.14, .82, width - .52], .05)
  box(model, 0x7fd6f5, [-half + .06, 2.42, -.55], [.04, .22, .62], .01)
  box(model, black, [-half - .02, .72, 0], [.18, .28, width + .08], .06)
  for (const side of [-1, 1]) {
    const light = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .08, 16), headlightMaterial)
    light.rotation.z = Math.PI / 2
    light.position.set(-half - .02, 1.24, side * .98)
    model.add(light)
    box(model, orange, [-half - .02, 1.54, side * 1.15], [.06, .12, .24], .02)
  }

  // Side windows along the variable length
  const winCount = Math.max(2, Math.floor((length - 1.4) / 1.45))
  const winSpan = length - 1.8
  for (let w = 0; w < winCount; w++) {
    const wx = -winSpan / 2 + (winCount === 1 ? 0 : (w / (winCount - 1)) * winSpan)
    for (const side of [-1, 1]) {
      box(model, 0x2b4560, [wx, 2.34, side * (width / 2 - .02)], [winSpan / winCount * .72, .72, .08], .04)
    }
  }

  // Wheels (always circular regardless of van length!)
  const wheelXs = length > 8.6 ? [-half + 1.3, 0, half - 1.3] : [-half + 1.25, half - 1.25]
  for (const wx of wheelXs) {
    for (const side of [-1, 1]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(.56, .56, .34, 18), new THREE.MeshStandardMaterial({ color: black, roughness: .7 }))
      tire.rotation.x = Math.PI / 2
      tire.position.set(wx, .56, side * (width / 2 - .06))
      model.add(tire)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .36, 12), new THREE.MeshStandardMaterial({ color: ivory, roughness: .4 }))
      hub.rotation.x = Math.PI / 2
      hub.position.set(wx, .56, side * (width / 2 - .06))
      model.add(hub)
    }
  }

  // Roof prop for playful coastal silhouette
  if (variant % 3 === 0) {
    // Giant ice cream cone on roof
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.0, 12), new THREE.MeshStandardMaterial({ color: 0xe6a856, roughness: .6 }))
    cone.rotation.z = Math.PI
    cone.position.set(-.4, 3.35, 0)
    model.add(cone)
    oval(model, 0xffa6c1, [-.4, 4.02, 0], [.52, .48, .52])
    oval(model, coral, [-.4, 4.46, 0], [.14, .14, .14])
  } else if (variant % 3 === 1) {
    // Twin colorful surfboards on roof rack
    for (const side of [-1, 1]) {
      oval(model, side > 0 ? orange : gold, [0, 3.05, side * .52], [Math.min(length * .42, 2.4), .12, .42])
    }
  } else {
    // Luggage rack & glowing destination board
    box(model, black, [-half + .32, 3.06, 0], [.32, .34, 1.9], .04)
    box(model, beaconMaterial, [-half + .15, 3.06, 0], [.04, .2, 1.65], .01)
  }
}

function buildTower(model) {
  // Coastal lifeguard watchtower
  for (const sx of [-.85, .85]) {
    for (const sz of [-1.05, 1.05]) {
      box(model, 0xc78246, [sx, 1.05, sz], [.2, 2.1, .2], .02)
    }
  }
  box(model, 0xe8b074, [0, 2.02, 0], [2.15, .18, 2.65], .04)
  // Cabin
  box(model, ivory, [0, 3.12, 0], [1.75, 2.05, 2.25], .08)
  box(model, aqua, [0, 2.65, 0], [1.82, .92, 2.32], .04)
  box(model, 0x264663, [-.88, 3.55, 0], [.08, .66, 1.62], .02)
  // Lifebuoy mounted on front (-X)
  ring(model, coral, [-.95, 2.55, 0], .38, .12).rotation.y = Math.PI / 2
  // Slanted roof + pennant
  const roof = box(model, coral, [0, 4.35, 0], [2.25, .26, 2.75], .06)
  roof.rotation.z = -.14
  rod(model, ivory, [0, 4.45, .95], [0, 5.45, .95], .045)
  box(model, gold, [.36, 5.2, .95], [.72, .34, .06], .01)
}

function buildCanopy(model, segments, variant) {
  const segLen = 1.45
  const totalLen = segments * segLen
  const primary = variant ? aqua : coral
  const startX = -totalLen / 2

  for (let i = 0; i <= segments; i++) {
    const px = startX + i * segLen
    for (const side of [-1, 1]) {
      box(model, black, [px, .08, side * 1.72], [.38, .16, .38], .04)
      box(model, ivory, [px, 1.68, side * 1.72], [.16, 3.18, .18], .02)
    }
  }
  // Striped overhead awning canopy (bottom sits at ~3.08, matching gate/limbo slide clearance)
  const stripes = segments * 3
  const step = totalLen / stripes
  for (let s = 0; s < stripes; s++) {
    const sx = startX + (s + .5) * step
    box(model, s % 2 ? ivory : primary, [sx, 3.36, 0], [step + .01, .42, 3.68], .03)
  }
  // Front valance & clearance warning stripe on -X
  box(model, orange, [startX - .02, 3.16, 0], [.08, .2, 3.64], .02)
  for (let z = -3; z <= 3; z++) {
    box(model, ivory, [startX - .06, 3.16, z * .48], [.03, .14, .22], .008)
  }
}

function build(parent, block) {
  const model = group(parent)
  const kind = block.kind
  const segments = block.segments || 1
  const variant = block.variant || 0

  if (kind === 'pedestrian') {
    buildPedestrian(model, segments, variant)
  } else if (kind === 'fence') {
    buildFence(model, segments, variant)
  } else if (kind === 'van') {
    buildVan(model, Math.round(block.length), variant)
  } else if (kind === 'tower') {
    buildTower(model)
  } else if (kind === 'canopy') {
    buildCanopy(model, segments, variant)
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
  } else if (segments === 2) {
    const base = byKind.get(kind)
    const offset = (base?.length || .6) * .56
    for (const side of [-1, 1]) {
      const sub = group(model, [side * offset, 0, 0])
      buildSingleGround(sub, kind)
    }
  } else {
    buildSingleGround(model, kind)
  }

  const config = byKind.get(kind)
  const frontEdge = (kind === 'van' ? Math.round(block.length) : block.length) / 2
  if (config?.overhead) {
    box(model, reflectMaterial, [-(frontEdge + .03), 3.1, 0], [.014, .1, 2.9], .004)
  } else if (config?.solid) {
    box(model, reflectMaterial, [-(frontEdge + .035), 1.45, 0], [.018, .12, 2.7], .004)
  } else if (config) {
    box(model, reflectMaterial, [-(frontEdge + .026), config.height * .68, 0], [.014, .075, 2.6], .004)
  }

  if (!config?.overhead) {
    const shadowLen = kind === 'van' ? Math.round(block.length) * .58 : Math.max(.55, block.length * .58)
    oval(model, new THREE.MeshBasicMaterial({ color: 0x703e24, transparent: true, opacity: .21, depthWrite: false }),
      [-.08, .003, 0], [shadowLen, .007, kind === 'box' ? 1.37 : 1.92])
  }
  model.traverse(node => { node.castShadow = node.receiveShadow = false })
  return model
}

function poolKey(block) {
  if (block.kind === 'van') return `van:${Math.round(block.length)}:${block.variant || 0}`
  if (block.kind === 'pedestrian') return `pedestrian:${block.segments || 1}:${block.variant || 0}`
  if (block.kind === 'fence') return `fence:${block.segments || 1}:${(block.variant || 0) % 2}`
  if (block.kind === 'canopy') return `canopy:${block.segments || 1}:${(block.variant || 0) % 2}`
  return `${block.kind}:${block.segments || 1}`
}

export function createCourse(world) {
  const dust = group(world)
  const cloud = new THREE.MeshBasicMaterial({ color: 0xfff5d4, transparent: true, depthWrite: false })
  for (let index = 0; index < 12; index++) {
    const puff = oval(dust, cloud, [0, 0, 0], [1, 1, 1])
    puff.castShadow = puff.receiveShadow = false
  }
  const roadside = []
  for (let index = 0; index < 9; index++) {
    const stretch = group(world)
    const { add, build: buildScenery } = scenery()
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
    buildScenery(stretch)
    roadside.push(stretch)
  }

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
  const platformMeshes = new Map()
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
      const impactScale = Math.max(.75, Math.min(1.4, ride.lastLandImpact || 1))
      cloud.opacity = .78 * (1 - fade)
      dust.children.forEach((puff, index) => {
        const side = index % 2 ? 1 : -1
        puff.position.set(side * 1.37 - fade * (1.34 + index * .117), ride.terrainY + .055 + fade * (index % 3 + 1) * .165 * impactScale, ride.lateralZ + Math.sin(index * 4) * (.17 + fade * .33 * impactScale))
        puff.scale.setScalar((.056 + fade * .145) * impactScale)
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
    const ahead = Math.max(54, Math.min(138, ride.speed / 3.6 * 2.35))
    const blink = .5 + .5 * Math.sin(ride.elapsed * 9)
    beaconMaterial.color.setHex(blink > .45 ? 0xffc633 : 0xff4c24)
    deckStripMaterial.opacity = .25 + night * .75

    // Sync elevated decks & launch ramps
    const activePlatformIds = new Set()
    if (ride.mode === 'race') {
      for (const p of ride.platforms) {
        if (p.endAt < ride.meters - 12 || p.startAt > ride.meters + ahead + 8) continue
        activePlatformIds.add(p.id)
        let node = platformMeshes.get(p.id)
        if (!node) {
          node = buildPlatformMesh(p)
          world.add(node)
          platformMeshes.set(p.id, node)
        }
        node.visible = true
        node.position.x = (p.startAt - ride.meters + ride.remaining * 5) * units
      }
    }
    for (const [id, node] of platformMeshes) {
      if (!activePlatformIds.has(id)) {
        world.remove(node)
        node.traverse(child => { if (child.isMesh && child.geometry) child.geometry.dispose() })
        platformMeshes.delete(id)
      }
    }

    for (const grp of ride.queue) {
      const gap = grp.at - ride.meters + ride.remaining * 5
      const halfMeters = (grp.tailAt - grp.headAt) / 2
      if (gap + halfMeters < -7 || gap - halfMeters > ahead) continue
      for (const block of grp.blocks) {
        if (block.smashed && block.smashTime > .75) continue
        const key = poolKey(block)
        if (!pools.has(key)) pools.set(key, [])
        const models = pools.get(key)
        let model = models.find(item => !item.visible)
        if (!model) {
          model = build(world, block)
          models.push(model)
        }
        model.visible = true
        const at = grp.at + ride.remaining * 5
        const baseY = roadHeight(at)
        // Average front/rear slope for long solid obstacles so vans/fences sit naturally on hills
        const halfM = block.length / 2 / units
        const pitch = block.length > 2.5
          ? Math.atan2(roadHeight(at + halfM) - roadHeight(at - halfM), block.length)
          : roadPitch(at)

        if (block.smashed) {
          const st = block.smashTime
          const side = block.lane === 0 ? ((block.variant % 2) ? 1 : -1) : Math.sign(block.lane)
          model.position.set(gap * units + st * 11, baseY + st * 14 - 11 * st * st, block.lane * laneWidth + side * st * 9.5)
          model.rotation.set(st * 6 * side, st * 5, pitch + st * 7)
          model.scale.setScalar(Math.max(.05, 1 - st * 1.25))
        } else {
          model.position.set(gap * units, baseY, block.lane * laneWidth)
          model.rotation.set(0, 0, pitch)
          const baseTemplate = byKind.get(block.kind)
          const sx = (!block.solid && !block.overhead && (block.segments || 1) === 1 && baseTemplate)
            ? block.length / baseTemplate.length
            : 1
          model.scale.set(sx, 1, 1)
        }

        // Animate waving pedestrian arms
        if (model.userData.arms) {
          for (const arm of model.userData.arms) {
            arm.pivot.rotation.x = arm.side * (.45 + .55 * Math.sin(ride.elapsed * 8.5 + arm.phase))
          }
        }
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
    marker.visible = ride.mode === 'race' && !ride.remaining && !!blocker && !blocker.block.overhead && !blocker.block.solid && ride.airTime >= duration
    if (marker.visible) {
      const at = blocker.group.at - ride.speed / 3.6 * .45
      marker.position.x = (at - ride.meters) * units
      marker.position.y = roadHeight(at)
      marker.position.z = blocker.block.lane * laneWidth
      marker.rotation.z = roadPitch(at)
    }
  }
}
