import { CustomError } from './CustomError.js'
import { isGoodObject } from '../helpers/useful.js'

/**
 * Every id that GameError can render.
 * @typedef {'unknown' | 'wrong-type' | 'missing-field' | 'invalid-value' | 'invalid-handle-mode' | 'invalid-point' | 'out-of-bounds' | 'finite-bounds' | 'occupied' | 'finished'} gameErrorReason
 */

/**
 * Game keys added on top of CustomErrorData.
 * @typedef {object} GameErrorFields
 * @property {gameErrorReason} [reason] Selects the message template.
 * @property {'runtime' | 'load'} [phase] A runtime failure or a stored log replay.
 * @property {number} [index] Log index of the failing move. NaN when there is none.
 * @property {unknown} [move] The offending move. The string unknown when not captured.
 * @property {object} [game] The live Game instance or its valid replay prefix.
 */

/**
 * Base fields with the reason list replaced by the game list.
 * @typedef {Omit<import('./CustomError.js').CustomErrorData, 'reason'> & GameErrorFields} GameErrorData
 */

export class GameError extends CustomError {
  static type = 'game'
  static defaults = {
    ...CustomError.defaults,
    phase: 'runtime',
    index: NaN,
    move: 'unknown',
    game: undefined,
  }

  static templateInvalidPoint({ index, value, phase }) {
    const head = phase === 'load'
      ? `Cannot load game: move ${index} is not a point`
      : `Invalid point`
    return this.formatAssertion({
      head,
      expected: 'a point',
      actual: this.stringify(value),
    })
  }

  static templateOutOfBounds({ index, value, phase }) {
    const head = phase === 'load'
      ? `Cannot load game: move ${index} is outside the bounds`
      : `Move is outside the bounds`
    return this.formatAssertion({
      head,
      expected: 'a point inside the bounds',
      actual: this.stringify(value),
    })
  }

  static templateFiniteBounds() {
    return 'Cannot change the bounds of a finite game'
  }

  static templateOccupied({ index }) {
    return `Cannot load game: move ${index} tries to occupy an already occupied cell`
  }

  static templateFinished({ index }) {
    return `Cannot load game: move ${index} comes after an already finished game`
  }

  static gameMessageTemplates = new Map([
    ['invalid-point', 'templateInvalidPoint'],
    ['out-of-bounds', 'templateOutOfBounds'],
    ['finite-bounds', 'templateFiniteBounds'],
    ['occupied', 'templateOccupied'],
    ['finished', 'templateFinished'],
  ])

  /** @type {Map<string, string>} */
  static messageTemplates = new Map([
    ...CustomError.messageTemplates,
    ...this.gameMessageTemplates,
  ])

  /**
   * Validates an arbitrary value, so the input is deliberately untyped.
   * @param {any} move
   * @param {object} [game]
   */
  static assertPoint(move, game) {
    if (isGoodObject(move)
      && Number.isSafeInteger(move.x)
      && Number.isSafeInteger(move.y)) return
    else {
      throw new GameError({
        reason: 'invalid-point',
        field: 'move',
        value: move,
        move,
        expected: 'a point',
        game,
      })
    }
  }

  /**
   * Forwards to CustomError so the argument carries the game data type.
   * @param {GameErrorData} [rawData]
   * @param {ErrorOptions} [errorOptions]
   * @param {string} [messageOverride]
   */
  constructor(rawData, errorOptions, messageOverride) {
    super(rawData, errorOptions, messageOverride)
  }
}
