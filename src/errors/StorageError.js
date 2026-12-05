import { CustomError } from './CustomError.js'

/**
 * Every id StorageError can render.
 * @typedef {'unknown' | 'wrong-type' | 'missing-field' | 'invalid-value' | 'invalid-handle-mode' | 'unreadable-blob' | 'invalid-payload' | 'write-mismatch'} storageErrorReason
 */

/**
 * Base fields with the reason list replaced by the storage list.
 * @typedef {Omit<import('./CustomError.js').CustomErrorData, 'reason'> & { reason?: storageErrorReason }} StorageErrorData
 */

export class StorageError extends CustomError {
  static type = 'storage'

  static templateUnreadableBlob({ field, expected, value }) {
    return this.formatAssertion({
      head: `Cannot read storage blob at ${this.stringify(field)}`,
      expected: this.stringify(expected),
      actual: this.stringify(value),
    })
  }

  static templateInvalidPayload({ field, expected, value }) {
    return this.formatAssertion({
      head: `Storage payload is not canonical at ${this.stringify(field)}`,
      expected: this.stringify(expected),
      actual: this.stringify(value),
    })
  }

  static templateWriteMismatch({ field, expected, value }) {
    return this.formatAssertion({
      head: `Storage write verification failed for ${this.stringify(field)}`,
      expected: this.stringify(expected),
      actual: this.stringify(value),
    })
  }

  static storageMessageTemplates = new Map([
    ['unreadable-blob', 'templateUnreadableBlob'],
    ['invalid-payload', 'templateInvalidPayload'],
    ['write-mismatch', 'templateWriteMismatch'],
  ])

  /** @type {Map<string, string>} */
  static messageTemplates = new Map([
    ...CustomError.messageTemplates,
    ...this.storageMessageTemplates,
  ])

  /**
   * Forwards to CustomError so the argument carries the storage data type.
   * @param {StorageErrorData} [rawData]
   * @param {ErrorOptions} [errorOptions]
   * @param {string} [messageOverride]
   */
  constructor(rawData, errorOptions, messageOverride) {
    super(rawData, errorOptions, messageOverride)
  }
}
