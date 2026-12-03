import { handleError } from './errors/handleErrors.js'
import { Dom } from './dom/Dom.js'
import { getElements } from './ui/elements.js'
import { readCatalog } from './ui/symbols.js'
import { createController } from './controller.js'

try {
  const dom = new Dom(document)
  const elements = getElements(dom)
  const catalog = readCatalog(elements.sprite)
  createController({ elements, catalog }).start()
}
catch (error) {
  handleError(error, 'console.error')
}
