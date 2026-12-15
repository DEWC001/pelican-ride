import './style.css'
import * as THREE from 'three'
import { group, mesh, tau } from './geometry.js'
import { createBike } from './bike.js'
import { createPelican } from './pelican.js'
import { createCoast } from './coast.js'
import { createCity } from './city.js'
import { Ride, units, duration } from './ride.js'
import { createCourse } from './course.js'
import { createEffects } from './effects.js'
import { createRoute } from './route.js'

const select = selector => document.querySelector(selector)
const canvas = select('#ride')
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.VSMShadowMap
const world = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(26, 1, .1, 300)
const rider = group(world)
const bike = createBike(rider)
const pedal = createPelican(rider, bike.pedals)
const coast = createCoast(world, rider)
const city = createCity(world)
const course = createCourse(world)
const effects = createEffects(world, rider)
const route = createRoute(world)
const ride = new Ride()
const sky = new THREE.HemisphereLight(0xe2f3ff, 0xe5e9fa, 2.17)
world.add(sky)
const sun = new THREE.DirectionalLight(0xfff0d4, 1.68)
sun.position.set(4, 8, 4)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.radius = 9
sun.shadow.blurSamples = 8
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: .1, far: 24 })
sun.shadow.normalBias = .018
sun.shadow.bias = -.00015
world.add(sun)
const rim = new THREE.DirectionalLight(0xfff9eb, 1.87)
rim.position.set(-4, 5, -4)
world.add(rim)
const daylight = sun.color.clone(), golden = new THREE.Color(0xffa351)

const blot = document.createElement('canvas')
blot.width = blot.height = 128
const brush = blot.getContext('2d')
const shade = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
shade.addColorStop(0, '#fff')
shade.addColorStop(.47, '#ffffff90')
shade.addColorStop(1, '#ffffff00')
brush.fillStyle = shade
brush.fillRect(0, 0, 128, 128)
const shadowMap = new THREE.CanvasTexture(blot)
function shadow(horizontal, depth, width, height, opacity) {
  const node = mesh(world, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: shadowMap, color: 0x594639, transparent: true, opacity, depthWrite: false }), [horizontal, .001, depth])
  node.rotation.x = -Math.PI / 2
  node.castShadow = false
  node.receiveShadow = false
  return node
}
const bodyShadow = shadow(-.21, -.14, 5.9, 1.75, .24)
const rearShadow = shadow(-1.37, 0, 1.32, .59, .45)
const frontShadow = shadow(1.37, 0, 1.32, .59, .45)

const initial = { yaw: .39, pitch: .03, zoom: 1 }
const target = { ...initial }, view = { ...initial }
const clamp = THREE.MathUtils.clamp
const mix = THREE.MathUtils.lerp
const shortestTurn = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
const followPosition = new THREE.Spherical()
const orbitHeight = 2.21
let span, offset, needFrame = true
function resize() {
  needFrame = true
  const width = innerWidth, height = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  const stacked = width <= 650 && height > 570
  span = Math.max(6.46, 5.27 / camera.aspect, 4.75 * height / Math.max(210, height - (stacked ? 248 : 155)))
  offset = stacked ? Math.max(.055, 76 / height) : .061
  camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize', resize)

const pointers = new Map()
let tap
function separation() {
  const [first, second] = pointers.values()
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
}
function zoomBy(factor) { target.zoom = clamp(target.zoom * factor, .61, 2.4) }
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return
  if (ride.mode === 'race') {
    if (event.isPrimary) ride.hop()
    return
  }
  if (ride.mode !== 'free') return
  tap = pointers.size === 0 ? event : null
  canvas.setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, event)
})
canvas.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  if (tap && Math.hypot(tap.clientX - event.clientX, tap.clientY - event.clientY) > 5) tap = null
  const distance = pointers.size === 2 ? separation() : 0
  pointers.set(event.pointerId, event)
  if (distance) zoomBy(separation() / distance)
  else if (pointers.size === 1) {
    target.yaw -= (event.clientX - previous.clientX) * tau / Math.min(800, innerWidth * 1.6)
    target.pitch = clamp(target.pitch + (event.clientY - previous.clientY) * .004, -.062, .68)
  }
})
canvas.addEventListener('pointerup', event => {
  if (tap?.pointerId === event.pointerId && pointers.has(event.pointerId)) ride.hop()
})
canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId))
canvas.addEventListener('wheel', event => {
  event.preventDefault()
  if (ride.mode !== 'free') return
  zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .036 : .00125)))
}, { passive: false })
select('#reset').onclick = () => {
  view.yaw = initial.yaw + Math.atan2(Math.sin(view.yaw - initial.yaw), Math.cos(view.yaw - initial.yaw))
  Object.assign(target, initial)
}

let lastTime = performance.now()
const slider = select('#speed')
function toggle(button, active, label) {
  button.classList.toggle('active', active)
  button.title = label
  button.setAttribute('aria-label', label)
}
function showSpeed() {
  const speed = Math.round(ride.speed)
  if (speed > Number(slider.max)) slider.max = Math.ceil(speed / 20) * 20
  if (slider.valueAsNumber !== speed) slider.value = speed
  select('output').value = speed
  slider.style.setProperty('--percent', `${100 * (speed - 1) / (slider.max - 1)}%`)
}
slider.oninput = () => {
  needFrame = true
  ride.setFreeSpeed(slider.valueAsNumber)
  showSpeed()
}
select('#play').onclick = event => {
  ride.paused = !ride.paused
  needFrame = true
  toggle(event.currentTarget, ride.paused, ride.paused ? '继续骑行' : '暂停骑行')
}
const main = select('main')
const overlay = select('.overlay')
const cue = select('#cue')
const milestone = select('#milestone')
let milestoneUntil = 0
let lastHundred = 0
let recordShown = false
const recordKey = 'pelican-ride.best.v2'
let best = 0
try { best = Number(localStorage.getItem(recordKey)) || 0 } catch {}
select('#best').textContent = `${best} m`

function enter(mode) {
  pointers.clear()
  tap = null
  const launch = ride.mode === 'free' && mode === 'race'
  const turn = shortestTurn(followPosition.theta - view.yaw)
  ride.reset(mode, launch ? 1.05 + Math.abs(turn) * .3 : 0)
  main.classList.toggle('launching', launch)
  main.dataset.mode = mode
  main.querySelector('header').inert = false
  overlay.hidden = true
  cue.hidden = true
  milestone.hidden = true
  milestoneUntil = 0
  lastHundred = 0
  recordShown = false
  if (mode === 'free') {
    Object.assign(view, initial)
    slider.max = 40
    showSpeed()
  }
  Object.assign(target, view)
  toggle(select('#play'), false, '暂停骑行')
  canvas.setAttribute('aria-label', mode === 'race' ? '点击画面或按空格跳跃，按 P 暂停' : '鹈鹕骑行，拖拽环视，滚轮缩放，点击跳跃')
  canvas.focus({preventScroll:true})
  needFrame = true
  lastTime = performance.now()
}

function summary() {
  const meters = Math.floor(ride.meters)
  const record = !ride.paused && meters > best
  if (record) {
    best = meters
    select('#best').textContent = `${best} m`
    try { localStorage.setItem(recordKey, String(best)) } catch {}
  }
  cue.hidden = true
  main.querySelector('header').inert = true
  overlay.hidden = false
  overlay.classList.toggle('record', record)
  select('#result').textContent = ride.paused ? '挑战暂停' : record ? '刷新最远纪录！' : '本次骑行结束'
  select('#score').textContent = meters
  select('#passed').textContent = `成功越障 ${ride.cleared} 次`
  select('#perfect').textContent = `完美 ${ride.perfect} 次`
  select('#topSpeed').textContent = `最高 ${Math.round(ride.speed)} km/h`
  select('#continue').textContent = ride.paused ? '继续挑战' : '再骑一次'
  select('#continue').focus({preventScroll:true})
}

function pause() {
  if (ride.mode !== 'race' || ride.paused) return
  ride.paused = true
  needFrame = true
  summary()
}

function resume() {
  if (ride.mode === 'over') return enter('race')
  ride.paused = false
  main.querySelector('header').inert = false
  overlay.hidden = true
  lastTime = performance.now()
  canvas.focus({preventScroll:true})
}

select('#start').onclick = () => enter('race')
select('#back').onclick = () => enter('free')
select('#pause').onclick = pause
select('#continue').onclick = resume
document.addEventListener('keydown', event => {
  if (event.code === 'KeyP' && ride.mode === 'race' && !event.repeat) {
    ride.paused ? resume() : pause()
  }
  if (event.code !== 'Space' || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.target.matches('button:focus-visible, input') && !event.repeat && !(ride.mode === 'race' && !ride.paused)) return
  event.preventDefault()
  if (event.repeat) return
  if (!overlay.hidden) resume()
  else ride.hop()
})

function updateHud() {
  const meters = Math.floor(ride.meters)
  select('#meters').textContent = meters
  select('#velocity').textContent = `${Math.round(ride.speed)} km/h`
  const hundred = Math.floor(meters / 100)
  const record = !recordShown && best > 0 && meters > best
  if (hundred !== lastHundred || record) {
    lastHundred = hundred
    if (record) recordShown = true
    milestoneUntil = ride.elapsed + 1.28
    milestone.classList.toggle('record', record)
    milestone.textContent = record ? '刷新最远纪录！' : `${hundred * 100} m  达成！`
    select('.distance').animate([{transform:'scale(1)'}, {transform:'scale(1.19)'}, {transform:'scale(1)'}], 370)
    chime(784, 1175, .22)
  }
  milestone.hidden = ride.elapsed >= milestoneUntil
  const lead = ride.upcoming.arrival - ride.elapsed
  const ready = ride.airTime >= duration && lead <= (ride.cleared ? .59 : .64) && lead > .32
  cue.className = ''
  cue.hidden = false
  if (ready) {
    cue.className = 'now'
    cue.textContent = '↑  现在跳！'
  } else if (ride.flash > 0) {
    const chain = ride.cleared % 5 === 0
    cue.className = chain ? 'chain' : ride.lastPerfect ? 'perfect' : 'clear'
    const praise = ride.lastPerfect ? 'Perfect!' : chain ? 'Nice!' : '越障成功'
    cue.textContent = `${praise}  ${chain ? '连过 ' : '× '}${ride.cleared}`
  } else if (!ride.cleared && ride.airTime >= duration && lead > .64) {
    cue.textContent = lead > 1.6 ? '点击画面或按空格跳跃' : '前方木板，准备起跳'
  } else cue.hidden = true
}
const fullscreen = select('#fullscreen')
function immersive(active) {
  document.body.classList.toggle('immersive', active)
  toggle(fullscreen, active, active ? '退出沉浸模式' : '全屏')
}
fullscreen.onclick = async () => {
  if (document.body.classList.contains('immersive')) return immersive(false)
  if (!document.fullscreenEnabled) return immersive(true)
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    if (!document.fullscreenElement) immersive(true)
  }
}
document.addEventListener('fullscreenchange', () => toggle(fullscreen, !!document.fullscreenElement, document.fullscreenElement ? '退出全屏' : '全屏'))
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('immersive')) immersive(false)
})
let audio, gain, filter, output, audible = false
function chime(start, end, length, delay = 0) {
  if (!audible) return
  const note = audio.createOscillator()
  const volume = audio.createGain()
  const now = audio.currentTime + delay
  note.frequency.setValueAtTime(start, now)
  note.frequency.exponentialRampToValueAtTime(end, now + length)
  volume.gain.setValueAtTime(.001, now)
  volume.gain.linearRampToValueAtTime(.065, now + .01)
  volume.gain.exponentialRampToValueAtTime(.001, now + length)
  note.connect(volume).connect(output)
  note.start(now)
  note.stop(now + length)
}
select('#sound').onclick = event => {
  if (!audio) {
    audio = new AudioContext()
    const wind = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
    const data = wind.getChannelData(0)
    for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1
    const source = audio.createBufferSource()
    source.buffer = wind
    source.loop = true
    filter = audio.createBiquadFilter()
    gain = audio.createGain()
    output = audio.createGain()
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(output).connect(audio.destination)
    source.start()
  }
  audio.resume()
  audible = !audible
  output.gain.setTargetAtTime(audible ? 1 : 0, audio.currentTime, .009)
  needFrame = true
  toggle(event.currentTarget, audible, audible ? '关闭音效' : '开启音效')
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  lastTime = performance.now()
  if (audio) document.hidden ? audio.suspend() : audio.resume()
})

function updateCamera(jump, speed) {
  const blend = ride.mode === 'free' ? 0 : ride.blend
  const portrait = clamp((1.3 - camera.aspect) / .9, 0, 1)
  const bounce = jump.height * .18 - jump.land * .062
  followPosition.setFromCartesianCoords(-10.4 - portrait * .7, 4.6 + portrait * .74 + bounce - orbitHeight, 6.17 - portrait * 3.38)
  const closeUp = THREE.MathUtils.smoothstep(ride.crash, 0, .69)
  const yaw = view.yaw + shortestTurn(followPosition.theta - view.yaw) * blend + closeUp * 1.18
  const polar = mix(Math.PI / 2 - view.pitch, followPosition.phi, blend)
  const front = Math.sin(view.yaw) ** 2
  const framing = span * (1 + front * (.068 + .24 * view.pitch)) / view.zoom
  const freeFov = THREE.MathUtils.radToDeg(2 * Math.atan(framing / 28))
  const raceFov = 45 + portrait * 9 + 9 * Math.tanh((speed - 18) / 50)
  const pullBack = 1 - (1 - blend) ** 2
  camera.fov = mix(mix(freeFov, raceFov, freeFov < raceFov ? pullBack : blend), 35 + portrait * 17, closeUp)
  camera.position.setFromSphericalCoords(mix(14, followPosition.radius, blend), polar, yaw)
  const center = orbitHeight + jump.height * .87 * (1 - blend)
  camera.position.y += center
  camera.near = ride.crash ? Math.max(.1, camera.position.z - 5.23) : .1
  camera.setViewOffset(innerWidth, innerHeight, 0, offset * innerHeight * (1 - blend), innerWidth, innerHeight)
  camera.lookAt(5.8 * blend ** 4 * (1 - closeUp), mix(center, 2.85 - portrait * .38 + bounce, blend), 0)
  return yaw
}

function render(time) {
  const delta = clamp((time - lastTime) / 1000, 0, .08)
  lastTime = time
  if ((ride.paused || ride.mode === 'over') && !needFrame && Object.keys(view).every(key => Math.abs(target[key] - view[key]) < 1e-7)) return
  needFrame = false
  const previous = ride.mode
  const cleared = ride.cleared
  const dust = ride.dust
  const airTime = ride.airTime
  const previousSpeed = ride.speed
  ride.advance(delta)
  if (ride.cleared !== cleared) {
    chime(660, ride.lastPerfect ? 1320 : 990, .17)
    if (ride.lastPerfect) chime(988, 1318, .16, .09)
    if (ride.cleared % 5 === 0) chime(1318, 1760, .2, .18)
  }
  if ((airTime === 0 && ride.airTime > 0) || ride.airTime < airTime) chime(225, 620, .15)
  if (Math.floor(ride.speed / 5) > Math.floor(previousSpeed / 5)) chime(370, 555, .22)
  if (ride.dust < dust) chime(132, 54, .109)
  if (previous !== ride.mode) {
    if (ride.mode === 'crash') chime(215, 63, .34)
    main.dataset.mode = ride.mode
    cue.hidden = true
    if (ride.mode === 'over') summary()
  }
  const { jump, speed, phase, mode } = ride
  const playing = !ride.paused && mode !== 'crash' && mode !== 'over'
  const distance = ride.travel * units
  if (mode === 'free' && slider.valueAsNumber !== Math.round(speed)) showSpeed()
  if (mode === 'race' && playing && !ride.remaining) {
    main.classList.remove('launching')
    updateHud()
  }
  const impact = Math.sin(Math.min(1, ride.crash / .85) * Math.PI) ** 2
  const settle = 1 - THREE.MathUtils.smoothstep(ride.crash, .1, .78)
  rider.rotation.z = jump.angle * settle - impact * .32
  rider.position.y = jump.height * settle + impact * .475
  bodyShadow.material.opacity = .24 / (1 + jump.height)
  bodyShadow.scale.setScalar(1 + jump.height * .24)
  frontShadow.material.opacity = .45 * Math.max(0, 1 - jump.front * 1.7)
  rearShadow.material.opacity = .45 * Math.max(0, 1 - jump.rear * 1.7)
  bike.update(phase, distance)
  pedal(phase, jump, impact, ride.crash)
  course(ride)
  for (const key in view) {
    view[key] = THREE.MathUtils.damp(view[key], target[key], 16, delta)
    if (Math.abs(view[key] - target[key]) < 1e-6) view[key] = target[key]
  }
  const turns = Math.trunc(view.yaw / tau)
  view.yaw -= turns * tau
  target.yaw -= turns * tau
  const yaw = updateCamera(jump, speed)
  effects(ride, camera)
  if (audio) {
    const wind = Math.tanh(speed / 70)
    filter.frequency.setTargetAtTime(340 + wind * 1260 + 75 * Math.sin(distance * .9), audio.currentTime, .08)
    gain.gain.setTargetAtTime(audible && playing ? .035 + wind * .168 : 0, audio.currentTime, .1)
  }
  const warmth = route(ride)
  sun.color.copy(daylight).lerp(golden, warmth)
  sky.intensity = 2.17 - .52 * warmth
  coast(distance, speed, yaw, warmth)
  city(distance)
  renderer.render(world, camera)
}
renderer.setAnimationLoop(render)
