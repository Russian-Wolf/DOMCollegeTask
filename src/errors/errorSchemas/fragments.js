import { NumberSchema } from './NumberSchema.js'
import { StringSchema } from './StringSchema.js'
import { ArraySchema } from './ArraySchema.js'
import { ObjectSchema } from './ObjectSchema.js'
import { BooleanSchema } from './BooleanSchema.js'
import { BaseSchema } from './BaseSchema.js'

export const number = () => new NumberSchema()
export const string = () => new StringSchema()
export const array = () => new ArraySchema()
export const object = () => new ObjectSchema()
export const boolean = () => new BooleanSchema()
export const any = () => new BaseSchema()
