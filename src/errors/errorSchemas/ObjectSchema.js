import { BaseSchema, recordTrace } from './BaseSchema.js'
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
      throw new TypeError(
        `Wrong .shape() schema argument.`
        + `\nExpected: an object.`
        + `\nActual: ${safeStringify(schema, { includeStack: false })}`,
      )
    }
    const defaultOpts = {
      optional: [],
    }
    if (options !== undefined) {
      if (!isGoodObject(options)) {
        throw new TypeError(
          `Wrong .shape() options argument.`
          + `\nExpected: an object.`
          + `\nActual: ${safeStringify(options, { includeStack: false })}`,
        )
      }
    }
    const opts = { ...defaultOpts, ...options }

    if (!(Array.isArray(opts.optional))) {
      throw new TypeError(
        `Wrong .shape() options.optional argument.`
        + `\nExpected: an Array.`
        + `\nActual: ${safeStringify(options.optional, { includeStack: false })}`,
      )
    }

    const schemaKeys = Object.keys(schema)
    /**
     * @type {Array}
     */
    const optKeys = [...opts.optional]
    const notFoundSchemaKeyIdx = optKeys.findIndex(key => !schemaKeys.includes(key))
    if (notFoundSchemaKeyIdx !== -1) {
      throw new TypeError(
        `Wrong .shape() options.optional[${notFoundSchemaKeyIdx}] argument.`
        + `\nExpected: a key that matches provided schema.`
        + `\nActual: ${safeStringify(optKeys[notFoundSchemaKeyIdx], { includeStack: false })}`,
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
