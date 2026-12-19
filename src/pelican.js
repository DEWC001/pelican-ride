import * as THREE from 'three'
import { box, group, mesh, connect, loft, oval, paint, flat, ring, rod, surface, tau, tube, vec } from './geometry.js'
import { grips } from './bike.js'

const white = 0xfffcf0
const orange = 0xff8b22
const dark = paint(0x101928, .31)
const glint = flat(0xb2e8f6)
const identity = new THREE.Matrix4()
export const KIT_PRESETS = {
  'kit.classic': { primary: 0xf52a27, dark: 0xdc2025, shade: 0x9e181c },
  'kit.salt': { primary: 0x2b86c4, dark: 0x17629b, shade: 0x0f4776 },
  'kit.sunset': { primary: 0xff873c, dark: 0xe85043, shade: 0x9c2f2f }
}

function glasses(head) {
  const shades = group(head, [.58, .139, 0])
  shades.rotation.z = -.085
  const glass = paint(0x15273f, .18, .18)
  const outline = new THREE.Shape()
  outline.moveTo(-.273, .122)
  outline.bezierCurveTo(-.272, .22, .259, .213, .278, .128)
  outline.bezierCurveTo(.279, .038, .235, -.131, .158, -.166)
  outline.bezierCurveTo(.074, -.21, -.127, -.21, -.19, -.151)
  outline.quadraticCurveTo(-.274, -.073, -.273, .122)
  const lensShape = new THREE.ExtrudeGeometry(outline, { depth: .035, bevelThickness: .018, bevelSize: .02, bevelSegments: 5 })
  for (const side of [-1, 1]) {
    const rim = group(shades, [-.01, 0, side * .32])
    rim.rotation.y = Math.PI / 2 - side * .603
    mesh(rim, lensShape, dark)
    const lens = mesh(rim, lensShape, glass, [0, -.003, .026])
    lens.scale.set(.84, .79, .65)
    box(rim, glint, [-.121, .034, .063], [.038, .157, .006], .003).rotation.z = -.56
    box(rim, glint, [-.062, .067, .063], [.018, .082, .006], .003).rotation.z = -.56
    tube(shades, dark, [[-.145, .105, side * .55], [-.3, .112, side * .619], [-.72, .084, side * .588], [-.935, .025, side * .45]], .037)
    oval(shades, 0xffd077, [-.23, .113, .617 * side], [.026, .026, .014])
  }
  tube(shades, dark, [[.11, .06, -.134], [.15, .09, 0], [.11, .06, .134]], .036)
  return shades
}

function cap(head, palette) {
  const hat = group(head, [-.091, .364, 0])
  hat.rotation.z = .128
  const dome = (start, width, extra) => (along, around) => {
    const angle = start + around * width
    const elevation = along * Math.PI / 2
    return [(.654 + extra) * Math.cos(elevation) * Math.cos(angle) - .062 * along, .015 + (.418 + extra) * Math.sin(elevation), (.583 + extra) * Math.cos(elevation) * Math.sin(angle)]
  }
  surface(hat, palette.primary, 30, 80, dome(0, tau, 0))
  for (const start of [-.4, Math.PI - .4]) surface(hat, white, 30, 18, dome(start, .8, .005))
  const band = ring(hat, palette.primary, [0, .016, 0], .607, .034)
  band.rotation.x = Math.PI / 2
  band.scale.set(1.055, .94, 1)
  oval(hat, palette.primary, [-.065, .445, 0], [.082, .048, .082])
  const brim = group(hat, [.54, -.001, 0])
  brim.rotation.z = -.22
  oval(brim, palette.dark, [0, -.023, 0], [.446, .046, .564])
  oval(brim, palette.primary, [0, .003, 0], [.45, .046, .566])
  for (const side of [-1, 1]) {
    const panel = dome(side * 1.38, 0, .005)
    tube(hat, white, Array.from({ length: 20 }, (_, index) => panel(index / 19, 0)), .009)
    oval(hat, palette.shade, [-.253, .245, side * .444], [.034, .031, .019])
  }
  return hat
}

function createHead(body, palette) {
  const head = group(body, [.256, 3.66, 0])
  head.rotation.y = -.135
  oval(head, white, [0, 0, 0], [.695, .644, .60])
  for (const side of [-1, 1]) {
    oval(head, white, [-.42, -.13, side * .313], [.332, .166, .157], .38)
    oval(head, white, [-.405, -.24, side * .272], [.272, .145, .16], .59)
  }
  const pouch = paint(0xff9226)
  pouch.emissive.setHex(0x8a3507)
  loft(head, pouch, [[.24, -.19, 0, 0], [.39, -.248, .196, .316], [.55, -.333, .285, .394], [.86, -.392, .334, .368], [1.2, -.387, .307, .287], [1.6, -.33, .19, .188], [1.881, -.238, .059, .111], [1.969, -.213, 0, 0]])
  loft(head, 0x9a411f, [[.28, -.025, 0, 0], [.45, -.072, .038, .392], [.72, -.111, .044, .406], [1.38, -.162, .034, .276], [1.86, -.193, .032, .131], [1.979, -.206, 0, 0]])
  loft(head, 0xffb72e, [[.309, .011, 0, 0], [.489, -.009, .072, .396], [.682, -.014, .089, .413], [.941, -.041, .083, .372], [1.418, -.084, .077, .27], [1.83, -.122, .068, .149], [1.965, -.178, .076, .088], [1.974, -.251, 0, 0]])
  for (const side of [-1, 1]) oval(head, 0xb65515, [.883, .01, .29 * side], [.068, .016, .024], -.12)
  return { head, shades: glasses(head), hat: cap(head, palette) }
}

function scarf(body, palette) {
  const knot = group(body, [-.207, 3.09, 0])
  oval(knot, palette.primary, [.212, -.006, 0], [.503, .161, .461], -.117)
  oval(knot, palette.dark, [-.238, .055, .055], [.166, .163, .203])
  const tails = [0, 1].map(index => {
    const tail = group(knot, [-.235, .046, index * .088])
    const strip = loft(tail, index ? palette.primary : palette.dark, [[-1.47, .08, .006, .003], [-1.3, .118, .105, .046], [-1.12, .16, .134, .053], [-.72, .084, .109, .052], [-.409, .127, .117, .051], [-.166, .097, .081, .044], [.02, 0, .032, .028]])
    const vertices = strip.geometry.attributes.position
    const original = vertices.array.slice()
    if (!index) tail.scale.set(.84, .8, .8)
    return phase => {
      tail.rotation.z = index ? -.099 : .186
      for (let vertex = 0; vertex < vertices.count; vertex++) {
        const horizontal = vertices.getX(vertex)
        vertices.setY(vertex, original[vertex * 3 + 1] + horizontal * .069 * Math.sin(horizontal * 6 + phase * 2.9 + index * 1.6))
      }
      vertices.needsUpdate = true
      strip.geometry.computeVertexNormals()
    }
  })
  tails.knot = knot
  return tails
}

function leg(parent, pedal, side) {
  const hip = [-.516, 2.165, .36 * side]
  const thigh = oval(parent, white, hip, [1, 1, 1])
  const shin = rod(parent, orange, hip, [0, 0, 0], .067)
  const joint = oval(parent, orange, hip, [.091, .1, .088])
  const ankle = [-.088, .129, 0]
  oval(pedal, orange, ankle, [.091, .112, .086])
  loft(pedal, orange, [[-.177, .102, 0, 0], [-.112, .099, .065, .091], [.062, .088, .056, .135], [.214, .081, .046, .189], [.296, .072, .031, .162], [.327, .07, 0, 0]])
  for (const toe of [-1, 0, 1]) {
    const tip = oval(pedal, orange, [.21, .083, toe * .122], [.153 - Math.abs(toe) * .023, .047, .064])
    tip.rotation.y = -toe * .307
  }
  return (bob, shift, bikeMatrix = identity) => {
    hip[0] = -.516 + shift
    hip[1] = 2.165 + bob
    const foot = vec(ankle).applyQuaternion(pedal.quaternion).add(pedal.position).applyMatrix4(bikeMatrix)
    const delta = foot.clone().sub(vec(hip))
    const length = delta.length()
    const bend = Math.sqrt(Math.max(0, .896 ** 2 - length ** 2 / 4))
    const knee = vec(hip).addScaledVector(delta, .5).addScaledVector(new THREE.Vector3(-delta.y, delta.x, 0).normalize(), bend)
    knee.z = side * .395
    joint.position.copy(knee)
    connect(shin, knee.toArray(), foot.toArray(), .075)
    connect(thigh, hip, knee.toArray(), .167)
    thigh.scale.y = thigh.scale.y * .568
  }
}

export function createPelican(parent, pedals, appearance = 'kit.classic') {
  const preset = KIT_PRESETS[appearance] || KIT_PRESETS['kit.classic']
  const palette = {
    primary: paint(preset.primary, .49),
    dark: paint(preset.dark, .49),
    shade: paint(preset.shade, .49)
  }
  const body = group(parent)
  loft(body, white, [[-1.719, 2.731, 0, 0], [-1.418, 2.616, .216, .285], [-1.044, 2.491, .408, .499], [-.589, 2.471, .545, .603], [-.174, 2.503, .561, .576], [.234, 2.571, .423, .445], [.429, 2.592, .233, .305], [.489, 2.625, 0, 0]])
  for (const side of [-1, 0, 1]) {
    const feather = oval(body, side ? 0xe0e7ed : 0xfaf7e7, [-1.406, 2.74, side * .146], [.465 - Math.abs(side) * .075, .119, .129], -.34)
    feather.rotation.y = side * .26
  }
  const neck = group(body, [.25, 2.45, 0])
  loft(neck, white, [[-.113, -.202, 0, 0], [.153, -.302, .541, .506], [.425, -.317, .503, .459], [.67, -.248, .4, .398], [.89, -.144, .424, .43], [1.138, .006, .547, .518], [1.32, .02, 0, 0]], true)
  const wings = []
  for (const side of [-1, 1]) {
    const wing = group(body, [grips[0], grips[1], side * grips[2]])
    wing.scale.z = side
    loft(wing, 0xe3ecf2, [[-1.74, .411, 0, 0, .032], [-1.562, .417, .176, .124, .089], [-1.27, .382, .257, .168, .124], [-.94, .273, .217, .143, .163], [-.559, .129, .145, .113, .104], [-.183, .079, .113, .123, .036], [.019, .066, .107, .123, 0], [.11, .015, 0, 0, 0]])
    for (let index = 0; index < 3; index++) {
      oval(wing, index === 2 ? 0xc9d9e4 : 0xf5f8f7, [-1.28 - index * .065, .496 - index * .1, .202 - .01 * index], [.384 - index * .052, .126, .089], -.242 + index * .10)
      oval(wing, white, [.016 - index * .008, .039, .076 - index * .078], [.119, .099, .061], -.322)
    }
    wings.push(wing)
  }
  const { head, shades, hat } = createHead(body, palette)
  const ribbons = scarf(body, palette)
  const legs = pedals.map((pedal, index) => leg(parent, pedal, index ? 1 : -1))
  const grip = new THREE.Vector3()
  const axis = new THREE.Vector3(0, 0, 1)
  const shoulder = new THREE.Vector3(-1.39, .392, 0)
  const spread = new THREE.Vector3()
  const update = (phase, jump, impact, crash, slide = null, bikeMatrix = identity, squash = 0, diving = false) => {
    const tuck = slide?.tuck ?? 0
    const diveAmt = diving ? 1 : 0
    const bob = .027 * Math.sin(2 * phase - .42) * (1 - jump.lock) * (1 - tuck) + jump.crouch - .22 * squash - .08 * diveAmt
    const lean = jump.lean - .19 * impact - .14 * squash - .15 * diveAmt
    const shift = jump.shift + .22 * impact + .09 * squash + .06 * diveAmt
    neck.position.set(.25 + .06 * tuck, 2.45 + .16 * tuck, 0)
    neck.rotation.z = -Math.PI / 2 * tuck
    neck.scale.set(1 - .45 * tuck, 1 + .1 * tuck, 1 - .42 * tuck)
    ribbons.knot.position.set(-.207 + 1.207 * tuck, 3.09 - .47 * tuck, 0)
    body.rotation.z = lean
    body.position.set(shift + 2.165 * Math.sin(lean), bob + 2.165 * (1 - Math.cos(lean)), 0)
    const flap = THREE.MathUtils.smoothstep(crash, .03, .34) * (1 - THREE.MathUtils.smoothstep(crash, .91, 1.4))
    const toss = Math.max(0, 1 - ((crash - .52) / .41) ** 2)
    const slip = THREE.MathUtils.smoothstep(crash, .14, .53)
    head.position.set(.256 + 2.144 * tuck, 3.66 - 1.5 * tuck, 0)
    head.rotation.z = .022 * Math.sin(2 * phase - 1.15) - lean * .6 - jump.angle * .55 + .12 * flap - .52 * tuck - .18 * squash - .14 * diveAmt
    head.rotation.y = -.135 - .76 * THREE.MathUtils.smoothstep(crash, .17, .81)
    hat.position.set(-.091 + .31 * toss, .364 + .764 * toss + .075 * squash, 0)
    hat.rotation.z = .128 + .65 * toss - .09 * slip - .13 * squash
    shades.position.set(.58 + .166 * slip, .139 - .091 * slip, 0)
    shades.rotation.x = .16 * slip
    for (const wing of wings) {
      const side = Math.sign(wing.scale.z)
      const target = vec([grips[0], grips[1], side * grips[2]]).applyMatrix4(bikeMatrix)
      grip.set(target.x - body.position.x, target.y - body.position.y, 0).applyAxisAngle(axis, -lean)
      wing.position.set(grip.x, grip.y, target.z)
      grip.set(target.x + shoulder.x - grip.x, target.y + shoulder.y - grip.y, 0)
      wing.rotation.z = Math.atan2(grip.y, grip.x) - Math.atan2(shoulder.y, shoulder.x)
      wing.scale.x = grip.length() / shoulder.length()
      wing.rotation.y = -Math.sign(wing.scale.z) * flap * 1.31
      wing.rotation.z += flap * (.65 + .25 * Math.sin(crash * 18))
      if (flap) {
        const base = spread.copy(shoulder).multiply(wing.scale).applyEuler(wing.rotation)
        wing.position.set(target.x + shoulder.x - base.x, target.y + shoulder.y - base.y, target.z - base.z)
      } else wing.position.z = target.z
    }
    for (const move of ribbons) move(phase)
    for (const move of legs) move(bob - .516 * Math.sin(lean), shift + .516 * (1 - Math.cos(lean)), bikeMatrix)
  }
  update.setAppearance = (id = 'kit.classic') => {
    const next = KIT_PRESETS[id] || KIT_PRESETS['kit.classic']
    palette.primary.color.setHex(next.primary)
    palette.dark.color.setHex(next.dark)
    palette.shade.color.setHex(next.shade)
  }
  return update
}
