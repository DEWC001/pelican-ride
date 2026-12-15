const SWIPE_X = 32
const SWIPE_Y = 32
const TAP_MOVE = 12
const TAP_TIME = 220
const RATIO = 1.4

/**
 * Challenge gesture and keyboard recognition.
 * Touch/pen: horizontal swipe changes lane, upward swipe jumps, downward swipe
 * slides, tap does nothing.
 * Mouse: horizontal drag changes lane, vertical drag jumps/slides, short click jumps.
 * Keyboard: A/D or Left/Right change lane, Space jumps, S or Down slides, P pauses.
 */
export function createInput({ canvas, onJump, onLane, onSlide, onPause, onSpace, mode, racing }) {
  const pointers = new Map()
  let blocked = false

  const isRace = () => mode() === 'race'
  const activeRace = () => isRace() && !racing?.paused

  function cancelAll() {
    for (const state of pointers.values()) state.canceled = true
  }

  function handleMove(state, event) {
    if (state.canceled || state.gesture) return
    const dx = event.clientX - state.x0
    const dy = event.clientY - state.y0
    const ax = Math.abs(dx)
    const ay = Math.abs(dy)
    if (ax >= SWIPE_X && ax > ay * RATIO) {
      state.gesture = 'lane'
      onLane(dx > 0 ? 1 : -1)
      return
    }
    if (ay >= SWIPE_Y && ay > ax * RATIO) {
      if (dy < 0) {
        state.gesture = 'jump'
        onJump()
      } else {
        state.gesture = 'slide'
        onSlide()
      }
    }
  }

  function onPointerDown(event) {
    if (!isRace()) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (pointers.size > 0) {
      blocked = true
      cancelAll()
      pointers.set(event.pointerId, {
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        time: performance.now(),
        pointerType: event.pointerType,
        gesture: 'blocked',
        canceled: true
      })
      try { canvas.setPointerCapture(event.pointerId) } catch {}
      return
    }
    const state = {
      id: event.pointerId,
      x0: event.clientX,
      y0: event.clientY,
      time: performance.now(),
      pointerType: event.pointerType,
      gesture: null,
      canceled: false
    }
    pointers.set(event.pointerId, state)
    try { canvas.setPointerCapture(event.pointerId) } catch {}
  }

  function onPointerMove(event) {
    const state = pointers.get(event.pointerId)
    if (!state) return
    state.x = event.clientX
    state.y = event.clientY
    handleMove(state, event)
  }

  function onPointerUp(event) {
    const state = pointers.get(event.pointerId)
    if (!state) return
    pointers.delete(event.pointerId)
    if (pointers.size === 0) blocked = false
    if (state.canceled) return
    if (!state.gesture) handleMove(state, event)
    if (state.gesture) return
    if (state.pointerType === 'mouse') {
      const dx = event.clientX - state.x0
      const dy = event.clientY - state.y0
      const elapsed = performance.now() - state.time
      if (Math.hypot(dx, dy) <= TAP_MOVE && elapsed <= TAP_TIME) onJump()
    }
    // Touch/pen taps intentionally do nothing: jump is an upward swipe.
  }

  function onPointerCancel(event) {
    const state = pointers.get(event.pointerId)
    if (state) state.canceled = true
    pointers.delete(event.pointerId)
    if (pointers.size === 0) blocked = false
  }

  function clear() {
    cancelAll()
    pointers.clear()
    blocked = false
  }

  function inControl(target) {
    return !!target?.closest?.('input, textarea, select, [contenteditable="true"]')
  }

  function onKeyDown(event) {
    if (inControl(event.target)) return
    if (event.code === 'KeyP') {
      if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return
      if (!isRace()) return
      onPause()
      return
    }
    if (event.code === 'Space') {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      const focused = event.target?.matches?.('button:focus-visible, input')
      if (focused && !event.repeat && !activeRace()) return
      event.preventDefault()
      if (event.repeat) return
      onSpace()
      return
    }
    if (event.code === 'ArrowDown' || event.code === 'KeyS') {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      if (!activeRace()) return
      event.preventDefault()
      if (event.repeat) return
      onSlide()
      return
    }
    const lane = event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1
      : event.code === 'ArrowRight' || event.code === 'KeyD' ? 1 : 0
    if (!lane) return
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (!activeRace()) return
    event.preventDefault()
    if (event.repeat) return
    onLane(lane)
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerCancel)
  canvas.addEventListener('lostpointercapture', onPointerCancel)
  document.addEventListener('keydown', onKeyDown)

  return {
    clear,
    destroy() {
      clear()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('lostpointercapture', onPointerCancel)
      document.removeEventListener('keydown', onKeyDown)
    }
  }
}
