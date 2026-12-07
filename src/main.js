import { handleError } from './errors/handleErrors.js'
import { CustomError } from './errors/CustomError.js'
import { Dom } from './dom/Dom.js'
import { getElements } from './ui/elements.js'
import { readCatalog } from './ui/symbols.js'
import { createStorage } from './storage.js'
import { createController } from './controller.js'

// Handle all of our errors properly.
window.addEventListener('error', (event) => {
  if (!(event.error instanceof CustomError)) return
  event.preventDefault()
  handleError(event.error, 'console.error')
})

try {
  const dom = new Dom(document)
  const elements = getElements(dom)
  const catalog = readCatalog(elements.sprite)
  let localStore = null
  try {
    localStore = window.localStorage
  }
  catch {
    localStore = null
  }
  createController({ dom, elements, catalog, storage: createStorage(localStore) }).start()
}
catch (error) {
  handleError(error, 'console.error')
}
