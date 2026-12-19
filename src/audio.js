const AUDIO_PREF_KEY = 'pelican-ride.audio.v1'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const midiToHz = midi => 440 * 2 ** ((midi - 69) / 12)

// 16-bar Sunny Coastal progression in F Major (8-bar A + 8-bar B)
// Each bar: bass MIDI, chord MIDIs (4 notes), lead notes [step, midi, durSteps]
const BARS = [
  // Section A: Bright Sunny Coast
  {
    bass: 41, chord: [53, 57, 60, 64], // Fmaj7
    lead: [[0, 69, 2.5], [3, 72, 2.5], [6, 77, 3], [10, 76, 2], [12, 72, 2], [14, 69, 2]]
  },
  {
    bass: 43, chord: [55, 58, 62, 65], // Gm7
    lead: [[0, 70, 2.5], [3, 74, 2.5], [6, 77, 3.5], [10, 74, 3], [14, 72, 2]]
  },
  {
    bass: 45, chord: [57, 60, 64, 67], // Am7
    lead: [[0, 72, 2.5], [3, 76, 2.5], [6, 79, 3], [10, 76, 2], [12, 72, 2], [14, 69, 2]]
  },
  {
    bass: 46, chord: [58, 62, 65, 69], // Bbmaj7
    lead: [[0, 74, 2.5], [3, 77, 2.5], [6, 81, 3], [10, 79, 2], [12, 77, 2], [14, 74, 2]]
  },
  {
    bass: 41, chord: [53, 57, 60, 64], // Fmaj7
    lead: [[0, 72, 2.5], [3, 69, 2.5], [6, 65, 2], [8, 69, 2.5], [11, 72, 2.5], [14, 76, 2]]
  },
  {
    bass: 50, chord: [53, 57, 60, 64], // Dm9/F
    lead: [[0, 77, 2.5], [3, 74, 2.5], [6, 69, 3.5], [10, 72, 3], [14, 74, 2]]
  },
  {
    bass: 43, chord: [55, 58, 62, 65], // Gm7
    lead: [[0, 70, 2], [2, 72, 2], [4, 74, 3.5], [8, 77, 3.5], [12, 79, 2], [14, 77, 2]]
  },
  {
    bass: 48, chord: [55, 58, 62, 64], // C9
    lead: [[0, 76, 3.5], [4, 74, 2], [6, 72, 3.5], [10, 67, 2], [12, 69, 2], [14, 72, 2]]
  },
  // Section B: Sea Breeze Chorus
  {
    bass: 46, chord: [58, 62, 65, 69], // Bbmaj7
    lead: [[0, 77, 2.5], [3, 81, 2.5], [6, 79, 3.5], [10, 77, 3.5], [14, 74, 2]]
  },
  {
    bass: 48, chord: [55, 60, 64, 69], // C6
    lead: [[0, 76, 2.5], [3, 79, 2.5], [6, 81, 3], [10, 79, 2], [12, 76, 2], [14, 72, 2]]
  },
  {
    bass: 45, chord: [57, 60, 64, 67], // Am7
    lead: [[0, 79, 2.5], [3, 76, 2.5], [6, 72, 3.5], [10, 76, 3.5], [14, 79, 2]]
  },
  {
    bass: 50, chord: [57, 60, 62, 64], // Dm9
    lead: [[0, 81, 2.5], [3, 77, 2.5], [6, 76, 3.5], [10, 74, 3.5], [14, 72, 2]]
  },
  {
    bass: 43, chord: [55, 58, 62, 65], // Gm7
    lead: [[0, 74, 2.5], [3, 77, 2.5], [6, 79, 3], [10, 77, 2], [12, 74, 2], [14, 70, 2]]
  },
  {
    bass: 48, chord: [55, 58, 60, 65], // C7sus4 -> C7 feel
    lead: [[0, 72, 2.5], [3, 77, 2.5], [6, 79, 3.5], [10, 76, 2], [12, 74, 2], [14, 72, 2]]
  },
  {
    bass: 41, chord: [53, 57, 60, 64], // Fmaj7
    lead: [[0, 81, 2.5], [3, 79, 2.5], [6, 77, 3.5], [10, 72, 2], [12, 69, 2], [14, 72, 2]]
  },
  {
    bass: 41, chord: [53, 57, 60, 62], // F6/9 turnaround
    lead: [[0, 77, 3.5], [4, 76, 3.5], [8, 74, 3.5], [12, 72, 3.5]]
  }
]

const COIN_SCALE = [77, 79, 81, 84, 86, 89, 91, 93] // F5 pentatonic ascent

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_PREF_KEY) || 'null')
    return {
      bgm: raw?.bgm !== false,
      sfx: raw?.sfx !== false
    }
  } catch {
    return { bgm: true, sfx: true }
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(AUDIO_PREF_KEY, JSON.stringify(prefs))
  } catch {}
}

function createNoiseBuffer(ctx, seconds, color = 'white') {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  let last = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    if (color === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
      b6 = white * 0.115926
    } else if (color === 'brown') {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.2
    } else {
      data[i] = white
    }
  }
  return buffer
}

function createReverbImpulse(ctx, duration = 1.15) {
  const rate = ctx.sampleRate
  const length = Math.floor(rate * duration)
  const impulse = ctx.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      const env = (1 - t) ** 2.6 * (i < rate * 0.012 ? i / (rate * 0.012) : 1)
      const raw = (Math.random() * 2 - 1) * env
      // Warm gentle coastal air damping
      lp = lp * 0.62 + raw * 0.38
      data[i] = lp * 0.55
    }
  }
  return impulse
}

export function createAudioEngine() {
  const prefs = loadPrefs()
  let ctx = null
  let master = null
  let compressor = null
  let musicBus = null
  let musicFilter = null
  let sfxBus = null
  let ambienceBus = null
  let reverbSend = null
  let whiteNoise = null
  let pinkNoise = null
  let brownNoise = null

  // Continuous ambience nodes
  let windFilter = null
  let windGain = null
  let surfFilter = null
  let surfGain = null
  let tireFilter = null
  let tireGain = null

  // State
  let enabled = false
  let bgmEnabled = prefs.bgm
  let sfxEnabled = prefs.sfx
  let hidden = false
  let scheduler = 0
  let nextStepTime = 0
  let stepIndex = 0
  let lastCoinTime = 0
  let coinStreak = 0
  let lastHubClickTime = 0
  let hubPhase = 0
  let currentState = {
    mode: 'free',
    speed: 18,
    playing: true,
    paused: false,
    ducked: false,
    grounded: true,
    onDeck: false,
    airborne: false,
    sliding: false,
    rainbow: false,
    boosting: false,
    night: 0,
    warmth: 0,
    district: 0,
    distance: 0
  }

  function makePan(pan) {
    if (!ctx || !ctx.createStereoPanner || !pan) return null
    const node = ctx.createStereoPanner()
    node.pan.value = clamp(pan, -1, 1)
    return node
  }

  function route(node, dest, pan = 0, wet = 0) {
    const panner = makePan(pan)
    if (panner) {
      node.connect(panner)
      panner.connect(dest)
      if (wet > 0 && reverbSend) {
        const send = ctx.createGain()
        send.gain.value = wet
        panner.connect(send)
        send.connect(reverbSend)
      }
    } else {
      node.connect(dest)
      if (wet > 0 && reverbSend) {
        const send = ctx.createGain()
        send.gain.value = wet
        node.connect(send)
        send.connect(reverbSend)
      }
    }
  }

  function ensureContext() {
    if (ctx) return ctx
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()

    whiteNoise = createNoiseBuffer(ctx, 3, 'white')
    pinkNoise = createNoiseBuffer(ctx, 4, 'pink')
    brownNoise = createNoiseBuffer(ctx, 4, 'brown')

    compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.knee.value = 18
    compressor.ratio.value = 4
    compressor.attack.value = 0.005
    compressor.release.value = 0.14

    master = ctx.createGain()
    master.gain.value = 0
    master.connect(compressor)
    compressor.connect(ctx.destination)

    musicFilter = ctx.createBiquadFilter()
    musicFilter.type = 'lowpass'
    musicFilter.frequency.value = 16000
    musicFilter.Q.value = 0.7

    musicBus = ctx.createGain()
    musicBus.gain.value = bgmEnabled ? 0.56 : 0
    musicBus.connect(musicFilter)
    musicFilter.connect(master)

    sfxBus = ctx.createGain()
    sfxBus.gain.value = sfxEnabled ? 0.88 : 0
    sfxBus.connect(master)

    ambienceBus = ctx.createGain()
    ambienceBus.gain.value = sfxEnabled ? 0.72 : 0
    ambienceBus.connect(master)

    // Subtle sunny seaside reverb send
    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.24
    const convolver = ctx.createConvolver()
    convolver.buffer = createReverbImpulse(ctx, 1.1)
    reverbSend.connect(convolver)
    convolver.connect(master)

    // 1. Coastal Breeze (pink noise through smooth bandpass)
    const windSrc = ctx.createBufferSource()
    windSrc.buffer = pinkNoise
    windSrc.loop = true
    windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 420
    windFilter.Q.value = 0.65
    windGain = ctx.createGain()
    windGain.gain.value = 0
    windSrc.connect(windFilter)
    windFilter.connect(windGain)
    windGain.connect(ambienceBus)
    windSrc.start()

    // 2. Ocean Surf (brown noise with slow organic wave swell)
    const surfSrc = ctx.createBufferSource()
    surfSrc.buffer = brownNoise
    surfSrc.loop = true
    surfFilter = ctx.createBiquadFilter()
    surfFilter.type = 'lowpass'
    surfFilter.frequency.value = 340
    surfFilter.Q.value = 0.5
    surfGain = ctx.createGain()
    surfGain.gain.value = 0
    surfSrc.connect(surfFilter)
    surfFilter.connect(surfGain)
    surfGain.connect(ambienceBus)
    surfSrc.start()

    // 3. Soft Tire Roll on Coastal Asphalt
    const tireSrc = ctx.createBufferSource()
    tireSrc.buffer = brownNoise
    tireSrc.loop = true
    tireFilter = ctx.createBiquadFilter()
    tireFilter.type = 'bandpass'
    tireFilter.frequency.value = 210
    tireFilter.Q.value = 1.1
    tireGain = ctx.createGain()
    tireGain.gain.value = 0
    tireSrc.connect(tireFilter)
    tireFilter.connect(tireGain)
    tireGain.connect(ambienceBus)
    tireSrc.start()

    return ctx
  }

  // -------------------------------------------------------------------------
  // Musical Synth Voices (BGM)
  // -------------------------------------------------------------------------
  function playRhodesNote(time, midi, dur, vel = 0.08, pan = 0, night = 0) {
    const freq = midiToHz(midi)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(vel, time + 0.012)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, vel * 0.38), time + dur * 0.55)
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.14)

    const body = ctx.createOscillator()
    body.type = 'sine'
    body.frequency.setValueAtTime(freq, time)

    // Electric piano warm bell tine overtone
    const tine = ctx.createOscillator()
    tine.type = 'triangle'
    tine.frequency.setValueAtTime(freq * 2, time)
    const tineGain = ctx.createGain()
    tineGain.gain.setValueAtTime(vel * (0.24 + night * 0.14), time)
    tineGain.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.24, dur * 0.7))

    body.connect(env)
    tine.connect(tineGain)
    tineGain.connect(env)
    route(env, musicBus, pan, 0.28 + night * 0.12)

    body.start(time)
    tine.start(time)
    body.stop(time + dur + 0.16)
    tine.stop(time + Math.min(0.26, dur + 0.05))
  }

  function playMarimba(time, midi, dur, vel = 0.09, pan = 0) {
    const freq = midiToHz(midi)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(vel, time + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur)

    const body = ctx.createOscillator()
    body.type = 'triangle'
    body.frequency.setValueAtTime(freq, time)

    // Woody 4th harmonic mallet click
    const knock = ctx.createOscillator()
    knock.type = 'sine'
    knock.frequency.setValueAtTime(freq * 3.98, time)
    const knockGain = ctx.createGain()
    knockGain.gain.setValueAtTime(vel * 0.32, time)
    knockGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.028)

    body.connect(env)
    knock.connect(knockGain)
    knockGain.connect(env)
    route(env, musicBus, pan, 0.22)

    body.start(time)
    knock.start(time)
    body.stop(time + dur + 0.02)
    knock.stop(time + 0.032)
  }

  function playLead(time, midi, dur, vel = 0.09, brightness = 1, night = 0) {
    const freq = midiToHz(midi)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    const peakCutoff = (2200 + brightness * 1600) * (1 - night * 0.35)
    filter.frequency.setValueAtTime(peakCutoff, time)
    filter.frequency.exponentialRampToValueAtTime(Math.max(550, peakCutoff * 0.38), time + dur)
    filter.Q.value = 1.4

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(vel, time + 0.01)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, vel * 0.52), time + dur * 0.5)
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08)

    const oscA = ctx.createOscillator()
    oscA.type = night > 0.5 ? 'triangle' : 'sawtooth'
    oscA.frequency.setValueAtTime(freq, time)
    oscA.detune.value = -5

    const oscB = ctx.createOscillator()
    oscB.type = 'triangle'
    oscB.frequency.setValueAtTime(freq, time)
    oscB.detune.value = 6

    oscA.connect(filter)
    oscB.connect(filter)
    filter.connect(env)
    route(env, musicBus, 0.08, 0.34)

    oscA.start(time)
    oscB.start(time)
    oscA.stop(time + dur + 0.1)
    oscB.stop(time + dur + 0.1)
  }

  function playBass(time, midi, dur, vel = 0.17, punchy = true) {
    const freq = midiToHz(midi)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(punchy ? 760 : 420, time)
    filter.frequency.exponentialRampToValueAtTime(190, time + dur)
    filter.Q.value = punchy ? 1.5 : 0.7

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(vel, time + 0.008)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, vel * 0.45), time + dur * 0.65)
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.04)

    const sub = ctx.createOscillator()
    sub.type = 'triangle'
    sub.frequency.setValueAtTime(freq, time)

    const body = ctx.createOscillator()
    body.type = 'sawtooth'
    body.frequency.setValueAtTime(freq, time)
    const bodyGain = ctx.createGain()
    bodyGain.gain.value = punchy ? 0.38 : 0.18

    sub.connect(filter)
    body.connect(bodyGain)
    bodyGain.connect(filter)
    filter.connect(env)
    env.connect(musicBus)

    sub.start(time)
    body.start(time)
    sub.stop(time + dur + 0.05)
    body.stop(time + dur + 0.05)
  }

  function playKick(time, vel = 0.28) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(132, time)
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.085)

    const env = ctx.createGain()
    env.gain.setValueAtTime(vel, time)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.19)

    osc.connect(env)
    env.connect(musicBus)
    osc.start(time)
    osc.stop(time + 0.21)
  }

  function playSnare(time, vel = 0.14) {
    const noise = ctx.createBufferSource()
    noise.buffer = whiteNoise
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.value = 1950
    hp.Q.value = 0.75
    const nEnv = ctx.createGain()
    nEnv.gain.setValueAtTime(vel, time)
    nEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.125)
    noise.connect(hp)
    hp.connect(nEnv)
    route(nEnv, musicBus, -0.06, 0.14)
    noise.start(time)
    noise.stop(time + 0.14)

    const body = ctx.createOscillator()
    body.type = 'triangle'
    body.frequency.setValueAtTime(215, time)
    body.frequency.exponentialRampToValueAtTime(125, time + 0.055)
    const bEnv = ctx.createGain()
    bEnv.gain.setValueAtTime(vel * 0.65, time)
    bEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.075)
    body.connect(bEnv)
    bEnv.connect(musicBus)
    body.start(time)
    body.stop(time + 0.085)
  }

  function playHat(time, vel = 0.055, open = false, pan = 0.18) {
    const noise = ctx.createBufferSource()
    noise.buffer = whiteNoise
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = open ? 6800 : 8200
    const env = ctx.createGain()
    env.gain.setValueAtTime(vel, time)
    env.gain.exponentialRampToValueAtTime(0.0001, time + (open ? 0.16 : 0.042))
    noise.connect(hp)
    hp.connect(env)
    route(env, musicBus, pan, 0.05)
    noise.start(time)
    noise.stop(time + (open ? 0.18 : 0.05))
  }

  function playSparkle(time, midi, vel = 0.06, pan = 0) {
    const freq = midiToHz(midi)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, time)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(vel, time + 0.005)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.24)
    osc.connect(env)
    route(env, musicBus, pan, 0.45)
    osc.start(time)
    osc.stop(time + 0.26)
  }

  // -------------------------------------------------------------------------
  // Lookahead BGM Sequencer
  // -------------------------------------------------------------------------
  function currentStepDuration() {
    const { mode, speed } = currentState
    let bpm = 106
    if (mode === 'race') {
      bpm = 124 + 20 * Math.tanh(Math.max(0, speed - 22) / 75)
    } else if (mode === 'over') {
      bpm = 96
    }
    return 60 / bpm / 4
  }

  function scheduleStep(index, time, stepDur) {
    const { mode, night, district, rainbow } = currentState
    if (mode === 'crash') return

    const bar = BARS[Math.floor(index / 16) % BARS.length]
    const step = index % 16

    // Settlement ('over'): mellow Rhodes lounge chords only
    if (mode === 'over') {
      if (step === 0 || step === 8) {
        bar.chord.forEach((midi, i) => {
          playRhodesNote(time + i * 0.018, midi, stepDur * 7.5, 0.045, (i - 1.5) * 0.22, 0.5)
        })
      }
      if (step === 0) playBass(time, bar.bass, stepDur * 7, 0.1, false)
      return
    }

    // Free Ride: relaxed sunny tropical cruise (Rhodes + Marimba + soft shaker)
    if (mode === 'free') {
      if (step === 0) {
        playBass(time, bar.bass, stepDur * 7, 0.13, false)
        bar.chord.forEach((midi, i) => {
          playRhodesNote(time + i * 0.016, midi, stepDur * 6.5, 0.055, (i - 1.5) * 0.25, night)
        })
      } else if (step === 8) {
        playBass(time, bar.bass + 7, stepDur * 5, 0.09, false)
      } else if (step === 10) {
        bar.chord.forEach((midi, i) => {
          playRhodesNote(time + i * 0.012, midi, stepDur * 4, 0.042, (i - 1.5) * 0.25, night)
        })
      }

      // Breezy coastal marimba arpeggio pattern
      const arpPattern = [0, -1, 2, 1, -1, 3, 2, -1, 0, -1, 1, 2, 3, -1, 2, 1]
      const arpSlot = arpPattern[step]
      if (arpSlot >= 0) {
        const midi = bar.chord[arpSlot % bar.chord.length] + 12
        playMarimba(time, midi, stepDur * 1.9, 0.058, (arpSlot - 1.5) * 0.22)
      }

      // Gentle brushed coastal shaker
      if (step % 2 === 0) {
        playHat(time, step % 4 === 2 ? 0.032 : 0.018, false, 0.22)
      }
      if (step === 4 || step === 12) {
        playMarimba(time, 48, 0.05, 0.03, -0.25) // soft rim/wood pulse
      }
      return
    }

    // Challenge Mode ('race'): Upbeat coastal synth-pop / arcade cycling groove
    const isBridge = district === 4
    const isFestive = district === 1 || district === 2 // 商业街 / 游乐园

    // 1. Drums
    if (step === 0 || step === 8 || (step === 10 && !isBridge) || (isBridge && (step === 4 || step === 12))) {
      playKick(time, step === 0 || step === 8 ? 0.26 : 0.2)
    }
    if (step === 4 || step === 12) {
      playSnare(time, 0.145)
    } else if (step === 15 && (Math.floor(index / 16) % 4 === 3)) {
      playSnare(time, 0.085) // upbeat fill pickup
    }
    if (step % 2 === 0) {
      const open = (step === 14 && (isBridge || Math.floor(index / 16) % 2 === 1))
      playHat(time, step % 4 === 2 ? 0.062 : 0.034, open, 0.2)
    } else if (step === 7 || step === 15) {
      playHat(time, 0.024, false, -0.15)
    }

    // 2. Funky Octave Bassline
    if (step === 0) playBass(time, bar.bass, stepDur * 2.5, 0.19, true)
    else if (step === 3) playBass(time, bar.bass + 12, stepDur * 1.5, 0.13, true)
    else if (step === 6) playBass(time, bar.bass + 7, stepDur * 1.8, 0.15, true)
    else if (step === 8) playBass(time, bar.bass, stepDur * 2.2, 0.18, true)
    else if (step === 11) playBass(time, bar.bass + 12, stepDur * 1.5, 0.13, true)
    else if (step === 14) playBass(time, bar.bass + 7, stepDur * 1.6, 0.15, true)

    // 3. Rhythmic Rhodes Chord Stabs
    if (step === 0 || step === 6 || step === 10) {
      const len = step === 10 ? 3.5 : 2.2
      const vel = step === 0 ? 0.056 : 0.044
      bar.chord.forEach((midi, i) => {
        playRhodesNote(time + i * 0.008, midi, stepDur * len, vel, (i - 1.5) * 0.28, night)
      })
    }

    // 4. Coastal Marimba / Bell Counter-groove
    if (step === 2 || step === 5 || step === 9 || step === 13) {
      const noteIdx = (step + Math.floor(index / 16)) % bar.chord.length
      const midi = bar.chord[noteIdx] + 12
      if (isFestive || night > 0.55) {
        playSparkle(time, midi + 12, 0.04, (noteIdx - 1.5) * 0.3)
      } else {
        playMarimba(time, midi, stepDur * 1.6, 0.056, (noteIdx - 1.5) * 0.28)
      }
    }

    // 5. Catchy 16-bar Melodic Lead
    for (const [noteStep, midi, durSteps] of bar.lead) {
      if (noteStep === step) {
        const brightness = isFestive ? 1.25 : isBridge ? 1.1 : 0.95
        playLead(time, midi, stepDur * durSteps * 0.92, 0.088, brightness, night)
      }
    }

    // 6. Rainbow Trail Sparkle Arpeggio
    if (rainbow) {
      const sparkleMidi = bar.chord[step % bar.chord.length] + (step % 8 < 4 ? 24 : 36)
      playSparkle(time, sparkleMidi, 0.048, Math.sin(step * 0.8) * 0.45)
    }
  }

  function tickScheduler() {
    if (!ctx || !enabled || hidden || !bgmEnabled) return
    const now = ctx.currentTime
    if (nextStepTime < now - 0.15) nextStepTime = now + 0.04
    const lookahead = 0.12
    while (nextStepTime < now + lookahead) {
      const stepDur = currentStepDuration()
      scheduleStep(stepIndex, nextStepTime, stepDur)
      nextStepTime += stepDur
      stepIndex++
    }
  }

  function startScheduler() {
    if (scheduler) return
    if (ctx) nextStepTime = ctx.currentTime + 0.05
    scheduler = window.setInterval(tickScheduler, 25)
  }

  function stopScheduler() {
    if (!scheduler) return
    clearInterval(scheduler)
    scheduler = 0
  }

  // -------------------------------------------------------------------------
  // Layered Sound Effects (SFX)
  // -------------------------------------------------------------------------
  function canSfx() {
    return enabled && sfxEnabled && !hidden && ctx && ctx.state === 'running'
  }

  function playBell(double = false) {
    if (!canSfx()) return
    const strikes = double ? [0, 0.125] : [0]
    const now = ctx.currentTime
    for (const offset of strikes) {
      const t = now + offset
      const base = 1568 // G6 metallic bell
      const partials = [
        [1, 0.12, 0.58],
        [2.76, 0.055, 0.24],
        [5.4, 0.025, 0.1]
      ]
      for (const [ratio, gainVal, decay] of partials) {
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(base * ratio, t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(gainVal, t + 0.002)
        env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
        osc.connect(env)
        route(env, sfxBus, 0.12, 0.35)
        osc.start(t)
        osc.stop(t + decay + 0.02)
      }
    }
  }

  function playJump() {
    if (!canSfx()) return
    const now = ctx.currentTime

    // 1. Crisp rubber tire pop
    const pop = ctx.createOscillator()
    pop.type = 'sine'
    pop.frequency.setValueAtTime(165, now)
    pop.frequency.exponentialRampToValueAtTime(68, now + 0.075)
    const popEnv = ctx.createGain()
    popEnv.gain.setValueAtTime(0.22, now)
    popEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.085)
    pop.connect(popEnv)
    popEnv.connect(sfxBus)
    pop.start(now)
    pop.stop(now + 0.095)

    // 2. Elastic upward breeze whoosh
    const noise = ctx.createBufferSource()
    noise.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(480, now)
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.15)
    bp.Q.value = 1.6
    const nEnv = ctx.createGain()
    nEnv.gain.setValueAtTime(0.0001, now)
    nEnv.gain.linearRampToValueAtTime(0.18, now + 0.03)
    nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    noise.connect(bp)
    bp.connect(nEnv)
    route(nEnv, sfxBus, 0, 0.12)
    noise.start(now)
    noise.stop(now + 0.17)

    // 3. Playful marimba spring lift
    const lift = ctx.createOscillator()
    lift.type = 'triangle'
    lift.frequency.setValueAtTime(midiToHz(65), now)
    lift.frequency.exponentialRampToValueAtTime(midiToHz(74), now + 0.12)
    const lEnv = ctx.createGain()
    lEnv.gain.setValueAtTime(0.0001, now)
    lEnv.gain.linearRampToValueAtTime(0.11, now + 0.01)
    lEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    lift.connect(lEnv)
    route(lEnv, sfxBus, 0, 0.18)
    lift.start(now)
    lift.stop(now + 0.15)
  }

  function playLand(intensity = 0.6) {
    if (!canSfx()) return
    const now = ctx.currentTime
    const strength = clamp(intensity, 0.35, 1.35)

    // Soft tire thump
    const thud = ctx.createOscillator()
    thud.type = 'sine'
    thud.frequency.setValueAtTime(112 * (0.9 + strength * 0.12), now)
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.095)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.2 * strength, now)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
    thud.connect(env)
    env.connect(sfxBus)
    thud.start(now)
    thud.stop(now + 0.12)

    // Brief asphalt gravel scuff
    const scuff = ctx.createBufferSource()
    scuff.buffer = brownNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 780
    bp.Q.value = 0.9
    const sEnv = ctx.createGain()
    sEnv.gain.setValueAtTime(0.14 * strength, now)
    sEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    scuff.connect(bp)
    bp.connect(sEnv)
    sEnv.connect(sfxBus)
    scuff.start(now)
    scuff.stop(now + 0.08)
  }

  function playRampLaunch(velocity = 5) {
    if (!canSfx()) return
    const now = ctx.currentTime
    const power = clamp(velocity / 9, 0.45, 1.15)

    // Soaring wind rush
    const wind = ctx.createBufferSource()
    wind.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(340, now)
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.28)
    bp.Q.value = 1.4
    const wEnv = ctx.createGain()
    wEnv.gain.setValueAtTime(0.0001, now)
    wEnv.gain.linearRampToValueAtTime(0.22 * power, now + 0.05)
    wEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.34)
    wind.connect(bp)
    bp.connect(wEnv)
    route(wEnv, sfxBus, 0, 0.25)
    wind.start(now)
    wind.stop(now + 0.36)

    // Uplifting harmonic flight chord
    const notes = [65, 69, 72, 77] // F4 A4 C5 F5
    notes.forEach((midi, i) => {
      const t = now + i * 0.028
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(midiToHz(midi), t)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.065 * power, t + 0.012)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
      osc.connect(env)
      route(env, sfxBus, (i - 1.5) * 0.25, 0.4)
      osc.start(t)
      osc.stop(t + 0.32)
    })
  }

  function playFreehubClick(time, vol = 0.024) {
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(2400, time)
    osc.frequency.exponentialRampToValueAtTime(980, time + 0.009)
    const env = ctx.createGain()
    env.gain.setValueAtTime(vol, time)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.012)
    osc.connect(env)
    env.connect(ambienceBus)
    osc.start(time)
    osc.stop(time + 0.015)
  }

  function playLaneChange(direction = 0) {
    if (!canSfx()) return
    const now = ctx.currentTime
    const pan = clamp(direction * 0.45, -0.5, 0.5)

    // Tire carve swish
    const swish = ctx.createBufferSource()
    swish.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(850, now)
    bp.frequency.exponentialRampToValueAtTime(1750, now + 0.095)
    bp.Q.value = 1.8
    const nEnv = ctx.createGain()
    nEnv.gain.setValueAtTime(0.0001, now)
    nEnv.gain.linearRampToValueAtTime(0.15, now + 0.02)
    nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
    swish.connect(bp)
    bp.connect(nEnv)
    route(nEnv, sfxBus, pan, 0.08)
    swish.start(now)
    swish.stop(now + 0.12)

    // Subtle crisp directional pip
    const pip = ctx.createOscillator()
    pip.type = 'triangle'
    pip.frequency.setValueAtTime(direction > 0 ? 460 : 520, now)
    pip.frequency.exponentialRampToValueAtTime(direction > 0 ? 600 : 400, now + 0.065)
    const pEnv = ctx.createGain()
    pEnv.gain.setValueAtTime(0.0001, now)
    pEnv.gain.linearRampToValueAtTime(0.055, now + 0.008)
    pEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
    pip.connect(pEnv)
    route(pEnv, sfxBus, pan, 0.1)
    pip.start(now)
    pip.stop(now + 0.085)
  }

  function playDive() {
    if (!canSfx()) return
    const now = ctx.currentTime
    // Crisp downward aerodynamic dive slice
    const slice = ctx.createBufferSource()
    slice.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(2400, now)
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.19)
    bp.Q.value = 2.0
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.24, now + 0.02)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.21)
    slice.connect(bp)
    bp.connect(env)
    route(env, sfxBus, 0, 0.12)
    slice.start(now)
    slice.stop(now + 0.23)

    const drop = ctx.createOscillator()
    drop.type = 'triangle'
    drop.frequency.setValueAtTime(480, now)
    drop.frequency.exponentialRampToValueAtTime(140, now + 0.16)
    const dEnv = ctx.createGain()
    dEnv.gain.setValueAtTime(0.0001, now)
    dEnv.gain.linearRampToValueAtTime(0.095, now + 0.012)
    dEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    drop.connect(dEnv)
    dEnv.connect(sfxBus)
    drop.start(now)
    drop.stop(now + 0.19)
  }

  function playSlide() {
    if (!canSfx()) return
    const now = ctx.currentTime

    // Smooth aerodynamic duck whoosh
    const whoosh = ctx.createBufferSource()
    whoosh.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(1850, now)
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.24)
    bp.Q.value = 1.5
    const wEnv = ctx.createGain()
    wEnv.gain.setValueAtTime(0.0001, now)
    wEnv.gain.linearRampToValueAtTime(0.22, now + 0.03)
    wEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.27)
    whoosh.connect(bp)
    bp.connect(wEnv)
    route(wEnv, sfxBus, 0, 0.14)
    whoosh.start(now)
    whoosh.stop(now + 0.29)

    // Gentle low glide tone (smooth, not harsh)
    const body = ctx.createOscillator()
    body.type = 'triangle'
    body.frequency.setValueAtTime(340, now)
    body.frequency.exponentialRampToValueAtTime(165, now + 0.17)
    const bEnv = ctx.createGain()
    bEnv.gain.setValueAtTime(0.0001, now)
    bEnv.gain.linearRampToValueAtTime(0.085, now + 0.015)
    bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.19)
    body.connect(bEnv)
    bEnv.connect(sfxBus)
    body.start(now)
    body.stop(now + 0.2)
  }

  function playCoin() {
    if (!canSfx()) return
    const now = ctx.currentTime
    // Merge simultaneous rapid coin pickups cleanly
    if (now - lastCoinTime < 0.045) return
    if (now - lastCoinTime < 0.72) coinStreak = Math.min(COIN_SCALE.length - 1, coinStreak + 1)
    else coinStreak = 0
    lastCoinTime = now

    const midi = COIN_SCALE[coinStreak]
    const freq = midiToHz(midi)
    const pan = (coinStreak % 2 === 0 ? -0.15 : 0.15)

    // Primary crystalline metallic coin chime
    const osc1 = ctx.createOscillator()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(freq, now)
    osc1.frequency.setValueAtTime(freq * 1.25, now + 0.048)

    const env1 = ctx.createGain()
    env1.gain.setValueAtTime(0.0001, now)
    env1.gain.linearRampToValueAtTime(0.115, now + 0.004)
    env1.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
    osc1.connect(env1)
    route(env1, sfxBus, pan, 0.26)
    osc1.start(now)
    osc1.stop(now + 0.26)

    // Bright upper sparkle partial
    const osc2 = ctx.createOscillator()
    osc2.type = 'triangle'
    osc2.frequency.setValueAtTime(freq * 2, now + 0.048)
    const env2 = ctx.createGain()
    env2.gain.setValueAtTime(0.0001, now + 0.048)
    env2.gain.linearRampToValueAtTime(0.045, now + 0.054)
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
    osc2.connect(env2)
    route(env2, sfxBus, -pan, 0.32)
    osc2.start(now + 0.048)
    osc2.stop(now + 0.24)
  }

  function playClear({ kind = 'jump', perfect = false, streak = 1, rainbow = false } = {}) {
    if (!canSfx()) return
    const now = ctx.currentTime

    if (kind === 'slide') {
      // Sleek under-bar slide success chime
      const notes = [74, 81] // D5 -> A5
      notes.forEach((midi, i) => {
        const t = now + i * 0.05
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.1, t + 0.006)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
        osc.connect(env)
        route(env, sfxBus, i ? 0.16 : -0.16, 0.28)
        osc.start(t)
        osc.stop(t + 0.22)
      })
    } else if (perfect) {
      // Sparkling Fmaj9 bell arpeggio!
      const notes = [77, 81, 84, 88] // F5 A5 C6 E6
      notes.forEach((midi, i) => {
        const t = now + i * 0.036
        const osc = ctx.createOscillator()
        osc.type = i === 3 ? 'sine' : 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.11, t + 0.006)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
        osc.connect(env)
        route(env, sfxBus, (i - 1.5) * 0.22, 0.38)
        osc.start(t)
        osc.stop(t + 0.3)
      })
    } else {
      // Warm cheerful jump clear two-note marimba
      const notes = [72, 77] // C5 -> F5
      notes.forEach((midi, i) => {
        const t = now + i * 0.055
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.095, t + 0.005)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.17)
        osc.connect(env)
        route(env, sfxBus, 0, 0.22)
        osc.start(t)
        osc.stop(t + 0.19)
      })
    }

    // 5x Streak Fanfare
    if (streak > 0 && streak % 5 === 0) {
      const fanfare = [77, 81, 84, 89] // F5 A5 C6 F6
      fanfare.forEach((midi, i) => {
        const t = now + 0.12 + i * 0.055
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.09, t + 0.008)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
        osc.connect(env)
        route(env, sfxBus, (i - 1.5) * 0.24, 0.4)
        osc.start(t)
        osc.stop(t + 0.34)
      })
    }

    // 10x Rainbow Glissando
    if (rainbow) {
      const gliss = [77, 79, 81, 84, 86, 89, 93]
      gliss.forEach((midi, i) => {
        const t = now + 0.08 + i * 0.042
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.085, t + 0.005)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
        osc.connect(env)
        route(env, sfxBus, (i / 6 - 0.5) * 0.85, 0.5)
        osc.start(t)
        osc.stop(t + 0.47)
      })
    }
  }

  function playBypass() {
    if (!canSfx()) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(midiToHz(67), now)
    osc.frequency.exponentialRampToValueAtTime(midiToHz(72), now + 0.06)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.036, now + 0.005)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
    osc.connect(env)
    route(env, sfxBus, 0, 0.14)
    osc.start(now)
    osc.stop(now + 0.085)
  }

  function playSpeedUp() {
    if (!canSfx()) return
    const now = ctx.currentTime
    // Subtle breezy boost swell
    const noise = ctx.createBufferSource()
    noise.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(520, now)
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.22)
    bp.Q.value = 1.6
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.09, now + 0.06)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.26)
    noise.connect(bp)
    bp.connect(env)
    route(env, sfxBus, 0, 0.15)
    noise.start(now)
    noise.stop(now + 0.28)

    const tone = ctx.createOscillator()
    tone.type = 'sine'
    tone.frequency.setValueAtTime(midiToHz(69), now)
    tone.frequency.exponentialRampToValueAtTime(midiToHz(74), now + 0.18)
    const tEnv = ctx.createGain()
    tEnv.gain.setValueAtTime(0.0001, now)
    tEnv.gain.linearRampToValueAtTime(0.042, now + 0.02)
    tEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
    tone.connect(tEnv)
    route(tEnv, sfxBus, 0, 0.22)
    tone.start(now)
    tone.stop(now + 0.22)
  }

  function playMilestone(isRecord = false) {
    if (!canSfx()) return
    const now = ctx.currentTime
    const notes = isRecord
      ? [[0, 77, 0.16], [0.09, 81, 0.16], [0.18, 84, 0.18], [0.27, 86, 0.16], [0.36, 89, 0.55]]
      : [[0, 72, 0.14], [0.08, 77, 0.16], [0.16, 81, 0.34]]

    for (const [offset, midi, dur] of notes) {
      const t = now + offset
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(midiToHz(midi), t)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(isRecord ? 0.125 : 0.095, t + 0.008)
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      osc.connect(env)
      route(env, sfxBus, (offset * 2 - 0.3) * 0.4, 0.38)
      osc.start(t)
      osc.stop(t + dur + 0.03)
    }
  }

  function playDistrictChange() {
    if (!canSfx()) return
    const now = ctx.currentTime
    const chimes = [77, 81, 84]
    chimes.forEach((midi, i) => {
      const t = now + i * 0.075
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(midiToHz(midi), t)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.048, t + 0.01)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.42)
      osc.connect(env)
      route(env, sfxBus, (i - 1) * 0.35, 0.48)
      osc.start(t)
      osc.stop(t + 0.44)
    })
  }

  function playCrash() {
    if (!canSfx()) return
    const now = ctx.currentTime

    // 1. Brake tire screech
    const skid = ctx.createBufferSource()
    skid.buffer = whiteNoise
    const skidFilter = ctx.createBiquadFilter()
    skidFilter.type = 'bandpass'
    skidFilter.frequency.setValueAtTime(2500, now)
    skidFilter.frequency.exponentialRampToValueAtTime(750, now + 0.17)
    skidFilter.Q.value = 4.2
    const skidEnv = ctx.createGain()
    skidEnv.gain.setValueAtTime(0.14, now)
    skidEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    skid.connect(skidFilter)
    skidFilter.connect(skidEnv)
    skidEnv.connect(sfxBus)
    skid.start(now)
    skid.stop(now + 0.19)

    // 2. Comedic hollow bonk impact
    const bonk = ctx.createOscillator()
    bonk.type = 'triangle'
    bonk.frequency.setValueAtTime(220, now + 0.03)
    bonk.frequency.exponentialRampToValueAtTime(48, now + 0.28)
    const bonkEnv = ctx.createGain()
    bonkEnv.gain.setValueAtTime(0.0001, now + 0.03)
    bonkEnv.gain.linearRampToValueAtTime(0.32, now + 0.04)
    bonkEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.32)
    bonk.connect(bonkEnv)
    bonkEnv.connect(sfxBus)
    bonk.start(now + 0.03)
    bonk.stop(now + 0.34)

    // Impact crunch
    const crunch = ctx.createBufferSource()
    crunch.buffer = brownNoise
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 620
    const cEnv = ctx.createGain()
    cEnv.gain.setValueAtTime(0.28, now + 0.03)
    cEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
    crunch.connect(lp)
    lp.connect(cEnv)
    cEnv.connect(sfxBus)
    crunch.start(now + 0.03)
    crunch.stop(now + 0.24)

    // 3. Cartoon dizzy stars twinkling around the pelican's head
    const stars = [86, 81, 84, 79, 82]
    stars.forEach((midi, i) => {
      const t = now + 0.26 + i * 0.115
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(midiToHz(midi), t)
      osc.frequency.exponentialRampToValueAtTime(midiToHz(midi - 2), t + 0.095)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.068 * (1 - i * 0.12), t + 0.006)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
      osc.connect(env)
      route(env, sfxBus, Math.sin(i * 1.9) * 0.55, 0.38)
      osc.start(t)
      osc.stop(t + 0.15)
    })
  }

  function playPowerup(kind = 'magnet') {
    if (!canSfx()) return
    const now = ctx.currentTime
    const motifs = {
      shield: [77, 84, 89],
      magnet: [74, 79, 86, 91],
      boost: [72, 79, 84, 91],
      double: [81, 84, 89, 93],
      jump: [67, 74, 79, 86]
    }
    const notes = motifs[kind] || motifs.magnet
    notes.forEach((midi, i) => {
      const t = now + i * 0.048
      const osc = ctx.createOscillator()
      osc.type = kind === 'boost' ? 'sawtooth' : 'triangle'
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = kind === 'boost' ? 3200 : 5200
      osc.frequency.setValueAtTime(midiToHz(midi), t)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(kind === 'boost' ? 0.08 : 0.105, t + 0.006)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
      osc.connect(filter)
      filter.connect(env)
      route(env, sfxBus, (i - (notes.length - 1) / 2) * 0.24, 0.42)
      osc.start(t)
      osc.stop(t + 0.3)
    })
    if (kind === 'boost') {
      const rush = ctx.createBufferSource()
      rush.buffer = pinkNoise
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(420, now)
      bp.frequency.exponentialRampToValueAtTime(2800, now + 0.36)
      bp.Q.value = 1.2
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, now)
      env.gain.linearRampToValueAtTime(0.24, now + 0.05)
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)
      rush.connect(bp)
      bp.connect(env)
      route(env, sfxBus, 0, 0.24)
      rush.start(now)
      rush.stop(now + 0.45)
    }
  }

  function playShieldBreak() {
    if (!canSfx()) return
    const now = ctx.currentTime
    // Deflection bounce thump
    const body = ctx.createOscillator()
    body.type = 'sine'
    body.frequency.setValueAtTime(280, now)
    body.frequency.exponentialRampToValueAtTime(78, now + 0.16)
    const bEnv = ctx.createGain()
    bEnv.gain.setValueAtTime(0.26, now)
    bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    body.connect(bEnv)
    bEnv.connect(sfxBus)
    body.start(now)
    body.stop(now + 0.2)
    // Crystalline energy shards
    ;[93, 88, 84, 79].forEach((midi, i) => {
      const t = now + i * 0.032
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(midiToHz(midi), t)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(0.09, t + 0.003)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      osc.connect(env)
      route(env, sfxBus, (i % 2 ? 0.45 : -0.45), 0.45)
      osc.start(t)
      osc.stop(t + 0.24)
    })
  }

  function playSmash() {
    if (!canSfx()) return
    const now = ctx.currentTime
    const thump = ctx.createOscillator()
    thump.type = 'triangle'
    thump.frequency.setValueAtTime(190, now)
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.14)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.24, now)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    thump.connect(env)
    env.connect(sfxBus)
    thump.start(now)
    thump.stop(now + 0.18)
    const pop = ctx.createOscillator()
    pop.type = 'sine'
    pop.frequency.setValueAtTime(midiToHz(79), now + 0.02)
    pop.frequency.exponentialRampToValueAtTime(midiToHz(86), now + 0.12)
    const pEnv = ctx.createGain()
    pEnv.gain.setValueAtTime(0.0001, now + 0.02)
    pEnv.gain.linearRampToValueAtTime(0.09, now + 0.03)
    pEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)
    pop.connect(pEnv)
    route(pEnv, sfxBus, 0, 0.22)
    pop.start(now + 0.02)
    pop.stop(now + 0.17)
  }

  function playStartChallenge() {
    if (!canSfx()) return
    playBell(true)
    const now = ctx.currentTime
    // Upbeat breeze launch whoosh
    const noise = ctx.createBufferSource()
    noise.buffer = pinkNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(320, now)
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.45)
    bp.Q.value = 1.1
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.16, now + 0.08)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.48)
    noise.connect(bp)
    bp.connect(env)
    route(env, sfxBus, 0, 0.2)
    noise.start(now)
    noise.stop(now + 0.5)
  }

  function playUi(type = 'click') {
    if (!canSfx()) return
    const now = ctx.currentTime

    if (type === 'purchase') {
      const notes = [77, 81, 84, 89]
      notes.forEach((midi, i) => {
        const t = now + i * 0.055
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.11, t + 0.006)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
        osc.connect(env)
        route(env, sfxBus, (i - 1.5) * 0.2, 0.32)
        osc.start(t)
        osc.stop(t + 0.32)
      })
      return
    }

    if (type === 'equip') {
      const notes = [69, 77]
      notes.forEach((midi, i) => {
        const t = now + i * 0.045
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.09, t + 0.005)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
        osc.connect(env)
        route(env, sfxBus, 0, 0.16)
        osc.start(t)
        osc.stop(t + 0.16)
      })
      return
    }

    if (type === 'error') {
      [55, 50].forEach((midi, i) => {
        const t = now + i * 0.085
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.1, t + 0.006)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
        osc.connect(env)
        env.connect(sfxBus)
        osc.start(t)
        osc.stop(t + 0.12)
      })
      return
    }

    if (type === 'pause' || type === 'resume') {
      const pair = type === 'pause' ? [76, 69] : [69, 76]
      pair.forEach((midi, i) => {
        const t = now + i * 0.055
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(midiToHz(midi), t)
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t)
        env.gain.linearRampToValueAtTime(0.075, t + 0.006)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
        osc.connect(env)
        route(env, sfxBus, 0, 0.15)
        osc.start(t)
        osc.stop(t + 0.13)
      })
      return
    }

    // Default soft wooden UI click
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(type === 'close' ? 520 : 680, now)
    osc.frequency.exponentialRampToValueAtTime(type === 'close' ? 390 : 820, now + 0.045)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.06, now + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
    osc.connect(env)
    route(env, sfxBus, 0, 0.08)
    osc.start(now)
    osc.stop(now + 0.065)
  }

  // -------------------------------------------------------------------------
  // Continuous State Update (per animation frame)
  // -------------------------------------------------------------------------
  function syncBusGains() {
    if (!ctx) return
    const now = ctx.currentTime
    const active = enabled && !hidden
    master.gain.setTargetAtTime(active ? 1 : 0, now, 0.03)
    const duckFactor = currentState.ducked || currentState.paused ? 0.36 : 1
    const crashFactor = currentState.mode === 'crash' ? 0.001 : 1
    musicBus.gain.setTargetAtTime(bgmEnabled ? 0.54 * duckFactor * crashFactor : 0, now, 0.08)
    musicFilter.frequency.setTargetAtTime(currentState.ducked || currentState.paused ? 680 : 16000, now, 0.1)
    sfxBus.gain.setTargetAtTime(sfxEnabled ? 0.88 : 0, now, 0.03)
    ambienceBus.gain.setTargetAtTime(sfxEnabled ? 0.72 : 0, now, 0.05)
  }

  function update(state) {
    Object.assign(currentState, state)
    if (!ctx) return
    syncBusGains()
    if (!enabled || hidden || !sfxEnabled) {
      windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
      surfGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
      tireGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06)
      return
    }

    const now = ctx.currentTime
    const { speed, playing, grounded, onDeck, airborne, sliding, boosting, distance } = currentState
    const windAmt = Math.tanh(speed / 70)

    // 1. Coastal breeze scales smoothly with speed & airborne height
    const breezeFreq = 320 + windAmt * 980 + (airborne ? 280 : 0) + (boosting ? 460 : 0) + (sliding ? -120 : 0) + 55 * Math.sin(distance * 0.45)
    const breezeVol = playing ? (0.024 + windAmt * 0.115 + (airborne ? 0.038 : 0) + (boosting ? 0.055 : 0)) : 0.008
    windFilter.frequency.setTargetAtTime(clamp(breezeFreq, 180, 2600), now, 0.09)
    windGain.gain.setTargetAtTime(breezeVol, now, 0.1)

    // 2. Gentle ocean waves (slow natural ebb & flow ~7.5s cycle)
    const wave = 0.5 + 0.5 * Math.sin(now * 0.82)
    surfFilter.frequency.setTargetAtTime(210 + wave * 240, now, 0.15)
    surfGain.gain.setTargetAtTime(0.022 + wave * 0.032, now, 0.15)

    // 3. Soft tire roll on asphalt or hollow wooden boardwalk deck
    const onRoad = playing && grounded && !airborne
    tireFilter.frequency.setTargetAtTime((onDeck ? 290 : 160) + windAmt * 210, now, 0.08)
    tireGain.gain.setTargetAtTime(onRoad ? (onDeck ? 0.022 : 0.012) + windAmt * (onDeck ? 0.052 : 0.038) : 0, now, 0.05)

    // 4. Authentic delicate bicycle freehub clicks while coasting airborne
    if (playing && airborne && now - lastHubClickTime > 0.048) {
      hubPhase++
      lastHubClickTime = now
      playFreehubClick(now, 0.02 + (hubPhase % 2) * 0.006)
    }
  }

  function setEnabled(next) {
    enabled = !!next
    if (enabled) {
      ensureContext()
      if (ctx) {
        ctx.resume().then(() => {
          if (!enabled) return
          syncBusGains()
          if (bgmEnabled) startScheduler()
          if (sfxEnabled) playBell(false)
        }).catch(() => {})
      }
    } else {
      stopScheduler()
      syncBusGains()
    }
    return enabled
  }

  function setBgmEnabled(next) {
    bgmEnabled = !!next
    savePrefs({ bgm: bgmEnabled, sfx: sfxEnabled })
    if (enabled && bgmEnabled) startScheduler()
    else if (!bgmEnabled) stopScheduler()
    syncBusGains()
    return bgmEnabled
  }

  function setSfxEnabled(next) {
    sfxEnabled = !!next
    savePrefs({ bgm: bgmEnabled, sfx: sfxEnabled })
    syncBusGains()
    return sfxEnabled
  }

  function setHidden(isHidden) {
    hidden = !!isHidden
    if (!ctx) return
    if (hidden) {
      stopScheduler()
      ctx.suspend().catch(() => {})
    } else if (enabled) {
      ctx.resume().then(() => {
        if (bgmEnabled) startScheduler()
        syncBusGains()
      }).catch(() => {})
    }
  }

  function resetTrack() {
    stepIndex = 0
    coinStreak = 0
    if (ctx) nextStepTime = ctx.currentTime + 0.05
  }

  return {
    get enabled() { return enabled },
    get bgmEnabled() { return bgmEnabled },
    get sfxEnabled() { return sfxEnabled },
    setEnabled,
    setBgmEnabled,
    setSfxEnabled,
    setHidden,
    resetTrack,
    update,
    playBell,
    playJump,
    playLand,
    playRampLaunch,
    playLaneChange,
    playDive,
    playSlide,
    playCoin,
    playClear,
    playBypass,
    playSpeedUp,
    playMilestone,
    playDistrictChange,
    playCrash,
    playPowerup,
    playShieldBreak,
    playSmash,
    playStartChallenge,
    playUi
  }
}
