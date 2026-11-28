import { BaseSchema } from './BaseSchema.js'

export class BooleanSchema extends BaseSchema {
  _defaultValidator(input) {
    return typeof input === 'boolean'
  }

  get _typeMessage() { return 'a boolean' }
}
