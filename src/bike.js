import { group, ring, rod, tube, oval, box, paint, loft, surface, tau } from './geometry.js'

const silver = paint(0xe4edf1, .25, .46)
const steel = paint(0x63778a, .32, .43)
const rubber = 0x202831
const leather = 0xa44722
const gold = paint(0xffbd52, .32, .25)
const ivory = 0xffefcb
export const BIKE_PRESETS = {
  'bike.mint': { primary: 0x43dcb3, trim: 0x168f80 },
  'bike.coral': { primary: 0xff7667, trim: 0xc2444c },
  'bike.navy': { primary: 0x315c9f, trim: 0x18346a }
}
export const crank = [-.16, .73, 0]
export const radius = .82
export const axle = 1.37
export const grips = [.77, 2.23, .43]

function wheel(bike, direction, palette) {
  const hub = group(bike, [direction * axle, radius, 0])
  const spinning = group(hub)
  ring(spinning, rubber, [0, 0, 0], .751, .069)
  ring(spinning, ivory, [0, 0, 0], .719, .062)
  ring(spinning, silver, [0, 0, 0], .658, .023)
  ring(spinning, steel, [0, 0, 0], .638, .009)
  rod(spinning, silver, [0, 0, -.125], [0, 0, .125], .062)
  for (const side of [-1, 1]) {
    ring(spinning, palette.trim, [0, 0, side * .066], .072, .017)
    oval(hub, silver, [0, 0, side * .138], [.052, .052, .027])
  }
  for (let index = 0; index < 24; index++) {
    const angle = index * tau / 24
    const side = index % 2 ? 1 : -1
    const spoke = rod(spinning, steel, [.065 * Math.cos(angle + side), .065 * Math.sin(angle + side), side * .065],
      [.645 * Math.cos(angle), .645 * Math.sin(angle), 0], .0055)
    spoke.castShadow = false
  }
  rod(spinning, rubber, [0, -.64, 0], [0, -.58, 0], .013)
  const start = direction > 0 ? .78 : .89
  const length = direction > 0 ? 2.23 : 2.46
  surface(hub, palette.primary, 72, 18, (along, across) => {
    const angle = start + along * length
    const distance = .821 + .08 * Math.sin(Math.PI * across)
    return [distance * Math.cos(angle), distance * Math.sin(angle), .094 * Math.cos(across * Math.PI)]
  })
  for (const side of [-1, 1]) {
    ring(hub, palette.primary, [0, 0, .094 * side], .825, .014, length).rotation.z = start
    const angle = start + (direction > 0 ? length - .12 : length - .2)
    rod(hub, steel, [0, 0, side * .11], [.84 * Math.cos(angle), .84 * Math.sin(angle), side * .085], .012)
  }
  return spinning
}

export function createBike(parent, appearance = 'bike.mint') {
  const preset = BIKE_PRESETS[appearance] || BIKE_PRESETS['bike.mint']
  const mint = paint(preset.primary, .29, .14)
  const trim = paint(preset.trim, .37, .22)
  const bike = group(parent)
  const wheels = [-1, 1].map(direction => wheel(bike, direction, { primary: mint, trim }))
  const seat = [-.56, 1.74, 0]
  rod(bike, silver, seat, [-.65, 1.985, 0], .043)
  rod(bike, mint, crank, seat, .065)
  rod(bike, mint, [-.53, 1.65, 0], [.848, 1.805, 0], .061)
  rod(bike, mint, crank, [.894, 1.68, 0], .071)
  rod(bike, mint, [.912, 1.625, 0], [.815, 1.91, 0], .086)
  rod(bike, ivory, [.848, 1.815, 0], [.876, 1.731, 0], .088)
  rod(bike, trim, [-.54, 1.69, 0], [-.565, 1.75, 0], .074)
  for (const side of [-1, 1]) {
    const rear = [-axle, radius, side * .118]
    rod(bike, mint, rear, [-.16, .73, .063 * side], .039)
    rod(bike, mint, rear, [-.54, 1.69, .045 * side], .037)
    tube(bike, mint, [[.897, 1.664, 0], [.921, 1.628, .132 * side], [1.22, .987, .13 * side], [axle, radius, .12 * side]], .045)
    tube(bike, silver, [[.89, 2.09, 0], [.98, 2.09, .27 * side], [.96, 2.19, .42 * side], [.78, 2.23, .43 * side]], .033)
    rod(bike, leather, [.63, 2.23, .43 * side], [.91, 2.23, .43 * side], .054)
    oval(bike, gold, [.635, 2.23, .43 * side], [.024, .055, .055])
    rod(bike, silver, [.87, 2.23, .43 * side], [.92, 2.23, .43 * side], .056)
    tube(bike, steel, [[.9, 2.2, .43 * side], [.92, 2.12, .47 * side], [.73, 2.135, .49 * side]], .015)
  }
  tube(bike, silver, [[.82, 1.892, 0], [.782, 2.038, 0], [.89, 2.09, 0]], .046)
  rod(bike, steel, [.821, 1.893, 0], [.8, 1.953, 0], .079)
  tube(bike, rubber, [[.9, 2.16, .43], [1.35, 2.06, .34], [1.34, 1.65, .19], [.966, 1.532, .13]], .012)
  tube(bike, rubber, [[.9, 2.16, -.43], [1.11, 1.85, -.27], [.75, 1.64, -.105], [-.5, 1.63, -.055]], .011)
  rod(bike, silver, [.84, 1.84, 0], [1.25, 1.86, 0], .024)
  oval(bike, mint, [1.24, 1.915, 0], [.18, .14, .14])
  rod(bike, silver, [1.33, 1.915, 0], [1.39, 1.915, 0], .135)
  oval(bike, 0xffedac, [1.39, 1.915, 0], [.055, .112, .112])
  oval(bike, rubber, [-.655, 1.97, 0], [.27, .06, .16])
  loft(bike, leather, [[-1.05, 2.02, 0, 0], [-1, 2.03, .08, .15], [-.8, 2.02, .11, .25], [-.53, 2, .084, .16], [-.28, 1.99, .055, .079], [-.24, 1.99, 0, 0]])
  const drive = group(bike, crank)
  rod(drive, steel, [0, 0, -.17], [0, 0, .17], .084)
  ring(drive, steel, [0, 0, .15], .237, .023)
  ring(drive, silver, [0, 0, .166], .209, .021)
  for (let index = 0; index < 5; index++) {
    const angle = index * tau / 5
    rod(drive, silver, [0, 0, .15], [.212 * Math.cos(angle), .212 * Math.sin(angle), .15], .024)
  }
  ring(bike, steel, [-axle, radius, .15], .105, .02)
  for (const side of [-1, 1]) {
    rod(bike, rubber, [-axle, radius + side * .115, .15], [crank[0], crank[1] + side * .248, .15], .014)
    rod(drive, silver, [0, 0, side * .2], [.34 * side, 0, side * .2], .035)
    rod(drive, steel, [.34 * side, 0, side * .2], [.34 * side, 0, side * .38], .028)
    oval(drive, steel, [0, 0, side * .216], [.067, .067, .029])
    oval(drive, silver, [0, 0, side * .24], [.037, .037, .012])
  }
  const pedals = [-1, 1].map(side => {
    const pedal = group(bike)
    box(pedal, rubber, [0, 0, 0], [.22, .065, .23], .02)
    box(pedal, gold, [0, 0, .115 * side], [.136, .032, .008], .004)
    return pedal
  })
  return { root: bike, pedals, setAppearance(id = 'bike.mint') {
    const next = BIKE_PRESETS[id] || BIKE_PRESETS['bike.mint']
    mint.color.setHex(next.primary)
    trim.color.setHex(next.trim)
  }, update(angle, distance) {
    for (const wheel of wheels) wheel.rotation.z = -distance / radius
    drive.rotation.z = -angle
    pedals.forEach((pedal, index) => {
      const side = index ? 1 : -1
      pedal.position.set(crank[0] + .34 * side * Math.cos(angle), crank[1] - .34 * side * Math.sin(angle), .37 * side)
      pedal.rotation.z = -.12 - .19 * Math.cos(angle) * side
    })
  } }
}
