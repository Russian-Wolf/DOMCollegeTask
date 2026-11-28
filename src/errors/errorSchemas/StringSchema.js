import { LengthSchema } from './LengthSchema.js'

export class StringSchema extends LengthSchema {
  _defaultValidator(input) {
    return (typeof input === 'string')
  }

  get _typeMessage() { return 'a string' }

  _lengthNoun = 'character'
}
