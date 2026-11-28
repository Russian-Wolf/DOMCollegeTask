import { BaseSchema } from './BaseSchema.js'

export class NumberSchema extends BaseSchema {
  _defaultValidator(input) {
    return (typeof input === 'number' || typeof input === 'bigint') && !Number.isNaN(input)
  }

  get _typeMessage() { return 'a number' }

  integer() {
    function validateInt(input) {
      return typeof input === 'bigint' || Number.isInteger(input)
    }
    const msg = this._getChainedExpected('an integer')
    return this.add(validateInt, msg)
  }

  safeInteger() {
    function validateSafeInt(input) {
      return typeof input === 'bigint' || Number.isSafeInteger(input)
    }
    const msg = this._getChainedExpected('a safe integer')
    return this.add(validateSafeInt, msg)
  }

  positive() {
    function validatePositive(input) {
      return input > 0
    }
    const msg = this._getChainedExpected('positive')
    return this.add(validatePositive, msg)
  }

  nonNegative() {
    function validateNonNegative(input) {
      return input >= 0
    }
    const msg = this._getChainedExpected('non-negative')
    return this.add(validateNonNegative, msg)
  }

  negative() {
    function validateNegative(input) {
      return input < 0
    }
    const msg = this._getChainedExpected('negative')
    return this.add(validateNegative, msg)
  }
}
