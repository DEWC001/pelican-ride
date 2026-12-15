import './style.css'
import * as THREE from 'three'
import { group, mesh, tau } from './geometry.js'
import { createBike } from './bike.js'
import { createPelican } from './pelican.js'
import { createCoast } from './coast.js'
import { createCity } from './city.js'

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
  const node = mesh(rider, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: shadowMap, color: 0x594639, transparent: true, opacity, depthWrite: false }), [horizontal, .001, depth])
  node.rotation.x = -Math.PI / 2
  node.castShadow = false
  node.receiveShadow = false
}
shadow(-.21, -.14, 5.9, 1.75, .24)
for (const side of [-1, 1]) shadow(1.37 * side, 0, 1.32, .59, .45)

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
function separation() {
  const [first, second] = pointers.values()
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
}
function zoomBy(factor) { target.zoom = clamp(target.zoom * factor, .61, 2.4) }
canvas.addEventListener('pointerdown', event => {
  canvas.setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, event)
})
canvas.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  const distance = pointers.size === 2 ? separation() : 0
  pointers.set(event.pointerId, event)
  if (distance) zoomBy(separation() / distance)
  else if (pointers.size === 1) {
    target.yaw -= (event.clientX - previous.clientX) * tau / Math.min(800, innerWidth * 1.6)
    target.pitch = clamp(target.pitch + (event.clientY - previous.clientY) * .004, -.062, .68)
  }
})
canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId))
canvas.addEventListener('wheel', event => {
  event.preventDefault()
  zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .036 : .00125)))
}, { passive: false })
select('#reset').onclick = () => {
  view.yaw = initial.yaw + Math.atan2(Math.sin(view.yaw - initial.yaw), Math.cos(view.yaw - initial.yaw))
  Object.assign(target, initial)
}

let playing = true, speed = 18, distance = 0, lastTime = performance.now()
const slider = select('#speed')
function toggle(button, active, label) {
  button.classList.toggle('active', active)
  button.title = label
  button.setAttribute('aria-label', label)
}
slider.oninput = () => {
  needFrame = true
  speed = slider.valueAsNumber
  select('output').value = speed
  slider.style.setProperty('--percent', `${100 * (speed - 1) / 39}%`)
}
select('#play').onclick = event => {
  playing = !playing
  needFrame = true
  toggle(event.currentTarget, !playing, playing ? '暂停骑行' : '继续骑行')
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
  lastTime = performance.now()
  if (audio) document.hidden ? audio.suspend() : audio.resume()
})

function render(time) {
  const delta = clamp((time - lastTime) / 1000, 0, .08)
  lastTime = time
  if (!playing && !needFrame && Object.keys(view).every(key => Math.abs(target[key] - view[key]) < 1e-7)) return
  needFrame = false
  if (playing) distance += speed / 3.6 * delta
  const phase = distance * tau / 4.82 + .52
  bike.update(phase, distance * 2.35)
  pedal(phase)
  for (const key in view) {
    view[key] = THREE.MathUtils.damp(view[key], target[key], 16, delta)
    if (Math.abs(view[key] - target[key]) < 1e-6) view[key] = target[key]
  }
  const turns = Math.trunc(view.yaw / tau)
  view.yaw -= turns * tau
  target.yaw -= turns * tau
  const front = Math.sin(view.yaw) ** 2
  const range = 14
  const framing = span * (1 + front * (.068 + .24 * view.pitch)) / view.zoom
  const center = 2.21
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(framing / (2 * range)))
  camera.setViewOffset(innerWidth, innerHeight, 0, offset * innerHeight, innerWidth, innerHeight)
  camera.position.setFromSphericalCoords(range, Math.PI / 2 - view.pitch, view.yaw)
  camera.position.y += center
  camera.lookAt(0, center, 0)
  if (audio) {
    filter.frequency.setTargetAtTime(340 + speed * 18 + 75 * Math.sin(distance * .9), audio.currentTime, .08)
    gain.gain.setTargetAtTime(audible && playing ? .035 + speed * .0024 : 0, audio.currentTime, .1)
  }
  coast(distance, speed, view.yaw)
  city(distance)
  renderer.render(world, camera)
}
renderer.setAnimationLoop(render)
