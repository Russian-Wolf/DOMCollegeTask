import { BaseSchema, invalidArgument, recordTrace } from './BaseSchema.js'
import { isGoodObject, isSameValue } from '../../helpers/useful.js'
import { safeStringify } from '../../helpers/stringify.js'

export class ObjectSchema extends BaseSchema {
  _defaultValidator(input) {
    return isGoodObject(input)
  }

  get _typeMessage() { return 'an object' }

  /**
   * @param {Record<string, unknown>} schema
   */
  shape(schema, options) {
    if (!isGoodObject(schema)) {
      throw invalidArgument(
        'Wrong .shape() schema argument.',
        'an object.',
        safeStringify(schema, { includeStack: false }),
      )
    }
    const defaultOpts = {
      optional: [],
    }
    if (options !== undefined) {
      if (!isGoodObject(options)) {
        throw invalidArgument(
          'Wrong .shape() options argument.',
          'an object.',
          safeStringify(options, { includeStack: false }),
        )
      }
    }
    const opts = { ...defaultOpts, ...options }

    if (!(Array.isArray(opts.optional))) {
      throw invalidArgument(
        'Wrong .shape() options.optional argument.',
        'an Array.',
        safeStringify(options.optional, { includeStack: false }),
      )
    }

    const schemaKeys = Object.keys(schema)
    /**
     * @type {Array}
     */
    const optKeys = [...opts.optional]
    const notFoundSchemaKeyIdx = optKeys.findIndex(key => !schemaKeys.includes(key))
    if (notFoundSchemaKeyIdx !== -1) {
      throw invalidArgument(
        `Wrong .shape() options.optional[${notFoundSchemaKeyIdx}] argument.`,
        'a key that matches provided schema.',
        safeStringify(optKeys[notFoundSchemaKeyIdx], { includeStack: false }),
      )
    }

    function shapeValidator(input, trace) {
      const inputKeys = Object.keys(input)
      for (const key of inputKeys) {
        if (!schemaKeys.includes(key)) {
          recordTrace(trace, `.${key}`, input[key])
          return false
        }
      }
      for (const key of schemaKeys) {
        const isOptional = optKeys.includes(key)
        if (!Object.hasOwn(input, key) && !isOptional) {
          recordTrace(trace, `.${key}`, input)
          return false
        }
        const validator = schema[key]
        const inputEntry = input[key]
        if (inputEntry === undefined && isOptional) continue
        if (validator instanceof BaseSchema) {
          if (!validator.isValid(inputEntry, trace)) {
            recordTrace(trace, `.${key}`, inputEntry)
            return false
          }
          else continue
        }
        else if (!isSameValue(inputEntry, validator)) {
          recordTrace(trace, `.${key}`, inputEntry)
          return false
        }
      }
      return true
    }

    const expectedSubEntries = []
    for (const key of schemaKeys) {
      const validator = schema[key]
      let expectedValue

      if (validator instanceof BaseSchema) expectedValue = validator.expected
      else expectedValue = safeStringify(validator)

      const keyStr = optKeys.includes(key) ? `${key}?` : key
      expectedSubEntries.push(`${keyStr}: ${expectedValue}`)
    }

    const expectedPart = (expectedSubEntries.length === 0)
      ? 'with no keys'
      : `with ${expectedSubEntries.join(', ')}`

    return this.add(shapeValidator, expectedPart)
  }
}
