import { CONFIG } from '../config.js'

const PREFIX = 'sym-'

/** @typedef {{ id: string, name: string }} CatalogEntry */

/**
 * @param {import('../dom/Dom.js').DomElement} sprite
 * @returns {CatalogEntry[]}
 */
export function readCatalog(sprite) {
  return sprite.qsa('symbol').map(symbol => ({
    id: symbol.id.slice(PREFIX.length),
    name: symbol.data.get('name') ?? '',
  }))
}

/**
 * @param {string} id
 * @returns {string}
 */
export function symbolHref(id) {
  return `#${PREFIX}${id}`
}

/**
 * @param {CatalogEntry[]} catalog
 * @param {{ p1?: string, p2?: string } | null} [symbols]
 * @returns {{ p1: string, p2: string }}
 */
export function normalizeSymbols(catalog, symbols) {
  const ids = catalog.map(entry => entry.id)
  const defaults = CONFIG.defaultSettings.symbols
  const first = symbols?.p1
  const second = symbols?.p2
  const p1 = first !== undefined && ids.includes(first) ? first : defaults.p1
  let p2 = second !== undefined && ids.includes(second) ? second : defaults.p2

  if (p1 === p2) p2 = ids.find(id => id !== p1) ?? defaults.p2

  return { p1, p2 }
}

/**
 * @param {import('../dom/Dom.js').Dom} dom
 * @param {string} id
 * @returns {import('../dom/Dom.js').DomElement}
 */
export function createIcon(dom, id) {
  const svg = dom.createSVG('svg')
  svg.attr.add('aria-hidden', 'true').attr.add('focusable', 'false')

  const use = dom.createSVG('use')
  use.attr.add('href', symbolHref(id))
  svg.append(use)

  return svg
}

/**
 * @param {CatalogEntry[]} catalog
 * @param {string} id
 * @returns {string}
 */
export function symbolName(catalog, id) {
  return catalog.find(entry => entry.id === id)?.name || id
}
