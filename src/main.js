import './style.css'
import * as THREE from 'three'
import { group, mesh, tau } from './geometry.js'
import { createBike } from './bike.js'
import { createPelican } from './pelican.js'
import { createCoast } from './coast.js'
import { createCity } from './city.js'
import { createCoins } from './coins.js'
import { createPowerups } from './powerups.js'
import { Ride, units, duration, laneChangeTime, slidePose, POWERUPS } from './ride.js'
import { createCourse } from './course.js'
import { createEffects } from './effects.js'
import { createRoute } from './route.js'
import { createProfileStore, ITEMS, ITEM_LIST, PROFILE_KEY } from './profile.js'
import { createInput } from './input.js'
import { sampleLighting } from './lighting.js'
import { roadHeight } from './terrain.js'
import { createAudioEngine } from './audio.js'

const select = selector => document.querySelector(selector)
const main = select('main')
const canvas = select('#ride')
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.VSMShadowMap
const world = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(26, 1, .1, 300)
const profile = createProfileStore()
const rider = group(world)
const bike = createBike(rider, profile.data.equipped.bike)
bike.root.rotation.order = 'YXZ'
const pedal = createPelican(rider, bike.pedals, profile.data.equipped.kit)
const coast = createCoast(world, rider)
const city = createCity(world)
const course = createCourse(world)
const coins = createCoins(world)
const powerups = createPowerups(world, rider)
const effects = createEffects(world, rider)
const route = createRoute(world)
const ride = new Ride()
const audioEngine = createAudioEngine()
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
const daySun = new THREE.Color(0xfff0d4)
const sunsetSun = new THREE.Color(0xffa351)
const moonSun = new THREE.Color(0xbcd0ff)
const dayRim = new THREE.Color(0xfff9eb)
const nightRim = new THREE.Color(0x9ab6ff)
const daySky = new THREE.Color(0xe2f3ff)
const nightSky = new THREE.Color(0x5f7fb5)
const dayGround = new THREE.Color(0xe5e9fa)
const nightGround = new THREE.Color(0x293652)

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

// ---------------------------------------------------------------------------
// DOM references and persistent profile UI
// ---------------------------------------------------------------------------
const header = select('header')
const footer = select('footer')
const summaryOverlay = select('#summaryOverlay')
const summaryPanel = select('.summary')
const garageOverlay = select('#garageOverlay')
const boardOverlay = select('#boardOverlay')
const storageWarning = select('#storageWarning')
const milestone = select('#milestone')
const cue = select('#cue')
const laneGuide = select('#laneGuide')
const powerupHud = select('#powerupHud')
const pickup = select('#pickup')
const coinHudEl = select('.coinHud')
const bestEl = select('#best')
const runCoinsEl = select('#runCoins')
const walletGarage = select('#walletGarage')
const walletEl = select('#wallet')
const scoreCoinsEl = select('#scoreCoins')
const resultEl = select('#result')
const scoreEl = select('#score')
const passedEl = select('#passed')
const perfectEl = select('#perfect')
const topSpeedEl = select('#topSpeed')
const rankLine = select('#rankLine')
const pauseWarning = select('#pauseWarning')
const settleWarning = select('#settleWarning')
const continueButton = select('#continue')
const retryButton = select('#retrySettle')
const viewBoardButton = select('#viewBoard')
const backButton = select('#back')
const garageButton = select('#garage')
const garageMessage = select('#garageMessage')
const bikeItems = select('#bikeItems')
const kitItems = select('#kitItems')
const detailName = select('#detailName')
const detailNote = select('#detailNote')
const detailStatus = select('#detailStatus')
const detailAction = select('#detailAction')
const trialBar = select('#trialBar')
const trialNote = select('#trialNote')
const lightAuto = select('#lightAuto')
const lightDay = select('#lightDay')
const bgmToggle = select('#bgmToggle')
const sfxToggle = select('#sfxToggle')
const boardList = select('#boardList')
const boardNoticeEl = select('#boardNotice')
const boardLegacy = select('#boardLegacy')
const boardEmpty = select('#boardEmpty')
const metersEl = select('#meters')
const velocityEl = select('#velocity')
const districtEl = select('#district')
const progressEl = select('#progress')
const slider = select('#speed')
summaryPanel.tabIndex = -1

const coarsePointer = matchMedia('(pointer: coarse)').matches
const PREVIEW = {
  'bike.mint': 'linear-gradient(135deg,#43dcb3,#168f80)',
  'bike.coral': 'linear-gradient(135deg,#ff7667,#c2444c)',
  'bike.navy': 'linear-gradient(135deg,#315c9f,#18346a)',
  'kit.classic': 'linear-gradient(135deg,#f52a27,#dc2025 60%,#fffcf0)',
  'kit.salt': 'linear-gradient(135deg,#2b86c4,#17629b 60%,#ffffff)',
  'kit.sunset': 'linear-gradient(135deg,#ff873c,#e85043 60%,#ffd15c)'
}
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false
})
function formatDate(iso) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '日期未知' : dateFormatter.format(date)
}

let best = profile.data.bestMeters
let trial = null
let selectedItem = profile.data.equipped.bike
let garageOpen = false
let boardOpen = false
let boardNotice = ''
let actionBusy = false
let milestoneUntil = 0
let lastHundred = 0
let recordShown = false
let lastCoins = 0
let pickupUntil = 0
let lastGuideKey = ''
let audioLastToLane = 0
let audioLastSliding = false
let audioLastSlideStart = -1
let audioLastGrounded = true
let audioLastDistrict = 0
let lastPowerupSeq = 0
let lastShieldBreakSeq = 0
let lastSmashSeq = 0
let lastLandSeq = 0
let lastDiveSeq = 0
let lastRampSeq = 0
let smoothPitch = 0
let smoothCamY = 0
let powerupBannerUntil = 0
let powerupBannerText = ''
let pendingRun = null
let settledRunId = null
let settlingRunId = null
let lastSettlement = null
let settleController = null
let settleTimer = 0

const cards = new Map()
function buildGarageCards() {
  for (const item of ITEM_LIST) {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'itemCard'
    card.dataset.item = item.id
    const swatch = document.createElement('span')
    swatch.className = 'swatch'
    swatch.style.background = PREVIEW[item.id] || '#ddd'
    const name = document.createElement('span')
    name.className = 'itemName'
    name.textContent = item.name
    const price = document.createElement('span')
    price.className = 'itemPrice'
    card.append(swatch, name, price)
    card.addEventListener('click', () => selectGarageItem(item.id))
    cards.set(item.id, card)
    ;(item.category === 'bike' ? bikeItems : kitItems).append(card)
  }
}

function applyAppearance() {
  const look = trial || profile.data.equipped
  bike.setAppearance(look.bike)
  pedal.setAppearance(look.kit)
  needFrame = true
}

function syncStorageWarning() {
  const warning = profile.warning
  storageWarning.hidden = !warning
  if (warning) {
    storageWarning.textContent = profile.corrupt
      ? `${warning} · 存档无法读取，原始数据已保留`
      : warning
  }
}

function syncInert() {
  const blocking = !summaryOverlay.hidden || garageOpen || boardOpen
  header.inert = blocking
  footer.inert = blocking
}

function syncProfileUI() {
  const data = profile.data
  best = data.bestMeters
  bestEl.textContent = `${Math.floor(best)} m`
  walletGarage.textContent = data.wallet
  if (!summaryOverlay.hidden && ride.paused) walletEl.textContent = data.wallet
  applyAppearance()
  updateGarageUI()
  updateBoardUI()
  syncStorageWarning()
}

function updateBoardUI() {
  const data = profile.data
  const scores = data.scores.slice(0, 10)
  boardList.replaceChildren()
  for (let index = 0; index < scores.length; index++) {
    const score = scores[index]
    const item = document.createElement('li')
    const rank = document.createElement('span')
    rank.className = 'boardRank'
    rank.textContent = String(index + 1)
    const info = document.createElement('div')
    info.className = 'boardInfo'
    const distance = document.createElement('strong')
    distance.textContent = `${score.meters} m`
    const meta = document.createElement('span')
    meta.className = 'boardMeta'
    meta.textContent = `${formatDate(score.endedAt)} · 完美 ${score.perfect} 次 · 金币 ${score.coins}`
    info.append(distance, meta)
    item.append(rank, info)
    boardList.append(item)
  }
  const hasLegacy = data.bestMeters > 0 && (scores.length === 0 || data.bestMeters > scores[0].meters)
  boardLegacy.hidden = !hasLegacy
  if (hasLegacy) boardLegacy.textContent = `历史最远：${data.bestMeters} m（旧纪录，无单局明细）`
  boardEmpty.hidden = scores.length > 0 || data.bestMeters > 0
  boardNoticeEl.hidden = !boardNotice
  if (boardNotice) boardNoticeEl.textContent = boardNotice
}

function updateGarageUI() {
  const data = profile.data
  const look = trial || data.equipped
  walletGarage.textContent = data.wallet
  for (const [id, card] of cards) {
    const item = ITEMS[id]
    const owned = data.owned.includes(id)
    const equipped = data.equipped[item.category] === id
    const worn = look[item.category] === id
    const price = card.querySelector('.itemPrice')
    price.textContent = !owned ? `${item.price} 金币` : equipped ? '已装备' : worn ? '试穿中' : '已拥有'
    card.classList.toggle('selected', id === selectedItem)
    card.classList.toggle('wearing', worn)
    card.setAttribute('aria-pressed', id === selectedItem ? 'true' : 'false')
    card.setAttribute('aria-label', `${item.name}，${!owned ? `${item.price} 金币` : equipped ? '已装备' : worn ? '试穿中' : '已拥有'}`)
  }
  const item = ITEMS[selectedItem]
  if (item) {
    const owned = data.owned.includes(selectedItem)
    const equipped = data.equipped[item.category] === selectedItem
    const worn = look[item.category] === selectedItem
    const missing = Math.max(0, item.price - data.wallet)
    detailName.textContent = item.name
    detailNote.textContent = item.note
    if (!owned) {
      detailStatus.textContent = missing > 0
        ? `售价 ${item.price} 金币 · 余额 ${data.wallet} · 还差 ${missing} 金币`
        : `售价 ${item.price} 金币 · 余额 ${data.wallet} · 可以购买`
      detailAction.textContent = missing > 0 ? `还差 ${missing} 金币` : `购买并装备 · ${item.price} 金币`
      detailAction.disabled = missing > 0 || actionBusy
      detailAction.dataset.mode = 'buy'
    } else {
      detailStatus.textContent = equipped ? '当前已装备' : worn ? '试穿中，确认后装备' : '已拥有，可随时装备'
      detailAction.textContent = equipped ? '已装备' : '装备'
      detailAction.disabled = equipped || actionBusy
      detailAction.dataset.mode = 'equip'
    }
  }
  if (trial && (trial.bike !== data.equipped.bike || trial.kit !== data.equipped.kit)) {
    trialBar.hidden = false
    trialNote.textContent = `试穿：${ITEMS[trial.bike].name} / ${ITEMS[trial.kit].name}`
  } else {
    trialBar.hidden = true
  }
  const lighting = data.lighting
  lightAuto.classList.toggle('active', lighting === 'auto')
  lightDay.classList.toggle('active', lighting === 'day')
  lightAuto.setAttribute('aria-pressed', lighting === 'auto' ? 'true' : 'false')
  lightDay.setAttribute('aria-pressed', lighting === 'day' ? 'true' : 'false')
  bgmToggle.classList.toggle('active', audioEngine.bgmEnabled)
  sfxToggle.classList.toggle('active', audioEngine.sfxEnabled)
  bgmToggle.setAttribute('aria-pressed', audioEngine.bgmEnabled ? 'true' : 'false')
  sfxToggle.setAttribute('aria-pressed', audioEngine.sfxEnabled ? 'true' : 'false')
}

function showGarageMessage(text) {
  garageMessage.textContent = text
  garageMessage.hidden = false
}

function selectGarageItem(id) {
  const item = ITEMS[id]
  if (!item || actionBusy) return
  selectedItem = id
  if (!trial) trial = { ...profile.data.equipped }
  trial[item.category] = id
  garageMessage.hidden = true
  applyAppearance()
  updateGarageUI()
  audioEngine.playUi('click')
}

function openGarage() {
  if (ride.mode !== 'free' || garageOpen || boardOpen) return
  garageOpen = true
  trial = null
  selectedItem = profile.data.equipped.bike
  garageMessage.hidden = true
  applyAppearance()
  updateGarageUI()
  garageOverlay.hidden = false
  syncInert()
  needFrame = true
  audioEngine.playUi('click')
  select('#garageDone').focus({ preventScroll: true })
}

function closeGarage() {
  if (!garageOpen) return
  garageOpen = false
  trial = null
  garageOverlay.hidden = true
  garageMessage.hidden = true
  applyAppearance()
  syncInert()
  needFrame = true
  audioEngine.playUi('close')
  if (summaryOverlay.hidden) canvas.focus({ preventScroll: true })
}

function openBoard(notice = '') {
  if (boardOpen) return
  boardOpen = true
  boardNotice = notice
  updateBoardUI()
  boardOverlay.hidden = false
  syncInert()
  needFrame = true
  audioEngine.playUi('click')
  select('#boardDone').focus({ preventScroll: true })
}

function closeBoard() {
  if (!boardOpen) return
  boardOpen = false
  boardOverlay.hidden = true
  boardNotice = ''
  updateBoardUI()
  syncInert()
  needFrame = true
  audioEngine.playUi('close')
  if (!summaryOverlay.hidden) {
    if (!continueButton.disabled) continueButton.focus({ preventScroll: true })
    else if (!retryButton.hidden) retryButton.focus({ preventScroll: true })
    else summaryPanel.focus({ preventScroll: true })
  } else if (!garageOpen) canvas.focus({ preventScroll: true })
}

async function guarded(task, ms = 2500) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await task(controller.signal)
  } finally {
    clearTimeout(timer)
  }
}

async function handleDetailAction() {
  if (actionBusy) return
  const item = ITEMS[selectedItem]
  if (!item) return
  const owned = profile.data.owned.includes(item.id)
  garageMessage.hidden = true
  actionBusy = true
  updateGarageUI()
  try {
    const result = await guarded(signal => owned
      ? profile.equip(item.id, { signal })
      : profile.purchase(item.id, { signal }))
    if (!result?.ok) {
      if (result?.reason === 'insufficient') showGarageMessage(`余额不足，还差 ${result.missing} 金币`)
      else if (result?.reason === 'owned') showGarageMessage('已经拥有该物品')
      else if (result?.reason === 'locked') showGarageMessage('尚未拥有该物品')
      else if (result?.reason === 'unknown') showGarageMessage('物品不存在')
      else showGarageMessage('操作没有完成，请稍后重试')
      audioEngine.playUi('error')
    } else {
      trial = null
      selectedItem = item.id
      applyAppearance()
      audioEngine.playUi(owned ? 'equip' : 'purchase')
    }
  } catch (error) {
    showGarageMessage(error?.name === 'AbortError'
      ? '其他页面正在写入，请稍后重试'
      : '操作没有完成，请稍后重试')
  } finally {
    actionBusy = false
    if (garageOpen) updateGarageUI()
  }
}

async function changeLighting(mode) {
  if (actionBusy) return
  garageMessage.hidden = true
  actionBusy = true
  updateGarageUI()
  try {
    const result = await guarded(signal => profile.setLighting(mode, { signal }))
    if (!result?.ok) {
      showGarageMessage('光照模式保存失败，请稍后重试')
      audioEngine.playUi('error')
    } else {
      audioEngine.playUi('click')
    }
  } catch (error) {
    showGarageMessage(error?.name === 'AbortError'
      ? '其他页面正在写入，请稍后重试'
      : '光照模式保存失败，请稍后重试')
  } finally {
    actionBusy = false
    if (garageOpen) updateGarageUI()
    needFrame = true
  }
}

// ---------------------------------------------------------------------------
// Free-ride orbit camera (mouse/touch), challenge gestures are handled below
// ---------------------------------------------------------------------------
const pointers = new Map()
let orbitTap
function separation() {
  const [first, second] = pointers.values()
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
}
function zoomBy(factor) { target.zoom = clamp(target.zoom * factor, .61, 2.4) }
canvas.addEventListener('pointerdown', event => {
  if (ride.mode !== 'free' || garageOpen || boardOpen || !summaryOverlay.hidden) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  orbitTap = pointers.size === 0 ? event : null
  try { canvas.setPointerCapture(event.pointerId) } catch {}
  pointers.set(event.pointerId, event)
})
canvas.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId)
  if (!previous || ride.mode !== 'free') return
  if (orbitTap && Math.hypot(orbitTap.clientX - event.clientX, orbitTap.clientY - event.clientY) > 5) orbitTap = null
  const distance = pointers.size === 2 ? separation() : 0
  pointers.set(event.pointerId, event)
  if (distance) zoomBy(separation() / distance)
  else if (pointers.size === 1) {
    target.yaw -= (event.clientX - previous.clientX) * tau / Math.min(800, innerWidth * 1.6)
    target.pitch = clamp(target.pitch + (event.clientY - previous.clientY) * .004, -.062, .68)
  }
})
canvas.addEventListener('pointerup', event => {
  if (ride.mode === 'free' && orbitTap?.pointerId === event.pointerId && pointers.has(event.pointerId) && !garageOpen && !boardOpen) ride.hop()
  pointers.delete(event.pointerId)
})
canvas.addEventListener('pointercancel', event => pointers.delete(event.pointerId))
canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId))
canvas.addEventListener('wheel', event => {
  event.preventDefault()
  if (ride.mode !== 'free' || garageOpen || boardOpen) return
  zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .036 : .00125)))
}, { passive: false })
select('#reset').onclick = () => {
  view.yaw = initial.yaw + Math.atan2(Math.sin(view.yaw - initial.yaw), Math.cos(view.yaw - initial.yaw))
  Object.assign(target, initial)
  audioEngine.playUi('click')
}

let lastTime = performance.now()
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
  audioEngine.playUi(ride.paused ? 'pause' : 'resume')
  toggle(event.currentTarget, ride.paused, ride.paused ? '继续骑行' : '暂停骑行')
}

function enter(mode) {
  cancelSettlement()
  pointers.clear()
  orbitTap = null
  input.clear()
  const launch = ride.mode === 'free' && mode === 'race'
  const turn = shortestTurn(followPosition.theta - view.yaw)
  ride.reset(mode, launch ? 1.05 + Math.abs(turn) * .3 : 0)
  pendingRun = null
  settledRunId = null
  settlingRunId = null
  lastSettlement = null
  lastCoins = 0
  pickupUntil = 0
  milestoneUntil = 0
  lastHundred = 0
  recordShown = false
  lastGuideKey = ''
  audioLastToLane = 0
  audioLastSliding = false
  audioLastSlideStart = -1
  audioLastGrounded = true
  audioLastDistrict = 0
  lastPowerupSeq = 0
  lastShieldBreakSeq = 0
  lastSmashSeq = 0
  lastLandSeq = 0
  lastDiveSeq = 0
  lastRampSeq = 0
  smoothPitch = 0
  smoothCamY = 0
  powerupBannerUntil = 0
  powerupBannerText = ''
  actionBusy = false
  trial = null
  garageOpen = false
  boardOpen = false
  garageOverlay.hidden = true
  boardOverlay.hidden = true
  summaryOverlay.hidden = true
  summaryOverlay.classList.remove('record')
  garageMessage.hidden = true
  boardNotice = ''
  applyAppearance()
  main.classList.toggle('launching', launch)
  main.dataset.mode = mode
  cue.hidden = true
  cue.className = ''
  milestone.hidden = true
  laneGuide.hidden = true
  powerupHud.hidden = true
  pickup.hidden = true
  coinHudEl.classList.remove('double')
  metersEl.textContent = '0'
  velocityEl.textContent = '22 km/h'
  districtEl.textContent = '阳光海岸'
  progressEl.style.setProperty('--part', '0')
  runCoinsEl.textContent = '0'
  if (mode === 'free') {
    Object.assign(view, initial)
    slider.max = 40
    showSpeed()
  }
  Object.assign(target, view)
  toggle(select('#play'), false, '暂停骑行')
  syncInert()
  const label = mode === 'race'
    ? (coarsePointer ? '上滑跳跃，下滑下铲，左右滑动换道，按 P 暂停' : '点击或按空格跳跃，S 下铲，A/D 或方向键换道，按 P 暂停')
    : '鹈鹕骑行，拖拽环视，滚轮缩放，点击跳跃'
  canvas.setAttribute('aria-label', label)
  canvas.focus({ preventScroll: true })
  if (mode === 'race') {
    audioEngine.resetTrack()
    audioEngine.playStartChallenge()
  } else {
    audioEngine.playUi('close')
  }
  needFrame = true
  lastTime = performance.now()
}

function cancelSettlement() {
  if (settleController) settleController.abort()
  clearTimeout(settleTimer)
  settleController = null
  settleTimer = 0
  settlingRunId = null
}

function updateSummaryButtons() {
  if (ride.mode === 'over' && pendingRun) {
    const settled = settledRunId === pendingRun.runId
    const busy = settlingRunId === pendingRun.runId
    continueButton.disabled = !settled
    retryButton.disabled = busy
    backButton.textContent = settled ? '返回首页' : '放弃并返回首页'
    backButton.disabled = false
  } else if (ride.paused) {
    continueButton.disabled = false
  }
}

function showPauseSummary() {
  const meters = Math.floor(ride.meters)
  cue.hidden = true
  laneGuide.hidden = true
  powerupHud.hidden = true
  pickup.hidden = true
  summaryOverlay.hidden = false
  summaryOverlay.classList.remove('record')
  syncInert()
  resultEl.textContent = '挑战暂停'
  scoreEl.textContent = meters
  passedEl.textContent = `成功越障 ${ride.cleared} 次`
  perfectEl.textContent = `完美 ${ride.perfect} 次`
  topSpeedEl.textContent = `最高 ${Math.round(ride.speed)} km/h`
  scoreCoinsEl.textContent = ride.coins
  walletEl.textContent = profile.data.wallet
  rankLine.textContent = '暂停不会结算金币与名次'
  pauseWarning.hidden = false
  pauseWarning.textContent = ride.coins > 0
    ? `本局暂存 ${ride.coins} 金币；返回首页将放弃未结算收益`
    : '返回首页将放弃本局成绩'
  settleWarning.hidden = true
  retryButton.hidden = true
  continueButton.textContent = '继续挑战'
  continueButton.disabled = false
  backButton.textContent = '返回首页'
  backButton.disabled = false
  needFrame = true
  continueButton.focus({ preventScroll: true })
}

function showResultSummary(run) {
  cue.hidden = true
  laneGuide.hidden = true
  powerupHud.hidden = true
  pickup.hidden = true
  summaryOverlay.hidden = false
  summaryOverlay.classList.remove('record')
  syncInert()
  resultEl.textContent = '本次骑行结束'
  scoreEl.textContent = run.meters
  passedEl.textContent = `成功越障 ${ride.cleared} 次`
  perfectEl.textContent = `完美 ${run.perfect} 次`
  topSpeedEl.textContent = `最高 ${Math.round(ride.speed)} km/h`
  scoreCoinsEl.textContent = run.coins
  walletEl.textContent = profile.data.wallet
  rankLine.textContent = '正在结算…'
  pauseWarning.hidden = true
  settleWarning.hidden = true
  retryButton.hidden = true
  continueButton.textContent = '再骑一次'
  backButton.disabled = false
  updateSummaryButtons()
  summaryPanel.focus({ preventScroll: true })
}

function showSettleError() {
  rankLine.textContent = '结算暂缓，本局金币与成绩仍保留'
  settleWarning.hidden = false
  settleWarning.textContent = '无法写入存档，请重试结算；本局数据不会丢失'
  retryButton.hidden = false
  updateSummaryButtons()
  if (!boardOpen && !summaryOverlay.hidden) retryButton.focus({ preventScroll: true })
}

function renderSettlement(run, result) {
  if (!result?.ok) return showSettleError()
  const next = result.profile
  walletEl.textContent = next.wallet
  scoreCoinsEl.textContent = run.coins
  pauseWarning.hidden = true
  settleWarning.hidden = true
  retryButton.hidden = true
  if (result.record) {
    summaryOverlay.classList.add('record')
    resultEl.textContent = '刷新最远纪录！'
  } else {
    summaryOverlay.classList.remove('record')
    resultEl.textContent = '本次骑行结束'
  }
  const rank = result.rank
  const tenth = next.scores[9] || null
  const gap = result.gapToTenth || (rank && rank > 10 && tenth
    ? {
        meters: Math.max(0, tenth.meters - run.meters),
        perfect: Math.max(0, tenth.perfect - run.perfect)
      }
    : null)
  if (rank) {
    if (rank <= 10) rankLine.textContent = `本机第 ${rank} 名`
    else if (gap) {
      rankLine.textContent = `未进入前十，距第 10 名还差 ${gap.meters} 米${gap.perfect > 0 ? `、${gap.perfect} 次完美` : ''}`
    } else rankLine.textContent = '本次成绩未进入前十'
  } else rankLine.textContent = '成绩已记录'
  if (!result.persisted) {
    settleWarning.hidden = false
    settleWarning.textContent = '本次进度仅在当前页面有效'
  }
  updateSummaryButtons()
  if (!summaryOverlay.hidden && !boardOpen && !garageOpen) continueButton.focus({ preventScroll: true })
}

function beginSettlement() {
  const run = pendingRun
  if (!run || settledRunId === run.runId || settlingRunId === run.runId || settleController) return
  settlingRunId = run.runId
  retryButton.hidden = true
  settleWarning.hidden = true
  rankLine.textContent = '正在结算…'
  updateSummaryButtons()
  const controller = new AbortController()
  settleController = controller
  clearTimeout(settleTimer)
  settleTimer = setTimeout(() => controller.abort(), 2500)
  Promise.resolve()
    .then(() => profile.settleRun(run, { signal: controller.signal }))
    .then(result => {
      if (settleController !== controller) return
      settleController = null
      clearTimeout(settleTimer)
      settleTimer = 0
      settlingRunId = null
      if (!result?.ok) {
        if (pendingRun?.runId === run.runId) showSettleError()
        return
      }
      settledRunId = run.runId
      lastSettlement = result
      if (pendingRun?.runId === run.runId) renderSettlement(run, result)
    })
    .catch(() => {
      if (settleController !== controller) return
      settleController = null
      clearTimeout(settleTimer)
      settleTimer = 0
      settlingRunId = null
      if (pendingRun?.runId === run.runId) showSettleError()
    })
    .finally(() => {
      if (pendingRun?.runId === run.runId) updateSummaryButtons()
    })
}

function retrySettlement() {
  if (!pendingRun || ride.mode !== 'over') return
  if (settledRunId === pendingRun.runId || settlingRunId === pendingRun.runId) return
  beginSettlement()
}

function finishRun() {
  const run = {
    runId: ride.runId || ride.createRunId(),
    meters: Math.floor(ride.meters),
    perfect: ride.perfect,
    coins: ride.coins,
    endedAt: new Date().toISOString()
  }
  pendingRun = run
  settledRunId = null
  lastSettlement = null
  showResultSummary(run)
  beginSettlement()
}

function pause() {
  if (ride.mode !== 'race' || ride.paused) return
  ride.paused = true
  input.clear()
  needFrame = true
  lastTime = performance.now()
  audioEngine.playUi('pause')
  showPauseSummary()
}

function resume() {
  if (ride.mode !== 'race' || !ride.paused) return
  ride.paused = false
  summaryOverlay.hidden = true
  syncInert()
  lastTime = performance.now()
  needFrame = true
  audioEngine.playUi('resume')
  canvas.focus({ preventScroll: true })
}

function settlementNotice() {
  if (!pendingRun) return ''
  if (ride.paused) return '本局尚未结算，暂停不会加入榜单'
  if (settledRunId !== pendingRun.runId || !lastSettlement) return '本局成绩仍在结算中'
  const rank = lastSettlement.rank
  if (rank && rank > 10) {
    const tenth = lastSettlement.profile.scores[9]
    if (tenth) {
      const perfect = Math.max(0, tenth.perfect - pendingRun.perfect)
      return `本次成绩未进入前十，距第 10 名还差 ${Math.max(0, tenth.meters - pendingRun.meters)} 米${perfect > 0 ? `、${perfect} 次完美` : ''}`
    }
    return '本次成绩未进入前十'
  }
  return ''
}

select('#start').onclick = () => {
  if (garageOpen || boardOpen || !summaryOverlay.hidden) return
  enter('race')
}
select('#back').onclick = () => {
  enter('free')
}
select('#pause').onclick = pause
select('#continue').onclick = () => {
  if (ride.paused) resume()
  else if (ride.mode === 'over' && !continueButton.disabled) enter('race')
}
select('#retrySettle').onclick = retrySettlement
select('#viewBoard').onclick = () => {
  if (summaryOverlay.hidden) return
  openBoard(settlementNotice())
}
bestSaveButton()
function bestSaveButton() {
  select('#bestButton').onclick = () => {
    if (ride.mode !== 'free' || garageOpen || boardOpen) return
    openBoard('')
  }
}
garageButton.onclick = openGarage
select('#garageClose').onclick = closeGarage
select('#garageDone').onclick = closeGarage
select('#boardClose').onclick = closeBoard
select('#boardDone').onclick = closeBoard
detailAction.onclick = handleDetailAction
select('#cancelTrial').onclick = () => {
  trial = null
  garageMessage.hidden = true
  applyAppearance()
  updateGarageUI()
}
lightAuto.onclick = () => changeLighting('auto')
lightDay.onclick = () => changeLighting('day')
bgmToggle.onclick = () => {
  audioEngine.setBgmEnabled(!audioEngine.bgmEnabled)
  updateGarageUI()
  audioEngine.playUi('click')
}
sfxToggle.onclick = () => {
  const next = !audioEngine.sfxEnabled
  audioEngine.setSfxEnabled(next)
  updateGarageUI()
  if (next) audioEngine.playUi('click')
}

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return
  if (garageOpen) return closeGarage()
  if (boardOpen) return closeBoard()
  if (!summaryOverlay.hidden) {
    if (ride.paused) resume()
    return
  }
  if (document.body.classList.contains('immersive')) immersive(false)
})

const input = createInput({
  canvas,
  onJump: () => {
    if (ride.mode === 'race' && !ride.paused && !garageOpen && !boardOpen && summaryOverlay.hidden) ride.hop()
  },
  onLane: direction => {
    if (ride.mode === 'race' && !ride.paused && !garageOpen && !boardOpen && summaryOverlay.hidden) ride.changeLane(direction)
  },
  onSlide: () => {
    if (ride.mode === 'race' && !ride.paused && !garageOpen && !boardOpen && summaryOverlay.hidden) ride.slide()
  },
  onPause: () => {
    if (ride.mode !== 'race' || garageOpen || boardOpen) return
    if (!summaryOverlay.hidden) {
      if (ride.paused) resume()
      return
    }
    if (ride.paused) resume()
    else pause()
  },
  onSpace: () => {
    if (!summaryOverlay.hidden) {
      if (ride.paused) resume()
      else if (ride.mode === 'over' && !continueButton.disabled) enter('race')
      else if (ride.mode === 'over' && !retryButton.hidden && !settlingRunId) retrySettlement()
      return
    }
    if (garageOpen || boardOpen) return
    if (ride.mode === 'race' || ride.mode === 'free') ride.hop()
  },
  mode: () => ride.mode,
  racing: ride
})

function updateLaneGuide() {
  if (ride.mode !== 'race' || ride.remaining || ride.paused) {
    laneGuide.hidden = true
    lastGuideKey = ''
    return
  }
  const next = ride.queue.find(group => !group.cleared)
  if (!next) {
    laneGuide.hidden = true
    lastGuideKey = ''
    return
  }
  const pTag = next.powerup && !next.powerup.collected ? `${next.powerup.kind}@${next.powerup.lane}` : ''
  const deckTag = [-1, 0, 1].map(l => ride.deckAt(next.at, l) ? '1' : '0').join('')
  const key = `${next.id}:${ride.targetLane}:${next.coins.filter(c => !c.collected).map(c => c.lane).join('')}:${pTag}:${deckTag}`
  if (key === lastGuideKey) {
    laneGuide.hidden = false
    return
  }
  lastGuideKey = key
  const lanesHtml = [-1, 0, 1].map(lane => {
    const block = next.blocks.find(item => item.lane === lane && !item.smashed)
    const coin = next.coins.some(item => !item.collected && item.lane === lane)
    const p = next.powerup && !next.powerup.collected && next.powerup.lane === lane ? next.powerup : null
    const deck = ride.deckAt(next.at, lane)
    const blockClass = block ? `gBlock${block.solid ? ' solid' : block.overhead ? ' overhead' : ''}` : ''
    return `<div class="guideLane">${deck ? '<span class="gDeck"></span>' : ''}${block ? `<b class="${blockClass}"></b>` : ''}${p ? `<span class="gPowerup" style="--pcolor:${POWERUPS[p.kind].color}"></span>` : ''}${coin ? '<span class="gCoin"></span>' : ''}</div>`
  }).join('')
  laneGuide.innerHTML = `${lanesHtml}<i class="guidePlayer" data-lane="${ride.targetLane}">▲</i>`
  laneGuide.hidden = false
}

function updatePowerupHud() {
  if (ride.mode !== 'race' || ride.remaining || ride.paused) {
    powerupHud.hidden = true
    coinHudEl.classList.remove('double')
    return
  }
  coinHudEl.classList.toggle('double', ride.powerups.double > 0)
  const chips = []
  if (ride.powerups.shield) {
    chips.push(`<span class="pChip" style="--pcolor:${POWERUPS.shield.color}"><span class="pDot"></span>${POWERUPS.shield.short}</span>`)
  }
  for (const key of ['boost', 'magnet', 'double', 'jump']) {
    const rem = ride.powerups[key]
    if (rem <= 0) continue
    const spec = POWERUPS[key]
    const pct = Math.max(0, Math.min(1, rem / spec.duration))
    const warn = rem < (key === 'boost' ? 1.2 : 2.0)
    chips.push(`<span class="pChip${warn ? ' warn' : ''}" style="--pcolor:${spec.color}"><span class="pDot"></span>${spec.short}<span class="pBar"><i style="--pct:${pct.toFixed(3)}"></i></span></span>`)
  }
  powerupHud.hidden = chips.length === 0
  if (chips.length) powerupHud.innerHTML = chips.join('')
}

function updateHud() {
  const meters = Math.floor(ride.meters)
  metersEl.textContent = meters
  velocityEl.textContent = `${Math.round(ride.speed)} km/h`
  const hundred = Math.floor(meters / 100)
  const record = !recordShown && best > 0 && meters > best
  if (hundred !== lastHundred || record) {
    lastHundred = hundred
    if (record) recordShown = true
    milestoneUntil = ride.elapsed + 1.28
    milestone.classList.toggle('record', record)
    milestone.textContent = record ? '刷新最远纪录！' : `${hundred * 100} m  达成！`
    select('.distance').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.19)' }, { transform: 'scale(1)' }], 370)
    audioEngine.playMilestone(record)
  }
  milestone.hidden = ride.elapsed >= milestoneUntil
  updateLaneGuide()
  updatePowerupHud()
  const blocker = ride.blocker
  const solid = !!blocker?.block.solid
  const overhead = !!blocker?.block.overhead
  const lead = blocker ? ride.leadSeconds(blocker.group, blocker.block) : Infinity
  const boosting = ride.powerups.boost > 0
  const ready = !!blocker && !solid && !boosting && !ride.remaining && (overhead ? !ride.sliding : ride.airTime >= duration) && lead <= (ride.cleared ? .59 : .64) && lead > .32
  cue.className = ''
  cue.hidden = false
  if (solid && !boosting && !ride.remaining && lead <= 1.65 && lead > .08) {
    cue.className = 'avoid'
    cue.textContent = '← →  前方全封路，换道绕行！'
  } else if (ready) {
    cue.className = 'now'
    cue.textContent = overhead ? '↓  现在下铲！' : '↑  现在跳！'
  } else if (ride.elapsed < powerupBannerUntil && powerupBannerText) {
    cue.className = 'perfect'
    cue.textContent = powerupBannerText
  } else if (ride.flash > 0) {
    const chain = ride.cleared % 5 === 0
    cue.className = chain ? 'chain' : ride.lastPerfect ? 'perfect' : 'clear'
    if (ride.lastClear === 'super') {
      cue.textContent = `Super! 飞跃横杆  × ${ride.cleared}`
    } else if (ride.lastClear === 'sky') {
      cue.textContent = `高空飞跃！  × ${ride.cleared}`
    } else if (ride.lastClear === 'smash') {
      cue.textContent = `冲破障碍！  × ${ride.cleared}`
    } else if (ride.lastClear === 'slide') {
      cue.textContent = `${chain ? 'Nice!' : '下铲成功'}  ${chain ? '连过 ' : '× '}${ride.cleared}`
    } else {
      const praise = ride.lastPerfect ? 'Perfect!' : chain ? 'Nice!' : '越障成功'
      cue.textContent = `${praise}  ${chain ? '连过 ' : '× '}${ride.cleared}`
    }
  } else if (ride.bypass > 0) {
    cue.className = 'clear'
    cue.textContent = '绕行成功'
  } else if (ride.elapsed < 2.8) {
    cue.textContent = coarsePointer ? '上滑跳跃 · 下滑下铲 · 左右换道' : '点击跳跃 · S 下铲 · A/D 换道'
  } else if (blocker && !solid && !boosting && lead > .64 && lead <= 1.6) {
    cue.textContent = overhead ? '前方低杆，准备下铲' : '前方障碍，准备起跳'
  } else {
    cue.hidden = true
  }
}

function updateRunCoins() {
  if (ride.coins > lastCoins) {
    pickupUntil = ride.elapsed + .55
    pickup.textContent = `金币 +${ride.coins - lastCoins}`
  }
  lastCoins = ride.coins
  runCoinsEl.textContent = ride.coins
  pickup.hidden = ride.paused || ride.remaining > 0 || ride.elapsed >= pickupUntil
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
select('#sound').onclick = event => {
  const active = audioEngine.setEnabled(!audioEngine.enabled)
  needFrame = true
  toggle(event.currentTarget, active, active ? '关闭声音' : '开启声音')
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  lastTime = performance.now()
  audioEngine.setHidden(document.hidden)
})
window.addEventListener('storage', event => {
  if (event.key === PROFILE_KEY) profile.reload()
})

function updateCamera(jump, speed, delta) {
  const blend = ride.mode === 'free' ? 0 : ride.blend
  const portrait = clamp((1.3 - camera.aspect) / .9, 0, 1)
  const bounce = jump.height * .2 - jump.land * .075 - ride.landSquash * .11
  const targetCamY = ride.mode === 'free'
    ? ride.roadY + ride.terrainAir * .4
    : ride.roadY + (ride.terrainY - ride.roadY) * .72
  smoothCamY = THREE.MathUtils.damp(smoothCamY, targetCamY, ride.mode === 'free' ? 12 : 6.8, delta)
  const elevatedView = ride.mode === 'race' ? clamp((ride.terrainY - ride.roadY) / 3.6, 0, 1) : 0
  followPosition.setFromCartesianCoords(-10.6 - portrait * .7 - elevatedView * 1.1, 4.65 + portrait * .74 + bounce + elevatedView * .55 - orbitHeight, 6.17 - portrait * 3.38)
  const closeUp = THREE.MathUtils.smoothstep(ride.crash, 0, .69)
  const yaw = view.yaw + shortestTurn(followPosition.theta - view.yaw) * blend + closeUp * 1.18
  const polar = mix(Math.PI / 2 - view.pitch, followPosition.phi, blend)
  const front = Math.sin(view.yaw) ** 2
  const framing = span * (1 + front * (.068 + .24 * view.pitch)) / view.zoom
  const freeFov = THREE.MathUtils.radToDeg(2 * Math.atan(framing / 28))
  const boostFov = ride.mode === 'race' && ride.powerups.boost > 0 ? 6.5 : 0
  const raceFov = 45 + portrait * 9 + 11 * Math.tanh(Math.max(0, speed - 22) / 60) + boostFov + elevatedView * 3
  const pullBack = 1 - (1 - blend) ** 2
  camera.fov = mix(mix(freeFov, raceFov, freeFov < raceFov ? pullBack : blend), 35 + portrait * 17, closeUp)
  camera.position.setFromSphericalCoords(mix(14, followPosition.radius, blend), polar, yaw)
  const center = orbitHeight + jump.height * .87 * (1 - blend) + smoothCamY
  camera.position.y += center
  const lateral = ride.mode === 'free' ? 0 : ride.lateralZ * blend
  camera.position.z += lateral * .68
  camera.near = ride.crash ? Math.max(.1, camera.position.z - 5.23) : .1
  camera.setViewOffset(innerWidth, innerHeight, 0, offset * innerHeight * (1 - blend), innerWidth, innerHeight)
  const lookY = mix(center, 2.85 - portrait * .38 + bounce + mix(smoothCamY, ride.terrainY, .45), blend)
  camera.lookAt(5.8 * blend ** 4 * (1 - closeUp), lookY, lateral * .46 * (1 - closeUp))
  return yaw
}

function render(time) {
  const delta = clamp((time - lastTime) / 1000, 0, .08)
  lastTime = time
  if ((ride.paused || ride.mode === 'over') && !needFrame && Object.keys(view).every(key => Math.abs(target[key] - view[key]) < 1e-7)) return
  needFrame = false
  const previous = ride.mode
  const cleared = ride.cleared
  const bypassBefore = ride.bypass
  const dust = ride.dust
  const airTime = ride.airTime
  const previousSpeed = ride.speed
  const coinsBefore = ride.coins
  ride.advance(delta)
  const currentDistrict = Math.floor(((ride.meters % 1200) + 1200) % 1200 / 200)
  if (ride.cleared !== cleared) {
    audioEngine.playClear({
      kind: ride.lastClear,
      perfect: ride.lastPerfect,
      streak: ride.streak,
      rainbow: ride.streak > 0 && ride.streak % 10 === 0
    })
  }
  if (ride.bypass > bypassBefore) audioEngine.playBypass()
  if ((airTime === 0 && ride.airTime > 0) || ride.airTime < airTime) audioEngine.playJump()
  if (ride.rampSeq !== lastRampSeq) {
    lastRampSeq = ride.rampSeq
    audioEngine.playRampLaunch(ride.flyVelocity)
  } else if (audioLastGrounded && !ride.grounded && ride.flyVelocity > 1.8) {
    audioEngine.playRampLaunch(ride.flyVelocity)
  }
  if (ride.landSeq !== lastLandSeq) {
    lastLandSeq = ride.landSeq
    audioEngine.playLand(ride.lastLandImpact)
  }
  if (ride.diveSeq !== lastDiveSeq) {
    lastDiveSeq = ride.diveSeq
    audioEngine.playDive()
  }
  audioLastGrounded = ride.grounded
  if (ride.mode === 'race' && ride.toLane !== audioLastToLane) {
    audioEngine.playLaneChange(Math.sign(ride.toLane - audioLastToLane))
  }
  audioLastToLane = ride.toLane
  if (ride.sliding && (!audioLastSliding || ride.slideStart !== audioLastSlideStart)) {
    audioEngine.playSlide()
    audioLastSlideStart = ride.slideStart
  }
  audioLastSliding = ride.sliding
  if (Math.floor(ride.speed / 5) > Math.floor(previousSpeed / 5)) audioEngine.playSpeedUp()
  if (ride.coins > coinsBefore) audioEngine.playCoin()
  if (ride.powerupSeq !== lastPowerupSeq && ride.lastPowerup) {
    lastPowerupSeq = ride.powerupSeq
    const spec = POWERUPS[ride.lastPowerup.id]
    audioEngine.playPowerup(ride.lastPowerup.id)
    if (spec) {
      powerupBannerText = `获得 ${spec.name} · ${spec.note}`
      powerupBannerUntil = ride.elapsed + 1.45
    }
  }
  if (ride.shieldBreakSeq !== lastShieldBreakSeq) {
    lastShieldBreakSeq = ride.shieldBreakSeq
    audioEngine.playShieldBreak()
    powerupBannerText = '海星护盾抵挡了一次碰撞！'
    powerupBannerUntil = ride.elapsed + 1.35
  }
  if (ride.smashSeq !== lastSmashSeq) {
    lastSmashSeq = ride.smashSeq
    audioEngine.playSmash()
  }
  if (ride.mode === 'race' && currentDistrict !== audioLastDistrict && ride.meters > 10) audioEngine.playDistrictChange()
  audioLastDistrict = currentDistrict
  if (previous !== ride.mode) {
    if (ride.mode === 'crash') audioEngine.playCrash()
    main.dataset.mode = ride.mode
    cue.hidden = true
    pickup.hidden = true
    powerupHud.hidden = true
    coinHudEl.classList.remove('double')
    if (ride.mode === 'over') finishRun()
  }
  const { jump, speed, phase, mode } = ride
  const slide = slidePose(ride.slideTime)
  const playing = !ride.paused && mode !== 'crash' && mode !== 'over'
  const distance = ride.travel * units
  if (mode === 'free' && slider.valueAsNumber !== Math.round(speed)) showSpeed()
  if (mode === 'race') {
    updateRunCoins()
    if (playing && !ride.remaining) {
      main.classList.remove('launching')
      updateHud()
    }
  }
  const lighting = sampleLighting(ride.meters, profile.data.lighting)
  const impact = Math.sin(Math.min(1, ride.crash / .85) * Math.PI) ** 2
  const settle = 1 - THREE.MathUtils.smoothstep(ride.crash, .1, .78)
  const slideView = { ...slide, tuck: slide.tuck * settle }
  const squash = ride.landSquash * settle
  const diveTilt = ride.diving ? -.22 : 0
  const targetPitch = (jump.angle + diveTilt + ride.terrainPitch) * settle - impact * .32 - squash * .05
  smoothPitch = THREE.MathUtils.damp(smoothPitch, targetPitch, 20, delta)
  rider.rotation.z = smoothPitch
  const laneT = ride.mode === 'free' ? 1 : Math.min(1, ride.laneElapsed / laneChangeTime)
  const laneDir = Math.sign(ride.toLane - ride.fromLane)
  rider.rotation.x = (ride.mode === 'free' ? 0 : laneDir * .17 * Math.sin(Math.PI * laneT) * settle) + slide.roll * settle
  rider.rotation.y = slide.yaw * settle
  rider.position.set(0, ride.terrainY + jump.height * settle + impact * .475 + slide.lift * settle - squash * .15, ride.lateralZ + slide.lateral * settle)
  rider.scale.set(1 + squash * .045, 1 - squash * .085, 1 + squash * .045)
  bike.root.rotation.set(slide.bikeRoll * settle, slide.bikeYaw * settle, 0)
  bike.root.position.x = slide.lead * settle
  bike.root.updateMatrix()
  const shadowSurf = ride.findSupport(ride.meters, ride.lateralZ, ride.terrainY + jump.height)
  const shadowLift = shadowSurf.y - ride.roadY
  const airAboveShadow = Math.max(0, ride.terrainY + jump.height - shadowSurf.y)
  bodyShadow.position.y = roadHeight(ride.meters - .21 / units) + shadowLift + .018
  rearShadow.position.y = roadHeight(ride.meters - 1.37 / units) + shadowLift + .018
  frontShadow.position.y = roadHeight(ride.meters + 1.37 / units) + shadowLift + .018
  bodyShadow.position.z = ride.lateralZ - .14
  rearShadow.position.z = ride.lateralZ
  frontShadow.position.z = ride.lateralZ
  bodyShadow.material.opacity = .24 / (1 + airAboveShadow)
  bodyShadow.scale.setScalar(1 + airAboveShadow * .24)
  frontShadow.material.opacity = .45 * Math.max(0, 1 - jump.front * 1.7) * (1 - slide.amount * settle) / (1 + Math.max(0, ride.terrainY - shadowSurf.y))
  rearShadow.material.opacity = .45 * Math.max(0, 1 - jump.rear * 1.7) * (1 - slide.amount * settle) / (1 + Math.max(0, ride.terrainY - shadowSurf.y))
  bike.update(phase, distance)
  pedal(phase, jump, impact, ride.crash, slideView, bike.root.matrix, squash, ride.diving)
  course(ride, lighting)
  coins(ride, lighting)
  powerups(ride, lighting)
  for (const key in view) {
    view[key] = THREE.MathUtils.damp(view[key], target[key], 16, delta)
    if (Math.abs(view[key] - target[key]) < 1e-6) view[key] = target[key]
  }
  const turns = Math.trunc(view.yaw / tau)
  view.yaw -= turns * tau
  target.yaw -= turns * tau
  const yaw = updateCamera(jump, speed, delta)
  effects(ride, camera)
  audioEngine.update({
    mode: ride.mode,
    speed,
    playing,
    paused: ride.paused,
    ducked: garageOpen || boardOpen || !summaryOverlay.hidden,
    grounded: ride.grounded,
    onDeck: ride.onDeck,
    airborne: !ride.grounded || ride.jump.height > .08,
    sliding: ride.sliding,
    rainbow: ride.rainbow > 0 && ride.mode === 'race',
    boosting: ride.powerups.boost > 0 && ride.mode === 'race',
    night: lighting.night,
    warmth: lighting.warmth,
    district: currentDistrict,
    distance
  })
  route(ride)
  sun.color.copy(daySun).lerp(sunsetSun, lighting.warmth * .9).lerp(moonSun, lighting.night * .65)
  sun.intensity = 1.68 * (1 - .72 * lighting.night) + .12 * lighting.warmth
  rim.color.copy(dayRim).lerp(nightRim, lighting.night)
  rim.intensity = 1.87 * (1 - .62 * lighting.night)
  sky.color.copy(daySky).lerp(nightSky, lighting.night)
  sky.groundColor.copy(dayGround).lerp(nightGround, lighting.night)
  sky.intensity = 2.17 - .52 * lighting.warmth - 1.15 * lighting.night
  coast(distance, speed, yaw, lighting, ride)
  city(distance, lighting)
  renderer.render(world, camera)
}

buildGarageCards()
profile.subscribe(() => syncProfileUI())
syncProfileUI()
showSpeed()
syncInert()
renderer.setAnimationLoop(render)
