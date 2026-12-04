import { CustomError } from './CustomError.js'

/**
 * Every id that CustomDOMError can render.
 * @typedef {'unknown' | 'wrong-type' | 'missing-field' | 'invalid-value' | 'invalid-handle-mode' | 'missing-element' | 'missing-elements' | 'invalid-cell-count' | 'unknown-board-mode'} customDOMErrorReason
 */

/**
 * DOM keys added on top of CustomErrorData.
 * @typedef {object} CustomDOMErrorFields
 * @property {customDOMErrorReason} [reason] Selects the message template.
 * @property {string} [parent] Label of the element or document a query started from.
 */

/**
 * Base fields with the reason list replaced by the DOM list.
 * @typedef {Omit<import('./CustomError.js').CustomErrorData, 'reason'> & CustomDOMErrorFields} CustomDOMErrorData
 */

export class CustomDOMError extends CustomError {
  static type = 'dom'
  static defaults = {
    ...CustomError.defaults,
    parent: 'unknown',
  }

  static templateMissingElement({ field, parent }) {
    return `Missing element: ${this.stringify(field)} in ${this.stringify(parent)}`
  }

  static templateMissingElements({ field, parent }) {
    return `Missing elements: ${this.stringify(field)} in ${this.stringify(parent)}`
  }

  static templateInvalidCellCount({ value, expected }) {
    return this.formatAssertion({
      head: 'Wrong number of board cells',
      expected: this.stringify(expected),
      actual: this.stringify(value),
    })
  }

  static templateUnknownBoardMode({ value, expected }) {
    return this.formatAssertion({
      head: 'Unknown board mode',
      expected: this.stringify(expected),
      actual: this.stringify(value),
    })
  }

  static domMessageTemplates = new Map([
    ['missing-element', 'templateMissingElement'],
    ['missing-elements', 'templateMissingElements'],
    ['invalid-cell-count', 'templateInvalidCellCount'],
    ['unknown-board-mode', 'templateUnknownBoardMode'],
  ])

  /** @type {Map<string, string>} */
  static messageTemplates = new Map([
    ...CustomError.messageTemplates,
    ...this.domMessageTemplates,
  ])

  /**
   * Forwards to CustomError so the argument carries the DOM data type.
   * @param {CustomDOMErrorData} [rawData]
   * @param {ErrorOptions} [errorOptions]
   * @param {string} [messageOverride]
   */
  constructor(rawData, errorOptions, messageOverride) {
    super(rawData, errorOptions, messageOverride)
  }
}
