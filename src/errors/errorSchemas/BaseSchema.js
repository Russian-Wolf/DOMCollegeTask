import { safeStringify } from '../../helpers/stringify.js'
import { isSameValue } from '../../helpers/useful.js'

/**
 * A failure path collected during one check.
 * Segments are display fragments such as `.key` and `[0]`.
 * The leaf is the innermost failing value, or null when none was recorded.
 * @typedef {object} SchemaTrace
 * @property {string[]} segments
 * @property {null | { value: unknown }} leaf
 */

/**
 * Records one segment and, only once, the failing value.
 * @param {SchemaTrace | undefined} trace
 * @param {string} segment
 * @param {unknown} value
 */
export function recordTrace(trace, segment, value) {
  if (trace === undefined) return
  trace.segments.unshift(segment)
  if (trace.leaf === null) trace.leaf = { value }
}

/**
 * Builds the TypeError for a chain method given an unusable argument.
 * @param {string} head e.g. 'Wrong .oneOf() argument.'
 * @param {string} expected
 * @param {string} actual
 * @returns {TypeError}
 */
export function invalidArgument(head, expected, actual) {
  return new TypeError(`${head}\nExpected: ${expected}\nActual: ${actual}`)
}

export class BaseSchema {
  /**
   * @param {typeof import('../CustomError.js').CustomError} [ErrorClass]
   */
  constructor(ErrorClass) {
    this.errorClass = ErrorClass
    /** @type {Array<(value: any, trace?: SchemaTrace) => boolean>} */
    this.validators = [this._defaultValidator]
    this.expectedText = [this._typeMessage]
  }

  _defaultValidator() {
    return true
  }

  get _typeMessage() { return 'any value' }

  get expected() {
    return this.expectedText.join(' ')
  }

  /**
   * @param {string} fragment
   * @returns {string}
   */
  _getChainedExpected(fragment) {
    const isFirstRule = this.expectedText.length === 1
    return isFirstRule ? `which is ${fragment}` : `and ${fragment}`
  }

  _setMembership(validator, expectedText) {
    this.validators = [this._defaultValidator, validator]
    this.expectedText = [expectedText]
    return this
  }

  /**
   * @param {unknown} field
   * @param {string[]} segments
   * @returns {unknown}
   */
  _joinField(field, segments) {
    const path = segments.join('')
    if (path === '') return field
    if (typeof field === 'string' && field !== '') return field + path
    else return path.replace(/^\./, '')
  }

  /**
  * @param {(value: any) => boolean} validator
  * @param {string} expectedPart
  * @returns {this}
  */
  add(validator, expectedPart) {
    this.validators.push(validator)
    this.expectedText.push(expectedPart)
    return this
  }

  equal(value) {
    const expectedText = `equal to ${safeStringify(value, { includeStack: false })}`
    const equalValidator = input => isSameValue(input, value)
    return this._setMembership(equalValidator, expectedText)
  }

  oneOf(allowed = []) {
    if (!Array.isArray(allowed) || allowed.length === 0) {
      throw invalidArgument(
        'Wrong .oneOf() argument.',
        'a non-empty array of allowed values.',
        Array.isArray(allowed) ? 'an empty array' : typeof allowed,
      )
    }

    function validateAllowList(input) {
      return allowed.includes(input)
    }

    const strAllowed = allowed.map(el => safeStringify(el, { includeStack: false }))
    const msg = strAllowed.join(' | ')
    return this._setMembership(validateAllowList, msg)
  }

  /**
   * @param {unknown} value
   * @param {unknown} [field]
   * @param {Record<string, unknown>} [extra]
   */
  check(value, field, extra) {
    if (!this.errorClass) {
      throw new Error('Unbound schema cannot check and throw.'
        + '\nBuild a checking schema from CustomError or GameError.'
        + '\nAlternatively, check with isValid and throw on fail manually.')
    }

    /** @type {SchemaTrace} */
    const trace = { segments: [], leaf: null }

    const failedAt = this.validators.findIndex(validator => !validator(value, trace))
    if (failedAt === -1) return

    const expected = this.expected
    const reason = (failedAt === 0) ? 'wrong-type' : 'invalid-value'

    const failedField = this._joinField(field, trace.segments)
    const failedValue = (trace.leaf === null) ? value : trace.leaf.value

    const data = { ...extra,
      reason,
      field: failedField,
      expected,
      value: failedValue }

    throw new this.errorClass(data)
  }

  /**
   * @param {unknown} value
   * @param {SchemaTrace} [trace]
   * @returns {boolean}
   */
  isValid(value, trace) {
    return this.validators.every(validator => validator(value, trace))
  }
}
