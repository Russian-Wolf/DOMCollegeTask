import { CONFIG } from './config.js'
import { isGoodObject, isSameValue } from './helpers/useful.js'
import { StorageError as SE } from './errors/StorageError.js'
import { handleError } from './errors/handleErrors.js'

/** @typedef {import('./config.js').DefaultSettings} Settings */
/** @typedef {import('./core/Game.js').player} player */
/** @typedef {import('./core/Game.js').Cell} Cell */

/** @typedef {'human' | 'bot'} opponent */
/** @typedef {player | 'tie'} result */
/** @typedef {{ total: number, wins: { p1: number, p2: number }, ties: number }} Stats */

/**
 * One stored history row, newest first.
 * @typedef {object} HistoryEntry
 * @property {result} result
 * @property {Cell[]} moves
 * @property {player} firstPlayer
 * @property {number} at
 * @property {opponent} opponent
 * @property {Settings['difficulty'] | null} difficulty
 */

/**
 * The only payload save() accepts and writes.
 * @typedef {object} StorageData
 * @property {Settings} settings
 * @property {Stats} stats
 * @property {HistoryEntry[]} history
 */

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
 * @property {() => { data: StorageData, persistent: boolean }} load
 * @property {(data: StorageData) => boolean} save
 * @property {() => boolean} clear
 */

const PLAYERS = ['p1', 'p2']
const FIRST_PLAYERS = ['random', ...PLAYERS]
const THEMES = ['auto', 'light', 'dark']
const OPPONENTS = ['human', 'bot']
const RESULTS = [...PLAYERS, 'tie']
const DIFFICULTIES = Object.keys(CONFIG.botDifficultyMap)
const HEX_COLOR = /^#[0-9a-f]{6}$/i

const THEME = SE.string.oneOf(THEMES)
const FIRST_PLAYER = SE.string.oneOf(FIRST_PLAYERS)
const OPPONENT = SE.string.oneOf(OPPONENTS)
const DIFFICULTY = SE.string.oneOf(DIFFICULTIES)
const PLAYER = SE.string.oneOf(PLAYERS)
const RESULT = SE.string.oneOf(RESULTS)
const STRING = SE.string
const COUNT = SE.number.safeInteger().nonNegative()
const COORD = SE.number.safeInteger()
const OBJECT = SE.object
const ARRAY = SE.array

/** @returns {StorageData} */
function defaults() {
  return {
    settings: structuredClone(CONFIG.defaultSettings),
    stats: structuredClone(CONFIG.initialStats),
    history: [],
  }
}

/**
 * @param {import('./errors/StorageError.js').StorageError} error
 */
function reportStorageError(error) {
  handleError(error, 'console.error')
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isHex(value) {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

/**
 * @param {unknown} value
 * @returns {unknown}
 */
function toNumber(value) {
  return typeof value === 'bigint' ? Number(value) : value
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function asCount(value) {
  const converted = toNumber(value)
  return COUNT.isValid(converted) ? /** @type {number} */ (converted) : 0
}

/**
 * @param {() => void} check
 * @param {((error: import('./errors/StorageError.js').StorageError) => void) | null} report
 * @returns {boolean}
 */
function accepts(check, report) {
  try {
    check()
    return true
  }
  catch (error) {
    if (report !== null) report(/** @type {import('./errors/StorageError.js').StorageError} */ (error))
    return false
  }
}

/**
 * @param {unknown} value
 * @returns {Settings}
 */
function asSettings(value) {
  const { defaultSettings } = CONFIG
  const source = /** @type {Record<string, unknown>} */ (isGoodObject(value) ? value : {})
  const symbols = /** @type {Record<string, unknown>} */ (isGoodObject(source.symbols) ? source.symbols : {})
  const colors = /** @type {Record<string, unknown>} */ (isGoodObject(source.colors) ? source.colors : {})
  return {
    theme: THEME.isValid(source.theme) ? /** @type {Settings['theme']} */ (source.theme) : defaultSettings.theme,
    firstPlayer: FIRST_PLAYER.isValid(source.firstPlayer) ? /** @type {Settings['firstPlayer']} */ (source.firstPlayer) : defaultSettings.firstPlayer,
    opponent: OPPONENT.isValid(source.opponent) ? /** @type {Settings['opponent']} */ (source.opponent) : defaultSettings.opponent,
    difficulty: DIFFICULTY.isValid(source.difficulty) ? /** @type {Settings['difficulty']} */ (source.difficulty) : defaultSettings.difficulty,
    symbols: {
      p1: STRING.isValid(symbols.p1) ? /** @type {string} */ (symbols.p1) : defaultSettings.symbols.p1,
      p2: STRING.isValid(symbols.p2) ? /** @type {string} */ (symbols.p2) : defaultSettings.symbols.p2,
    },
    colors: {
      p1: isHex(colors.p1) ? /** @type {string} */ (colors.p1) : defaultSettings.colors.p1,
      p2: isHex(colors.p2) ? /** @type {string} */ (colors.p2) : defaultSettings.colors.p2,
    },
  }
}

/**
 * @param {unknown} value
 * @returns {Stats}
 */
function asStats(value) {
  const source = /** @type {Record<string, unknown>} */ (isGoodObject(value) ? value : {})
  const wins = /** @type {Record<string, unknown>} */ (isGoodObject(source.wins) ? source.wins : {})
  const total = asCount(source.total)
  const winsP1 = asCount(wins.p1)
  const winsP2 = asCount(wins.p2)
  const ties = asCount(source.ties)
  const sum = winsP1 + winsP2 + ties
  return {
    total: total < sum ? sum : total,
    wins: { p1: winsP1, p2: winsP2 },
    ties,
  }
}

/**
 * @param {unknown} value
 * @param {number} index
 * @param {((error: import('./errors/StorageError.js').StorageError) => void) | null} report
 * @returns {Cell[]}
 */
function asMoves(value, index, report) {
  const field = `history[${index}].moves`
  if (!accepts(() => ARRAY.check(value, field), report)) return []
  const points = /** @type {unknown[]} */ (value)
  const seen = new Set()
  const cells = []
  for (let pointIndex = 0; pointIndex < points.length; pointIndex++) {
    const cellField = `${field}[${pointIndex}]`
    const point = points[pointIndex]
    if (!accepts(() => OBJECT.check(point, cellField), report)) return []
    const source = /** @type {Record<string, unknown>} */ (point)
    const convertedX = toNumber(source.x)
    const convertedY = toNumber(source.y)
    if (!accepts(() => COORD.check(convertedX, `${cellField}.x`), report)) return []
    if (!accepts(() => COORD.check(convertedY, `${cellField}.y`), report)) return []
    if (!accepts(() => PLAYER.check(source.player, `${cellField}.player`), report)) return []
    const x = /** @type {number} */ (convertedX)
    const y = /** @type {number} */ (convertedY)
    const player = /** @type {player} */ (source.player)
    const id = `${x},${y}`
    if (seen.has(id)) {
      if (report !== null) {
        report(new SE({
          reason: 'invalid-value',
          field: cellField,
          value: point,
          expected: 'a point not seen earlier in the entry',
        }))
      }
      return []
    }
    seen.add(id)
    cells.push({ x, y, player })
  }
  return cells
}

/**
 * @param {unknown} value
 * @param {number} index
 * @param {((error: import('./errors/StorageError.js').StorageError) => void) | null} report
 * @returns {HistoryEntry | null}
 */
function asHistoryEntry(value, index, report) {
  const field = `history[${index}]`
  if (!accepts(() => OBJECT.check(value, field), report)) return null
  const source = /** @type {Record<string, unknown>} */ (value)
  if (!accepts(() => RESULT.check(source.result, `${field}.result`), report)) return null
  if (!accepts(() => PLAYER.check(source.firstPlayer, `${field}.firstPlayer`), report)) return null
  const convertedAt = toNumber(source.at)
  const at = Number.isFinite(convertedAt) ? /** @type {number} */ (convertedAt) : 0
  const opponent = OPPONENT.isValid(source.opponent) ? /** @type {opponent} */ (source.opponent) : 'human'
  const difficulty = opponent === 'human'
    ? null
    : (DIFFICULTY.isValid(source.difficulty) ? /** @type {Settings['difficulty']} */ (source.difficulty) : 'medium')
  return {
    result: /** @type {result} */ (source.result),
    moves: asMoves(source.moves, index, report),
    firstPlayer: /** @type {player} */ (source.firstPlayer),
    at,
    opponent,
    difficulty,
  }
}

/**
 * @param {unknown} value
 * @param {((error: import('./errors/StorageError.js').StorageError) => void) | null} [report]
 * @returns {HistoryEntry[]}
 */
function asHistory(value, report = null) {
  if (!Array.isArray(value)) return []
  const entries = []
  for (let index = 0; index < value.length; index++) {
    const entry = asHistoryEntry(value[index], index, report)
    if (entry !== null) entries.push(entry)
  }
  return entries.slice(0, CONFIG.storage.historyLimit)
}

/**
 * @param {unknown} applied
 * @param {unknown} canonical
 * @param {string} [path]
 * @returns {null | { path: string, value: unknown, expected: unknown }}
 */
function firstDifference(applied, canonical, path = '') {
  if (isSameValue(toNumber(applied), toNumber(canonical))) return null
  if (Array.isArray(applied) && Array.isArray(canonical)) {
    const length = Math.max(applied.length, canonical.length)
    for (let index = 0; index < length; index++) {
      const found = firstDifference(applied[index], canonical[index], `${path}[${index}]`)
      if (found !== null) return found
    }
    return null
  }
  if (isGoodObject(applied) && isGoodObject(canonical)) {
    const appliedSource = /** @type {Record<string, unknown>} */ (applied)
    const canonicalSource = /** @type {Record<string, unknown>} */ (canonical)
    const keys = new Set([...Object.keys(appliedSource), ...Object.keys(canonicalSource)])
    for (const key of keys) {
      const found = firstDifference(appliedSource[key], canonicalSource[key], path === '' ? key : `${path}.${key}`)
      if (found !== null) return found
    }
    return null
  }
  return { path, value: applied, expected: canonical }
}

/**
 * @param {LocalStore | null} [localStore]
 * @returns {Storage}
 */
export function createStorage(localStore = null) {
  /** @type {StorageData | null} */
  let memory = null
  let persistent = false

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
    const tail = key.slice(prefix.length)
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
      return defaults()
    }
    persistent = true
    const data = raw === null ? defaults() : readBlob(raw, store)
    sweepOldVersions(store)
    return data
  }

  /** @returns {{ data: StorageData, persistent: boolean }} */
  function load() {
    if (memory === null) memory = read()
    return { data: structuredClone(memory), persistent }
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

  return { load, save, clear }
}
