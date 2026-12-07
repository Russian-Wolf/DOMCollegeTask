import { BaseSchema, invalidArgument } from './BaseSchema.js'

export class LengthSchema extends BaseSchema {
  _lengthText(min, max, noun) {
    const count = (n) => {
      const suffix = n === 1 ? '' : 's'
      return `${n} ${noun}${suffix}`
    }

    if (min === max) return `of exactly ${count(min)}`
    if (min === 0) return `of at most ${count(max)}`
    if (max === Infinity) return `of at least ${count(min)}`
    return `of ${min} to ${max} ${noun}s`
  }

  _lengthValidMinMax(min, max) {
    const notValid = (
      (!Number.isInteger(min) || min < 0)
      || (max !== Infinity && (!Number.isInteger(max) || max < 0))
      || (min > max)
    )

    if (notValid) {
      throw invalidArgument(
        'Wrong .length() argument(s).',
        `'min integer >= 0, max integer >= min | Infinity'`,
        `min: ${String(min)}, max: ${String(max)}`,
      )
    }
  }

  _lengthNoun = 'unit'

  /**
   * @param {number} [min]
   * @param {number} [max]
   * @returns {this}
   */
  length(min = 0, max = Infinity) {
    if (min === 0 && max === Infinity) return this
    this._lengthValidMinMax(min, max)
    const expected = this._lengthText(min, max, this._lengthNoun)
    const lengthValidator = (input) => {
      return (min <= input.length && input.length <= max)
    }
    return this.add(lengthValidator, expected)
  }
}
