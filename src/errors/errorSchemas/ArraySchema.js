import { LengthSchema } from './LengthSchema.js'
import { recordTrace } from './BaseSchema.js'

export class ArraySchema extends LengthSchema {
  _defaultValidator(input) {
    return Array.isArray(input)
  }

  get _typeMessage() { return 'an array' }

  _lengthNoun = 'item'

  custom(callbackValidator) {
    if (typeof callbackValidator !== 'function') {
      throw new TypeError(
        `Wrong .custom() argument.`
        + `\nExpected: a function.`
        + `\nActual: ${typeof callbackValidator}`,
      )
    }
    function validateEveryWithCB(input) {
      return input.every(callbackValidator)
    }
    return this.add(validateEveryWithCB, 'of items that satisfy custom condition')
  }

  of(schema) {
    if (typeof schema?.isValid !== 'function' || typeof schema?.expected !== 'string') {
      throw new TypeError(
        `Wrong .of() argument.`
        + `\nExpected: a schema with isValid() and expected.`
        + `\nActual: ${typeof schema}`,
      )
    }

    function validateEveryByValidator(input, trace) {
      return input.every((el, index) => {
        if (schema.isValid(el, trace)) return true
        else recordTrace(trace, `[${index}]`, el)
      })
    }
    return this.add(validateEveryByValidator, `whose items are each ${schema.expected}`)
  }
}
