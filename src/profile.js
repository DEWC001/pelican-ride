export const PROFILE_KEY = 'pelican-ride.profile.v3'
export const LEGACY_BEST_KEY = 'pelican-ride.best.v2'
const LOCK_NAME = 'pelican-ride-profile-v3'
const LOCK_DB = 'pelican-ride-profile-v3-locks'
const LOCK_STORE = 'locks'
const LOCK_GATE = 'gate'
const MAX_SETTLED = 128
const MAX_RETIRED = 4096
const MAX_SCORES = 100

export const ITEMS = {
  'bike.mint': { id: 'bike.mint', category: 'bike', name: '海风经典款', price: 0, note: '薄荷绿复古车' },
  'bike.coral': { id: 'bike.coral', category: 'bike', name: '日落公路车', price: 60, note: '珊瑚橙弯把公路车' },
  'bike.navy': { id: 'bike.navy', category: 'bike', name: '港湾旅行车', price: 100, note: '海军蓝车架与后架包' },
  'kit.classic': { id: 'kit.classic', category: 'kit', name: '海风经典款', price: 0, note: '红白帽与红围巾' },
  'kit.salt': { id: 'kit.salt', category: 'kit', name: '海盐队服', price: 30, note: '蓝白条纹与短围巾' },
  'kit.sunset': { id: 'kit.sunset', category: 'kit', name: '落日队服', price: 45, note: '暖黄上衣与橙色帽' }
}

export const ITEM_LIST = Object.values(ITEMS)
export const DEFAULT_EQUIPPED = { bike: 'bike.mint', kit: 'kit.classic' }
const DEFAULT_OWNED = ['bike.mint', 'kit.classic']
const STORAGE_WARNING = '本次进度仅在当前页面有效'

function defaults() {
  return {
    schema: 3,
    bestMeters: 0,
    wallet: 0,
    owned: [...DEFAULT_OWNED],
    equipped: { ...DEFAULT_EQUIPPED },
    lighting: 'auto',
    settledRunIds: [],
    retiredRunIds: [],
    scores: []
  }
}

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback
const whole = (value, fallback = 0) => Math.max(0, Math.floor(finite(value, fallback)))

function normalizeScore(score) {
  if (!score || typeof score !== 'object' || typeof score.runId !== 'string' || !score.runId) return null
  const endedAt = typeof score.endedAt === 'string' && !Number.isNaN(Date.parse(score.endedAt))
    ? score.endedAt
    : new Date(0).toISOString()
  return {
    runId: score.runId,
    meters: whole(score.meters),
    perfect: whole(score.perfect),
    coins: whole(score.coins),
    endedAt
  }
}

export function normalizeProfile(raw) {
  const base = defaults()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const owned = new Set(DEFAULT_OWNED)
  if (Array.isArray(raw.owned)) for (const id of raw.owned) if (ITEMS[id]) owned.add(id)
  const equipped = { ...DEFAULT_EQUIPPED }
  if (raw.equipped && typeof raw.equipped === 'object') {
    for (const category of ['bike', 'kit']) {
      const id = raw.equipped[category]
      if (ITEMS[id]?.category === category && owned.has(id)) equipped[category] = id
    }
  }
  const settledRunIds = []
  const seen = new Set()
  if (Array.isArray(raw.settledRunIds)) {
    for (const id of raw.settledRunIds.slice(-MAX_SETTLED)) {
      if (typeof id === 'string' && id && !seen.has(id)) {
        seen.add(id)
        settledRunIds.push(id)
      }
    }
  }
  const retiredRunIds = []
  const retiredSeen = new Set(seen)
  if (Array.isArray(raw.retiredRunIds)) {
    for (const id of raw.retiredRunIds.slice(-MAX_RETIRED)) {
      if (typeof id === 'string' && id && !retiredSeen.has(id)) {
        retiredSeen.add(id)
        retiredRunIds.push(id)
      }
    }
  }
  const scores = []
  const scoreIds = new Set()
  if (Array.isArray(raw.scores)) {
    for (const entry of raw.scores) {
      const score = normalizeScore(entry)
      if (!score || scoreIds.has(score.runId)) continue
      scoreIds.add(score.runId)
      scores.push(score)
    }
  }
  scores.sort(compareScores)
  return {
    schema: 3,
    bestMeters: Math.max(whole(raw.bestMeters), ...scores.map(score => score.meters)),
    wallet: whole(raw.wallet),
    owned: [...owned],
    equipped,
    lighting: raw.lighting === 'day' ? 'day' : 'auto',
    settledRunIds,
    retiredRunIds,
    scores: scores.slice(0, MAX_SCORES)
  }
}

export function compareScores(a, b) {
  if (b.meters !== a.meters) return b.meters - a.meters
  if (b.perfect !== a.perfect) return b.perfect - a.perfect
  const time = Date.parse(a.endedAt) - Date.parse(b.endedAt)
  if (time) return time
  return 0
}

export function rankOf(profile, runId) {
  const index = profile.scores.findIndex(score => score.runId === runId)
  return index < 0 ? null : index + 1
}

function safeStorage() {
  try {
    const storage = globalThis.localStorage
    if (!storage) return null
    return storage
  } catch {
    return null
  }
}

function readLegacyBest(storage) {
  if (!storage) return { value: 0, ok: false }
  try {
    const raw = storage.getItem(LEGACY_BEST_KEY)
    if (raw === null || raw === '') return { value: 0, ok: true }
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0) return { value: 0, ok: false }
    return { value: Math.floor(value), ok: true }
  } catch {
    return { value: 0, ok: false }
  }
}

export function createProfileStore(options = {}) {
  const storage = 'storage' in options ? options.storage : safeStorage()
  const locks = 'locks' in options ? options.locks : globalThis.navigator?.locks
  const idb = 'indexedDB' in options ? options.indexedDB : globalThis.indexedDB
  let canPersist = !!storage
  let corruptRaw = null
  let warning = storage ? '' : STORAGE_WARNING
  const listeners = new Set()
  let queue = Promise.resolve()
  let data = defaults()
  let lockDbPromise = null

  function notify() {
    for (const listener of listeners) {
      try { listener(data) } catch {}
    }
  }

  function readFromStorage() {
    if (!storage) return { profile: defaults(), migrated: false, ok: false }
    let raw
    try {
      raw = storage.getItem(PROFILE_KEY)
    } catch {
      canPersist = false
      warning = STORAGE_WARNING
      return { profile: data || defaults(), ok: false }
    }
    if (raw === null) {
      const legacy = readLegacyBest(storage)
      const profile = defaults()
      profile.bestMeters = legacy.value
      return { profile, migrated: legacy.value > 0, ok: true }
    }
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid profile')
      return { profile: normalizeProfile(parsed), ok: true }
    } catch {
      corruptRaw = raw
      canPersist = false
      warning = STORAGE_WARNING
      const legacy = readLegacyBest(storage)
      const profile = defaults()
      profile.bestMeters = legacy.value
      return { profile, ok: false }
    }
  }

  function commit(next, { legacyBest = false } = {}) {
    data = next
    if (!canPersist || !storage) {
      notify()
      return false
    }
    try {
      storage.setItem(PROFILE_KEY, JSON.stringify(next))
    } catch {
      canPersist = false
      warning = STORAGE_WARNING
      notify()
      return false
    }
    if (legacyBest) {
      try { storage.setItem(LEGACY_BEST_KEY, String(next.bestMeters)) } catch {}
    }
    notify()
    return true
  }

  function reload() {
    if (!storage || corruptRaw !== null) {
      notify()
      return data
    }
    if (!canPersist) {
      // A previous write failed; try reading in case storage recovered.
      try {
        storage.setItem(PROFILE_KEY, JSON.stringify(data))
        canPersist = true
        warning = ''
      } catch {
        notify()
        return data
      }
    }
    const { profile } = readFromStorage()
    data = profile
    notify()
    return data
  }

  const abortError = () => new DOMException('Aborted', 'AbortError')

  function openLockDb() {
    if (!lockDbPromise) {
      lockDbPromise = new Promise((resolve, reject) => {
        let request
        try { request = idb.open(LOCK_DB, 1) } catch (error) { reject(error); return }
        request.onupgradeneeded = () => {
          const db = request.result
          if (!db.objectStoreNames.contains(LOCK_STORE)) db.createObjectStore(LOCK_STORE)
        }
        request.onsuccess = () => {
          const db = request.result
          db.onversionchange = () => {
            db.close()
            lockDbPromise = null
          }
          resolve(db)
        }
        request.onerror = () => reject(request.error || new Error('IndexedDB unavailable'))
        request.onblocked = () => reject(new Error('IndexedDB blocked'))
      }).catch(error => {
        lockDbPromise = null
        throw error
      })
    }
    return lockDbPromise
  }

  // Fallback for browsers without Web Locks: a readwrite IndexedDB
  // transaction serializes tabs. The whole read task+commit runs inside the
  // same transaction's active window, so another tab cannot read between them.
  function withIndexedDbLock(task, signal) {
    if (signal?.aborted) return Promise.reject(abortError())
    return new Promise((resolve, reject) => {
      let settled = false
      let tx = null
      let result
      let failure = null
      const finish = (callback, value) => {
        if (settled) return
        settled = true
        signal?.removeEventListener?.('abort', onAbort)
        callback(value)
      }
      const onAbort = () => {
        try { tx?.abort() } catch {}
        finish(reject, abortError())
      }
      signal?.addEventListener?.('abort', onAbort, { once: true })
      openLockDb().then(db => {
        if (settled) return
        if (signal?.aborted) {
          finish(reject, abortError())
          return
        }
        try {
          tx = db.transaction(LOCK_STORE, 'readwrite')
        } catch (error) {
          finish(reject, error)
          return
        }
        tx.onabort = () => finish(reject, failure || tx.error || abortError())
        tx.onerror = () => finish(reject, failure || tx.error || new Error('IndexedDB lock failed'))
        tx.oncomplete = () => finish(resolve, result)
        let gate
        try {
          gate = tx.objectStore(LOCK_STORE).get(LOCK_GATE)
        } catch (error) {
          failure = error
          try { tx.abort() } catch {}
          return
        }
        gate.onerror = () => {
          try { tx.abort() } catch {}
        }
        gate.onsuccess = () => {
          if (signal?.aborted) {
            failure = abortError()
            try { tx.abort() } catch {}
            return
          }
          try {
            const latest = readFromStorage()
            if (latest.ok) data = latest.profile
            result = task(data)
            // A queued request keeps the transaction active until commit.
            tx.objectStore(LOCK_STORE).put(Date.now(), LOCK_GATE)
          } catch (error) {
            failure = error
            try { tx.abort() } catch {}
          }
        }
      }).catch(error => finish(reject, error))
    })
  }

  function withWriteLock(task, signal) {
    if (locks?.request) {
      const run = async () => {
        const latest = readFromStorage()
        if (latest.ok) data = latest.profile
        return task(data)
      }
      return signal ? locks.request(LOCK_NAME, { signal }, run) : locks.request(LOCK_NAME, run)
    }
    if (idb?.open) return withIndexedDbLock(task, signal)
    const run = queue.then(async () => {
      if (signal?.aborted) throw abortError()
      const latest = readFromStorage()
      if (latest.ok) data = latest.profile
      return task(data)
    })
    queue = run.catch(() => {})
    return run
  }

  function snapshot() {
    return data
  }

  // Initial load
  {
    const { profile } = readFromStorage()
    data = profile
    if (profile.bestMeters > 0 && storage && canPersist) {
      // Persist the migrated profile so later writes have a complete base.
      try {
        storage.setItem(PROFILE_KEY, JSON.stringify(profile))
      } catch {
        canPersist = false
        warning = STORAGE_WARNING
      }
    }
  }

  return {
    get data() { return data },
    get warning() { return warning },
    get persistent() { return canPersist && storage !== null },
    get corrupt() { return corruptRaw !== null },
    get lockMode() { return locks?.request ? 'web-locks' : idb?.open ? 'indexeddb' : 'page' },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    reload,

    settleRun(run, options = {}) {
      const input = {
        runId: String(run.runId || ''),
        meters: whole(run.meters),
        perfect: whole(run.perfect),
        coins: whole(run.coins),
        endedAt: run.endedAt || new Date().toISOString()
      }
      return withWriteLock(current => {
        if (!input.runId) {
          return { ok: false, reason: 'invalid', profile: current }
        }
        if (current.retiredRunIds.includes(input.runId)) {
          return { ok: false, reason: 'expired', profile: current }
        }
        if (current.settledRunIds.includes(input.runId)
          || current.scores.some(score => score.runId === input.runId)) {
          return {
            ok: true, already: true, profile: current,
            rank: rankOf(current, input.runId),
            score: current.scores.find(score => score.runId === input.runId) || null,
            record: false
          }
        }
        const previousBest = current.bestMeters
        const previousRank = current.scores.findIndex(score => score.runId === input.runId)
        const nextScores = previousRank < 0
          ? [...current.scores, { ...input }]
          : current.scores.map(score => score.runId === input.runId ? { ...input } : score)
        nextScores.sort(compareScores)
        const settled = [...current.settledRunIds, input.runId]
        const overflow = settled.slice(0, Math.max(0, settled.length - MAX_SETTLED))
        const retired = new Set(current.retiredRunIds)
        for (const id of overflow) retired.add(id)
        for (const id of settled.slice(-MAX_SETTLED)) retired.delete(id)
        const nextRetired = [...retired].slice(-MAX_RETIRED)
        const next = {
          ...current,
          wallet: current.wallet + input.coins,
          bestMeters: Math.max(current.bestMeters, input.meters),
          settledRunIds: settled.slice(-MAX_SETTLED),
          retiredRunIds: nextRetired,
          scores: nextScores.slice(0, MAX_SCORES)
        }
        const score = next.scores.find(item => item.runId === input.runId) || { ...input }
        const rank = rankOf(next, input.runId)
        const tenth = next.scores[9] || null
        const saved = commit(next, { legacyBest: next.bestMeters > previousBest })
        return {
          ok: true, already: false, profile: next, score, rank,
          record: input.meters > previousBest,
          top10: rank !== null && rank <= 10,
          gapToTenth: rank !== null && rank > 10 && tenth
            ? { meters: Math.max(0, tenth.meters - input.meters), perfect: Math.max(0, tenth.perfect - input.perfect) }
            : null,
          persisted: saved
        }
      }, options.signal)
    },

    purchase(itemId, options = {}) {
      const item = ITEMS[itemId]
      return withWriteLock(current => {
        if (!item) return { ok: false, reason: 'unknown', profile: current }
        if (current.owned.includes(itemId)) return { ok: false, reason: 'owned', profile: current }
        if (current.wallet < item.price) {
          return { ok: false, reason: 'insufficient', missing: item.price - current.wallet, profile: current }
        }
        const next = {
          ...current,
          wallet: current.wallet - item.price,
          owned: [...current.owned, itemId],
          equipped: { ...current.equipped, [item.category]: itemId }
        }
        const saved = commit(next)
        return { ok: true, profile: next, persisted: saved }
      }, options.signal)
    },

    equip(itemId, options = {}) {
      const item = ITEMS[itemId]
      return withWriteLock(current => {
        if (!item) return { ok: false, reason: 'unknown', profile: current }
        if (!current.owned.includes(itemId)) return { ok: false, reason: 'locked', profile: current }
        if (current.equipped[item.category] === itemId) return { ok: true, unchanged: true, profile: current }
        const next = { ...current, equipped: { ...current.equipped, [item.category]: itemId } }
        const saved = commit(next)
        return { ok: true, profile: next, persisted: saved }
      }, options.signal)
    },

    setLighting(mode, options = {}) {
      const lighting = mode === 'day' ? 'day' : 'auto'
      return withWriteLock(current => {
        if (current.lighting === lighting) return { ok: true, unchanged: true, profile: current }
        const next = { ...current, lighting }
        const saved = commit(next)
        return { ok: true, profile: next, persisted: saved }
      }, options.signal)
    }
  }
}
