import { LengthSchema } from './LengthSchema.js'
import { invalidArgument, recordTrace } from './BaseSchema.js'

export class ArraySchema extends LengthSchema {
  _defaultValidator(input) {
    return Array.isArray(input)
  }

  get _typeMessage() { return 'an array' }

  _lengthNoun = 'item'

  custom(callbackValidator) {
    if (typeof callbackValidator !== 'function') {
      throw invalidArgument('Wrong .custom() argument.', 'a function.', typeof callbackValidator)
    }
    function validateEveryWithCB(input) {
      return input.every(callbackValidator)
    }
    return this.add(validateEveryWithCB, 'of items that satisfy custom condition')
  }

  of(schema) {
    if (typeof schema?.isValid !== 'function' || typeof schema?.expected !== 'string') {
      throw invalidArgument('Wrong .of() argument.', 'a schema with isValid() and expected.', typeof schema)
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
