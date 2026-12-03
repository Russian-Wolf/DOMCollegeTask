import { CustomError } from './CustomError.js'

/**
 * Report a caught error the way the caller asks for.
 * @param {unknown} error
 * @param {string} [mode] One of 'throw', 'console.error', 'console.log', 'swallow'.
 * @returns {unknown} The error for the logging modes, null for swallow; throws for 'throw'.
 */
export function handleError(error, mode = 'throw') {
  let handlerErrData
  switch (mode) {
    case 'console.log':
      console.log(error)
      return error
    case 'console.error':
      console.error(error)
      return error
    case 'swallow':
      return null
    case 'throw':
      throw error
    default:
      handlerErrData = {
        reason: 'invalid-handle-mode',
        field: 'mode',
        value: mode,
        expected: 'throw | console.error | console.log | swallow',
      }
      throw new CustomError(handlerErrData, { cause: error })
  }
}
