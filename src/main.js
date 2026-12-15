import './style.css'
import * as THREE from 'three'
import { group, mesh, tau } from './geometry.js'
import { createBike } from './bike.js'
import { createPelican } from './pelican.js'
import { createCoast } from './coast.js'
import { createCity } from './city.js'
import { Ride, units, duration } from './ride.js'
import { createCourse } from './course.js'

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
let span, offset, needFrame = true
function resize() {
  needFrame = true
  const width = innerWidth, height = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  span = Math.max(6.46, 5.27 / camera.aspect, 4.75 * height / Math.max(210, height - 155))
  offset = camera.aspect < .8 ? .032 : .061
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
slider.oninput = () => {
  needFrame = true
  ride.freeSpeed = slider.valueAsNumber
  select('output').value = ride.freeSpeed
  slider.style.setProperty('--percent', `${100 * (ride.freeSpeed - 1) / 39}%`)
}
select('#play').onclick = event => {
  ride.paused = !ride.paused
  needFrame = true
  toggle(event.currentTarget, ride.paused, ride.paused ? '继续骑行' : '暂停骑行')
}
const main = select('main')
const overlay = select('.overlay')
const cue = select('#cue')
const recordKey = 'pelican-ride.best.v2'
let best = 0
try { best = Number(localStorage.getItem(recordKey)) || 0 } catch {}
select('#best').textContent = `${best} m`

function enter(mode) {
  pointers.clear()
  tap = null
  ride.reset(mode)
  main.dataset.mode = mode
  main.querySelector('header').inert = false
  overlay.hidden = true
  cue.hidden = true
  Object.assign(view, initial)
  Object.assign(target, initial)
  toggle(select('#play'), false, '暂停骑行')
  canvas.setAttribute('aria-label', mode === 'race' ? '点击画面或按空格跳跃，按 P 暂停' : '鹈鹕骑行，进入自由骑行可环视和缩放')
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
  select('#result').textContent = ride.paused ? '挑战暂停' : record ? '刷新最远纪录！' : '本次骑行结束'
  select('#score').textContent = meters
  select('#passed').textContent = `成功越障 ${ride.cleared} 次`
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
select('#free').onclick = () => enter('free')
select('#home').onclick = select('#back').onclick = () => enter('home')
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
  else if (ride.mode === 'home') enter('race')
  else ride.hop()
})

function updateHud() {
  select('#meters').textContent = Math.floor(ride.meters)
  select('#velocity').textContent = `${Math.round(ride.speed)} km/h`
  const lead = (ride.upcoming.at - ride.meters) / (ride.speed / 3.6)
  const ready = ride.airTime >= duration && lead <= (ride.cleared ? .59 : .64) && lead > .32
  cue.className = ''
  cue.hidden = false
  if (ride.flash > 0) {
    cue.className = 'clear'
    cue.textContent = `越障成功  × ${ride.cleared}`
  } else if (ready) {
    cue.className = 'now'
    cue.textContent = '↑  现在跳！'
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
let audio, gain, filter, audible = false
function chime(start, end, length) {
  if (!audible) return
  const note = audio.createOscillator()
  const volume = audio.createGain()
  const now = audio.currentTime
  note.frequency.setValueAtTime(start, now)
  note.frequency.exponentialRampToValueAtTime(end, now + length)
  volume.gain.setValueAtTime(.001, now)
  volume.gain.linearRampToValueAtTime(.065, now + .01)
  volume.gain.exponentialRampToValueAtTime(.001, now + length)
  note.connect(volume).connect(audio.destination)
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
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start()
  }
  audio.resume()
  audible = !audible
  needFrame = true
  toggle(event.currentTarget, audible, audible ? '关闭音效' : '开启音效')
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  lastTime = performance.now()
  if (audio) document.hidden ? audio.suspend() : audio.resume()
})

function render(time) {
  const delta = clamp((time - lastTime) / 1000, 0, .08)
  lastTime = time
  if ((ride.paused || ride.mode === 'over') && !needFrame && Object.keys(view).every(key => Math.abs(target[key] - view[key]) < 1e-7)) return
  needFrame = false
  const previous = ride.mode
  const cleared = ride.cleared
  const dust = ride.dust
  ride.advance(delta)
  if (ride.cleared !== cleared) chime(660, 990, .17)
  if (ride.dust < dust) chime(132, 54, .109)
  if (previous !== ride.mode) {
    if (ride.mode === 'crash') chime(215, 63, .34)
    main.dataset.mode = ride.mode
    cue.hidden = true
    if (ride.mode === 'over') summary()
  }
  const { jump, speed, phase, meters, mode } = ride
  const playing = !ride.paused && mode !== 'crash' && mode !== 'over'
  const racing = mode !== 'home' && mode !== 'free'
  const distance = meters * units
  if (mode === 'race' && playing) updateHud()
  const impact = Math.sin(Math.min(1, ride.crash / .54) * Math.PI) ** 2
  rider.position.y = jump.height + impact * .187
  rider.rotation.z = jump.angle - impact * .13
  bodyShadow.material.opacity = .24 / (1 + jump.height)
  bodyShadow.scale.setScalar(1 + jump.height * .24)
  frontShadow.material.opacity = .45 * Math.max(0, 1 - jump.front * 1.7)
  rearShadow.material.opacity = .45 * Math.max(0, 1 - jump.rear * 1.7)
  bike.update(phase, distance)
  pedal(phase, jump, impact)
  course(ride)
  for (const key in view) {
    view[key] = THREE.MathUtils.damp(view[key], target[key], 16, delta)
    if (Math.abs(view[key] - target[key]) < 1e-6) view[key] = target[key]
  }
  const turns = Math.trunc(view.yaw / tau)
  view.yaw -= turns * tau
  target.yaw -= turns * tau
  if (racing) {
    const portrait = clamp((1.3 - camera.aspect) / .9, 0, 1)
    const bounce = jump.height * .18 - jump.land * .062
    camera.position.set(-10.4 - portrait * .7, 4.6 + portrait * .74 + bounce, 6.17 - portrait * 3.38)
    camera.fov = 45 + portrait * 9 + (speed - 18) * .18
    camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight)
    camera.lookAt(5.8, 2.85 - portrait * .38 + bounce, 0)
  } else {
    const front = Math.sin(view.yaw) ** 2
    const framing = span * (1 + front * (.068 + .24 * view.pitch)) / view.zoom
    const center = 2.21 + jump.height * .87
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(framing / 28))
    camera.setViewOffset(innerWidth, innerHeight, 0, offset * innerHeight, innerWidth, innerHeight)
    camera.position.setFromSphericalCoords(14, Math.PI / 2 - view.pitch, view.yaw)
    camera.position.y += center
    camera.lookAt(0, center, 0)
  }
  if (audio) {
    filter.frequency.setTargetAtTime(340 + speed * 18 + 75 * Math.sin(distance * .9), audio.currentTime, .08)
    gain.gain.setTargetAtTime(audible && playing ? .035 + speed * .0024 : 0, audio.currentTime, .1)
  }
  coast(distance, speed, racing ? -.99 : view.yaw)
  city(distance)
  renderer.render(world, camera)
}
renderer.setAnimationLoop(render)
