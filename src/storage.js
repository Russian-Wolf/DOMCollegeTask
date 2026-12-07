import { CONFIG } from './config.js'
import { isGoodObject } from './helpers/useful.js'
import { StorageError as SE } from './errors/StorageError.js'
import { handleError } from './errors/handleErrors.js'
import { asHistory, asSettings, asStats, defaults, firstDifference } from './storage/normalise.js'

/** @typedef {import('./storage/normalise.js').StorageData} StorageData */
/** @typedef {import('./storage/normalise.js').Stats} Stats */
/** @typedef {import('./storage/normalise.js').HistoryEntry} HistoryEntry */
/** @typedef {import('./storage/normalise.js').opponent} opponent */
/** @typedef {import('./storage/normalise.js').result} result */

/**
 * The calls the adapter makes on the local store.
 * `length` and `key` are the standard Storage enumeration used by the old-key sweep.
 * @typedef {object} LocalStore
 * @property {number} length
 * @property {(index: number) => string | null} key
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 * @property {(key: string) => void} removeItem
 */

/**
 * @typedef {object} Storage
 * @property {() => { data: StorageData, persistent: boolean, infoSeen: boolean }} load
 * @property {(data: StorageData) => boolean} save
 * @property {() => boolean} clear
 * @property {() => void} markInfoSeen
 */

const SEEN_SUFFIX = '.seen'
const SEEN_VALUE = '1'

/** @returns {string} */
function seenKey() {
  return `${CONFIG.storage.key}${SEEN_SUFFIX}`
}

/**
 * @param {import('./errors/StorageError.js').StorageError} error
 */
function reportStorageError(error) {
  handleError(error, 'console.error')
}

/**
 * @param {LocalStore | null} [localStore]
 * @returns {Storage}
 */
export function createStorage(localStore = null) {
  /** @type {StorageData | null} */
  let memory = null
  let persistent = false
  /** @type {boolean | null} */
  let infoSeen = null

  /**
   * @param {string} expected
   * @param {unknown} value
   * @param {ErrorOptions} [errorOptions]
   */
  function reportUnreadableBlob(expected, value, errorOptions) {
    reportStorageError(new SE({
      reason: 'unreadable-blob',
      field: CONFIG.storage.key,
      expected,
      value,
    }, errorOptions))
  }

  /**
   * @param {LocalStore} store
   */
  function discardBlob(store) {
    try {
      store.removeItem(CONFIG.storage.key)
    }
    catch {
      persistent = false
    }
  }

  /** @returns {{ prefix: string, version: number }} */
  function keyVersion() {
    const key = CONFIG.storage.key
    const marker = key.lastIndexOf('.v')
    return {
      prefix: key.slice(0, marker + 2),
      version: Number(key.slice(marker + 2)),
    }
  }

  /**
   * @param {string} key
   * @param {string} prefix
   * @param {number} currentVersion
   * @returns {boolean}
   */
  function isOldVersionKey(key, prefix, currentVersion) {
    if (!key.startsWith(prefix)) return false
    let tail = key.slice(prefix.length)
    if (tail.endsWith(SEEN_SUFFIX)) tail = tail.slice(0, -SEEN_SUFFIX.length)
    return /^\d+$/.test(tail) && Number(tail) < currentVersion
  }

  /**
   * @param {LocalStore} store
   */
  function sweepOldVersions(store) {
    const { prefix, version } = keyVersion()
    try {
      const keys = []
      for (let index = 0; index < store.length; index++) {
        const key = store.key(index)
        if (key !== null) keys.push(key)
      }
      for (const key of keys) {
        if (isOldVersionKey(key, prefix, version)) store.removeItem(key)
      }
    }
    catch {
      persistent = false
    }
  }

  /**
   * @param {string} raw
   * @param {LocalStore} store
   * @returns {StorageData}
   */
  function readBlob(raw, store) {
    let parsed
    try {
      parsed = JSON.parse(raw)
    }
    catch (error) {
      reportUnreadableBlob('valid JSON', raw, { cause: error })
      discardBlob(store)
      return defaults()
    }
    if (!isGoodObject(parsed)
      || !['settings', 'stats', 'history'].some(key => Object.hasOwn(parsed, key))) {
      reportUnreadableBlob('a JSON object with settings, stats, history', parsed)
      discardBlob(store)
      return defaults()
    }
    return {
      settings: asSettings(parsed.settings),
      stats: asStats(parsed.stats),
      history: asHistory(parsed.history, reportStorageError),
    }
  }

  /** @returns {StorageData} */
  function read() {
    const store = localStore
    if (store === null) {
      persistent = false
      return defaults()
    }
    let raw
    try {
      raw = store.getItem(CONFIG.storage.key)
    }
    catch {
      persistent = false
      sweepOldVersions(store)
      return defaults()
    }
    persistent = true
    const data = raw === null ? defaults() : readBlob(raw, store)
    sweepOldVersions(store)
    return data
  }

  /**
   * The one-time flag is read once, best effort; a blocked store reads as unseen.
   * @returns {boolean}
   */
  function readInfoSeen() {
    if (infoSeen !== null) return infoSeen
    const store = localStore
    if (store === null) {
      infoSeen = false
      return infoSeen
    }
    try {
      infoSeen = store.getItem(seenKey()) !== null
    }
    catch {
      infoSeen = false
    }
    return infoSeen
  }

  /** @returns {{ data: StorageData, persistent: boolean, infoSeen: boolean }} */
  function load() {
    if (memory === null) memory = read()
    return { data: structuredClone(memory), persistent, infoSeen: readInfoSeen() }
  }

  function markInfoSeen() {
    infoSeen = true
    const store = localStore
    if (store === null) return
    try {
      store.setItem(seenKey(), SEEN_VALUE)
    }
    catch {
      // Best effort: the dialog already appeared for this session.
    }
  }

  /**
   * @param {StorageData} data
   * @returns {boolean}
   */
  function save(data) {
    try {
      if (!isGoodObject(data)) {
        reportStorageError(new SE({
          reason: 'invalid-value',
          field: 'data',
          expected: 'a plain object',
          value: data,
        }))
        return false
      }
      const payload = {
        settings: data.settings,
        stats: data.stats,
        history: data.history,
      }
      const canonical = {
        settings: asSettings(payload.settings),
        stats: asStats(payload.stats),
        history: asHistory(payload.history),
      }
      const difference = firstDifference(payload, canonical)
      if (difference !== null) {
        reportStorageError(new SE({
          reason: 'invalid-payload',
          field: difference.path,
          value: difference.value,
          expected: difference.expected,
        }))
        return false
      }
      const json = JSON.stringify(canonical)
      memory = structuredClone(canonical)
      const store = localStore
      if (store === null) {
        persistent = false
        return false
      }
      try {
        store.setItem(CONFIG.storage.key, json)
      }
      catch {
        persistent = false
        return false
      }
      let stored
      try {
        stored = store.getItem(CONFIG.storage.key)
      }
      catch {
        persistent = false
        return false
      }
      if (stored !== json) {
        reportStorageError(new SE({
          reason: 'write-mismatch',
          field: CONFIG.storage.key,
          expected: json,
          value: stored,
        }))
        persistent = false
        return false
      }
      persistent = true
      return true
    }
    catch {
      persistent = false
      return false
    }
  }

  /** @returns {boolean} */
  function clear() {
    memory = defaults()
    const store = localStore
    if (store === null) {
      persistent = false
      return false
    }
    try {
      store.removeItem(CONFIG.storage.key)
    }
    catch {
      persistent = false
      return false
    }
    persistent = true
    return true
  }

  return { load, save, clear, markInfoSeen }
}
