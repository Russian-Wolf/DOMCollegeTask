import { CONFIG } from '../config.js'
import { isGoodObject, isSameValue } from '../helpers/useful.js'
import { StorageError as SE } from '../errors/StorageError.js'

/** @typedef {import('../config.js').DefaultSettings} Settings */
/** @typedef {import('../core/Game.js').player} player */
/** @typedef {import('../core/Game.js').Cell} Cell */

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
export function defaults() {
  return {
    settings: structuredClone(CONFIG.defaultSettings),
    stats: structuredClone(CONFIG.initialStats),
    history: [],
  }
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
 * @param {((error: import('../errors/StorageError.js').StorageError) => void) | null} report
 * @returns {boolean}
 */
function accepts(check, report) {
  try {
    check()
    return true
  }
  catch (error) {
    if (report !== null) report(/** @type {import('../errors/StorageError.js').StorageError} */ (error))
    return false
  }
}

/**
 * @param {unknown} value
 * @returns {Settings}
 */
export function asSettings(value) {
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
export function asStats(value) {
  const source = /** @type {Record<string, unknown>} */ (isGoodObject(value) ? value : {})
  const wins = /** @type {Record<string, unknown>} */ (isGoodObject(source.wins) ? source.wins : {})
  const total = asCount(source.total)
  const winsP1 = asCount(wins.p1)
  const winsP2 = asCount(wins.p2)
  const ties = asCount(source.ties)
  const sum = winsP1 + winsP2 + ties
  // Three safe counts can sum to an unsafe integer; keep the valid total then.
  const raised = total < sum ? sum : total
  return {
    total: COUNT.isValid(raised) ? /** @type {number} */ (raised) : total,
    wins: { p1: winsP1, p2: winsP2 },
    ties,
  }
}

/**
 * @param {unknown} value
 * @param {number} index
 * @param {((error: import('../errors/StorageError.js').StorageError) => void) | null} report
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
 * @param {((error: import('../errors/StorageError.js').StorageError) => void) | null} report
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
 * @param {((error: import('../errors/StorageError.js').StorageError) => void) | null} [report]
 * @returns {HistoryEntry[]}
 */
export function asHistory(value, report = null) {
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
export function firstDifference(applied, canonical, path = '') {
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
