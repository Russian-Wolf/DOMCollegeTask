import { GameError as GE } from '../errors/GameError.js'
import { isGoodObject } from '../helpers/useful.js'
import { CONFIG } from '../config.js'

/**
 * One rectangle of playable cells
 * Borders are inclusive.
 * @typedef {object} GameRect
 * @property {number} minX
 * @property {number} maxX
 * @property {number} minY
 * @property {number} maxY
 */

/**
 * The playable region.
 *
 * A non-empty list of rectangles that must not overlap.
 * @typedef {object} GameBounds
 * @property {GameRect[]} rects
 */

/**
 * A board coordinate.
 *
 * Points are transient: `play` copies x and y into a Cell.
 * Only Cells are stored in the board Map and in the move log.
 *
 * x grows right, y grows up.
 *
 * @typedef {object} Point
 * @property {number} x
 * @property {number} y
 */

/**
 * One occupied point: a Point plus the player that placed it.
 *
 * Present on the board Map and in the move log.
 *
 * @typedef {object} Cell
 * @property {number} x
 * @property {number} y
 * @property {'p1' | 'p2'} player
 */

/**
 * @typedef GameRules
 * @property {GameBounds} bounds
 * @property {number} winLength
 * @property {boolean} finite
 */

/**
 * @typedef player
 * @type {'p1' | 'p2'}
 */

/**
 * @typedef GameOptions
 * @property {player} [firstPlayer]
 * @property {GameRules} [rules]
 * @property {Array} [moves]
 */

/**
 * @typedef rejectionReason
 * @type {null | 'finished' | 'occupied'}
 */

/**
 * @typedef {{ type: 'win', winner: player } | { type: 'tie' }} Outcome
 */

/**
 * @type {GameRules}
 */
const TTT = {
  bounds: { rects: [{ minX: 0, maxX: 2, minY: 0, maxY: 2 }] },
  winLength: 3,
  finite: true,
}

const OBJECT = GE.object
const ARRAY = GE.array
const PLAYERS = GE.string.oneOf(['p1', 'p2'])

/**
 * @param {player} player
 * @returns { player }
 */
export function otherPlayer(player) {
  PLAYERS.check(player, 'player', { game: this })
  return player === 'p1' ? 'p2' : 'p1'
}

/**
 * @param {Point} point
 * @returns {string}
 */
export function cellKey(point) {
  return `${point.x},${point.y}`
}

/**
 * @param {Array} moves
 * @param {player} firstPlayer
 * @returns {player}
 */
export function turnOf(moves, firstPlayer) {
  const gameLength = moves.length
  if (gameLength % 2 === 0) return firstPlayer
  else return otherPlayer.call(this, firstPlayer)
}

/**
 * @param {player | 'random'} setting
 * @returns { player }
 */
export function resolveFirstPlayer(setting, rngFunction = Math.random) {
  GE.string.oneOf(['random', 'p1', 'p2']).check(setting, 'setting', { game: this })
  if (setting !== 'random') return setting
  return rngFunction() < 0.5 ? 'p1' : 'p2'
}

/**
 * @param {GameBounds} bounds
 * @param {string} field
 */
export function checkBounds(bounds, field = 'bounds') {
  OBJECT.check(bounds, field, { game: this })
}

function errMinGtMaxBounds(i, rect, varSymbol) {
  const minKey = `min${varSymbol}`
  const maxKey = `max${varSymbol}`
  throw new GE({
    reason: 'invalid-value',
    field: `bounds.rects[${i}].${minKey}`,
    value: rect[minKey],
    expected: `${minKey}(${rect[minKey]}) <= ${maxKey}(${rect[maxKey]})`,
    game: this })
}

/**
 * @param {GameBounds} bounds
 * @returns {number}
 */
export function countCellsPure(bounds) {
  let amount = 0
  for (const rect of bounds.rects) {
    amount += (rect.maxX - rect.minX + 1) * (rect.maxY - rect.minY + 1)
  }
  return amount
}

/**
 * @param {GameBounds} bounds
 * @returns {number}
 */
export function countCells(bounds) {
  const rects = bounds.rects
  if (!Array.isArray(rects) || rects.length === 0) {
    throw new GE({
      reason: 'invalid-value',
      field: 'bounds.rects',
      value: rects,
      expected: 'a non-empty array of rectangles',
      game: this })
  }
  for (let i = 0; i < rects.length; i++) {
    const rect = rects[i]
    if (!isGoodObject(rect)) {
      throw new GE({
        reason: 'invalid-value',
        field: `bounds.rects[${i}]`,
        value: rect,
        expected: 'a rectangle object',
        game: this })
    }
    const coordinateKeys = ['minX', 'maxX', 'minY', 'maxY']
    for (const key of coordinateKeys) {
      if (!Number.isSafeInteger(rect[key])) {
        throw new GE({
          reason: 'invalid-value',
          field: `bounds.rects[${i}].${key}`,
          value: rect[key],
          expected: 'a safe integer',
          game: this })
      }
    }
    if (rect.minX > rect.maxX) errMinGtMaxBounds.call(this, i, rect, 'X')
    if (rect.minY > rect.maxY) errMinGtMaxBounds.call(this, i, rect, 'Y')

    for (let j = i + 1; j < rects.length; j++) {
      const oRect = rects[j]
      const intersectsX = rect.minX <= oRect.maxX && oRect.minX <= rect.maxX
      const intersectsY = rect.minY <= oRect.maxY && oRect.minY <= rect.maxY
      if (intersectsX && intersectsY) {
        throw new GE({
          reason: 'invalid-value',
          field: `bounds.rects[${j}]`,
          value: bounds.rects[j],
          expected: `a rectangle that does not overlap bounds.rects[${i}]:\n${GE.stringify(bounds.rects[i])}`,
          game: this })
      }
    }
  }
  return countCellsPure(bounds)
}

/**
 * @param {GameBounds} bounds
 * @returns {GameBounds}
 */
function copyBounds(bounds) {
  return { rects: bounds.rects.map(rect => ({ ...rect })) }
}

/**
 * Cell order for a stable line: left to right, then bottom to top.
 * @param {Point} a
 * @param {Point} b
 * @returns {number}
 */
function byPosition(a, b) {
  return a.x - b.x || a.y - b.y
}

/**
 * @returns {GameOptions}
 */
function makeDefaultOptions() {
  return {
    firstPlayer: resolveFirstPlayer(CONFIG.defaultSettings.firstPlayer),
    rules: TTT,
    moves: [],
  }
}

export class Game {
  /**
   * @param {GameOptions} [gameOptions]
   */
  static checkInputs(gameOptions) {
    const { firstPlayer, moves, rules } = gameOptions
    PLAYERS.check(firstPlayer, 'firstPlayer')
    ARRAY.check(moves, 'moves')
    OBJECT.check(rules, 'rules')
    OBJECT.check(rules.bounds, 'rules.bounds')
    GE.number.positive().integer().check(rules.winLength, 'rules.winLength')
    GE.boolean.check(rules.finite, 'rules.finite')
  }

  /**
   * @param {GameOptions} [gameOptions]
   */
  constructor(gameOptions) {
    if (gameOptions !== undefined) OBJECT.check(gameOptions, 'options')
    const opts = { ...makeDefaultOptions(), ...gameOptions }
    new.target.checkInputs(opts)
    const { firstPlayer, moves, rules } = opts
    this.firstPlayer = firstPlayer
    this.turn = firstPlayer
    this.winLength = rules.winLength
    this.finite = rules.finite
    /** @type {Cell[]} */
    this.moves = []
    /** @type {Map<string, Cell>} */
    this.board = new Map()
    this.finished = false
    this.winner = null
    this.winLines = null
    this.cellCount = countCells.call(this, rules.bounds)
    this.bounds = copyBounds(rules.bounds)
    this.replayMoves(moves)
    this.ctor = new.target
  }

  /**
   * @param {Point} point
   * @returns {Cell | null}
   */
  cellAt(point) {
    return this.board.get(cellKey(point)) ?? null
  }

  /**
   * @param {Point} point
   * @returns {player | null}
   */
  playerAt(point) {
    return this.board.get(cellKey(point))?.player ?? null
  }

  /**
   * @param {Point} point
   * @returns {boolean}
   */
  inBounds(point) {
    for (const rect of this.bounds.rects) {
      if (point.x >= rect.minX && point.x <= rect.maxX
        && point.y >= rect.minY && point.y <= rect.maxY) return true
    }
    return false
  }

  /**
   * @param {GameBounds} bounds
   */
  setBounds(bounds) {
    if (this.finite) throw new GE({ reason: 'finite-bounds', game: this })
    checkBounds.call(this, bounds)
    const cellCount = countCells.call(this, bounds)
    this.bounds = copyBounds(bounds)
    this.cellCount = cellCount
  }

  /**
   * @returns {boolean}
   */
  isFull() {
    if (!this.finite) return false
    return this.board.size === this.cellCount
  }

  /**
   * @returns {Point[]}
   */
  availableMoves() {
    const points = []
    for (const rect of this.bounds.rects) {
      for (let y = rect.minY; y <= rect.maxY; y++) {
        for (let x = rect.minX; x <= rect.maxX; x++) {
          const point = { x, y }
          if (this.cellAt(point) === null) points.push(point)
        }
      }
    }
    return points
  }

  /**
   * @param {Point} move
   * @returns {rejectionReason}
   */
  rejectionReason(move) {
    GE.assertPoint(move, this)
    if (!this.inBounds(move)) {
      throw new GE({
        reason: 'out-of-bounds',
        field: 'move',
        value: move,
        move,
        expected: 'a point inside the bounds',
        game: this,
      })
    }
    if (this.finished) return 'finished'
    if (this.playerAt(move) !== null) return 'occupied'
    return null
  }

  /**
   * @returns {null | {winner: player, winLines: Cell[][]}}
   */
  findWinner() {
    const lastMove = this.moves.at(-1)
    if (lastMove === undefined) return null
    const player = this.playerAt(lastMove)
    if (player === null) return null

    const axes = [[1, 0], [0, 1], [1, 1], [1, -1]]
    const lines = []
    for (const [dx, dy] of axes) {
      const line = [this.cellAt(lastMove)]
      for (const sign of [-1, 1]) {
        let point = { x: lastMove.x + dx * sign, y: lastMove.y + dy * sign }
        while (this.playerAt(point) === player) {
          line.push(this.cellAt(point))
          point = { x: point.x + dx * sign, y: point.y + dy * sign }
        }
      }
      if (line.length < this.winLength) continue
      line.sort(byPosition)
      lines.push(line)
    }
    if (lines.length === 0) return null
    lines.sort((a, b) => byPosition(a[0], b[0]))
    return { winner: player, winLines: lines }
  }

  /**
   * @param {Point} move
   * @returns {{ ok: false, reason: 'finished' | 'occupied' }
   *   | { ok: true, outcome: Outcome | null }}
   */
  play(move) {
    const rejection = this.rejectionReason(move)
    if (rejection !== null) return { ok: false, reason: rejection }

    const cell = { x: move.x, y: move.y, player: this.turn }
    this.board.set(cellKey(move), cell)
    this.moves.push(cell)
    this.turn = otherPlayer.call(this, this.turn)

    const win = this.findWinner()
    if (win !== null) {
      this.finished = true
      this.winner = win.winner
      this.winLines = win.winLines
      return { ok: true, outcome: { type: 'win', winner: win.winner } }
    }
    if (this.isFull()) {
      this.finished = true
      return { ok: true, outcome: { type: 'tie' } }
    }
    return { ok: true, outcome: null }
  }

  undo() {
    this.undoMultiple(1)
  }

  /**
   * @param {number} count
   */
  undoMultiple(count) {
    GE.number.nonNegative().integer().check(count, 'count', { game: this })
    let removed = 0
    while (removed < count && this.moves.length > 0) {
      const move = this.moves.pop()
      this.board.delete(cellKey(move))
      removed += 1
    }
    if (removed === 0) return
    this.turn = turnOf.call(this, this.moves, this.firstPlayer)
    this.finished = false
    this.winner = null
    this.winLines = null
  }

  /**
   * A stored log may hold anything; bad entries are reported, not assumed away.
   * @param {Array} moves
   */
  playMoves(moves) {
    ARRAY.check(moves, 'moves', { game: this })
    for (let index = 0; index < moves.length; index++) {
      const move = moves[index]
      try {
        const result = this.play(move)
        if (result.ok === false) return { applied: index, error: { index, move, reason: result.reason } }
      }
      catch (error) {
        if (!(error instanceof GE)) throw error
        return {
          applied: index,
          error: { ...error.rawData, index, move },
        }
      }
    }
    return { applied: moves.length, error: null }
  }

  /**
   * Rebuild the position from a move log, stopping at `index` like `Array.at()`.
   * @param {Array} moves
   * @param {number | bigint} [index]
   */
  replayMoves(moves, index = -1) {
    ARRAY.check(moves, 'moves', { game: this })
    GE.number.integer().check(index, 'index', { game: this })
    index = Number(index)

    this.preReplayMoves = [...this.moves]
    this.board = new Map()
    this.moves = []
    this.turn = this.firstPlayer
    this.finished = false
    this.winner = null
    this.winLines = null

    const end = index === -1 ? moves.length : index + 1
    const slice = moves.slice(0, end)
    const { error } = this.playMoves(slice)
    if (error) {
      throw new GE({
        ...error,
        reason: /** @type {import('../errors/GameError.js').gameErrorReason} */ (error.reason),
        phase: 'load',
        game: this,
      })
    }
  }

  /**
   * @returns {Game}
   */
  clone() {
    const copy = new this.ctor({
      firstPlayer: this.firstPlayer,
      rules: { bounds: this.bounds, winLength: this.winLength, finite: this.finite },
      moves: [],
    })
    copy.board = new Map(this.board)
    copy.moves = [...this.moves]
    copy.turn = this.turn
    copy.finished = this.finished
    copy.winner = this.winner
    copy.winLines = this.winLines === null ? null : this.winLines.map(line => [...line])
    return copy
  }

  /**
   * @returns {GameOptions}
   */
  exportConstruct() {
    return {
      firstPlayer: this.firstPlayer,
      rules: {
        bounds: copyBounds(this.bounds),
        winLength: this.winLength,
        finite: this.finite,
      },
      moves: this.moves.map(({ x, y, player }) => ({ x, y, player })),
    }
  }
}
