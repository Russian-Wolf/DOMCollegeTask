import { valueText } from '../helpers/useful.js'

const SVG_NS = 'http://www.w3.org/2000/svg'

class AttrGroup {
  /** @param {DomElement} owner */
  constructor(owner) {
    this.owner = owner
  }

  /**
   * @param {string} name
   * @param {unknown} [value]
   */
  add(name, value) {
    this.owner.element.setAttribute(name, valueText(value))
    return this.owner
  }

  /**
   * @param {string} name
   * @param {boolean} [force]
   * @returns {boolean}
   */
  toggle(name, force) {
    return this.owner.element.toggleAttribute(name, force)
  }

  /** @param {Record<string, unknown>} [values] */
  set(values = {}) {
    const element = this.owner.element
    // Validate every name before removing anything; the attribute is discarded.
    for (const name of Object.keys(values)) element.ownerDocument.createAttribute(name)
    for (const name of element.getAttributeNames()) element.removeAttribute(name)
    return this.append(values)
  }

  /** @param {Record<string, unknown>} values */
  append(values) {
    for (const [name, value] of Object.entries(values)) this.add(name, value)
    return this.owner
  }

  /** @param {...string} names */
  remove(...names) {
    const element = this.owner.element
    for (const name of names) element.removeAttribute(name)
    return this.owner
  }

  /** @param {string} name */
  get(name) {
    return this.owner.element.getAttribute(name)
  }

  /** @returns {Record<string, string>} */
  getEvery() {
    const element = this.owner.element
    const entries = element.getAttributeNames().map(name => [name, element.getAttribute(name)])
    return Object.fromEntries(entries)
  }

  /** @param {string} name */
  has(name) {
    return this.owner.element.hasAttribute(name)
  }
}

class DataGroup {
  /** @param {DomElement} owner */
  constructor(owner) {
    this.owner = owner
  }

  get dataset() {
    return /** @type {HTMLElement | SVGElement} */ (this.owner.element).dataset
  }

  /**
   * @param {string} key
   * @param {unknown} [value]
   */
  add(key, value) {
    this.dataset[key] = valueText(value)
    return this.owner
  }

  /**
   * @param {string} key
   * @param {boolean} [force]
   * @returns {boolean}
   */
  toggle(key, force) {
    const doAdd = force === undefined ? !this.has(key) : Boolean(force)
    if (doAdd) this.add(key)
    else this.remove(key)
    return doAdd
  }

  /** @param {Record<string, unknown>} [values] */
  set(values = {}) {
    const element = this.owner.element
    // Validate every key on a scratch SVG dataset before clearing anything.
    const probe = /** @type {SVGElement} */ (element.ownerDocument.createElementNS(SVG_NS, 'svg'))
    for (const key of Object.keys(values)) probe.dataset[key] = ''
    const dataset = this.dataset
    for (const key of Object.keys(dataset)) delete dataset[key]
    return this.append(values)
  }

  /** @param {Record<string, unknown>} values */
  append(values) {
    for (const [key, value] of Object.entries(values)) this.add(key, value)
    return this.owner
  }

  /** @param {...string} keys */
  remove(...keys) {
    const dataset = this.dataset
    for (const key of keys) delete dataset[key]
    return this.owner
  }

  /** @param {string} key */
  get(key) {
    return this.dataset[key]
  }

  getEvery() {
    return { ...this.dataset }
  }

  /** @param {string} key */
  has(key) {
    return Object.hasOwn(this.dataset, key)
  }
}

class ClassGroup {
  /** @param {DomElement} owner */
  constructor(owner) {
    this.owner = owner
  }

  /** @param {...string} names */
  add(...names) {
    const classList = this.owner.element.classList
    for (const name of names) classList.add(name)
    return this.owner
  }

  /**
   * @param {string} name
   * @param {boolean} [force]
   * @returns {boolean}
   */
  toggle(name, force) {
    return this.owner.element.classList.toggle(name, force)
  }

  /** @param {...string} names */
  set(...names) {
    this.owner.element.setAttribute('class', names.join(' '))
    return this.owner
  }

  /** @param {...string} names */
  remove(...names) {
    const classList = this.owner.element.classList
    for (const name of names) classList.remove(name)
    return this.owner
  }

  getEvery() {
    return [...this.owner.element.classList]
  }

  /** @param {string} name */
  has(name) {
    return this.owner.element.classList.contains(name)
  }
}

class StyleGroup {
  /** @param {DomElement} owner */
  constructor(owner) {
    this.owner = owner
  }

  get style() {
    return /** @type {HTMLElement | SVGElement} */ (this.owner.element).style
  }

  /**
   * @param {string} name
   * @param {unknown} [value]
   */
  add(name, value) {
    this.style.setProperty(name, valueText(value))
    return this.owner
  }

  /** @param {...string} names */
  remove(...names) {
    for (const name of names) this.style.removeProperty(name)
    return this.owner
  }

  /** @param {string} name */
  get(name) {
    return this.style.getPropertyValue(name)
  }
}

/** @template {Element} [E=Element] */
export class DomElement {
  /** @param {E} element */
  constructor(element) {
    this.element = element
    this.attr = new AttrGroup(this)
    this.data = new DataGroup(this)
    this.class = new ClassGroup(this)
    this.style = new StyleGroup(this)
  }

  get text() {
    return this.element.textContent
  }

  set text(value) {
    this.element.textContent = String(value)
  }

  get id() {
    return this.element.id
  }

  /** @param {string} value */
  set id(value) {
    this.element.id = value
  }

  /** @returns {DomElement<Element>[]} */
  get children() {
    return Array.from(this.element.children).map(element => new DomElement(element))
  }

  /** @returns {DOMRect} */
  rect() {
    return this.element.getBoundingClientRect()
  }

  /** @param {...(DomElement | Element)} children */
  append(...children) {
    this.element.append(...children.map(child => child instanceof DomElement ? child.element : child))
    return this
  }

  /** @param {...(DomElement | Element)} children */
  replace(...children) {
    this.element.replaceChildren(...children.map(child => child instanceof DomElement ? child.element : child))
    return this
  }

  /**
   * @param {boolean} [deep=true]
   * @returns {DomElement<E>}
   */
  clone(deep = true) {
    return new DomElement(/** @type {E} */ (this.element.cloneNode(deep)))
  }

  /**
   * @param {string} selector
   * @returns {DomElement<Element> | null}
   */
  qs(selector) {
    const element = this.element.querySelector(selector)
    return element === null ? null : new DomElement(element)
  }

  /**
   * @param {string} selector
   * @returns {DomElement<Element>[]}
   */
  qsa(selector) {
    return Array.from(this.element.querySelectorAll(selector), element => new DomElement(element))
  }

  /**
   * @param {string} selector
   * @returns {boolean}
   */
  matches(selector) {
    return this.element.matches(selector)
  }

  /**
   * @param {string} selector
   * @returns {DomElement<Element> | null}
   */
  closest(selector) {
    const element = this.element.closest(selector)
    return element === null ? null : new DomElement(element)
  }

  /** @this {DomElement<HTMLDialogElement>} */
  showModal() {
    this.element.showModal()
  }

  /**
   * @this {DomElement<HTMLDialogElement>}
   * @param {string} [returnValue]
   */
  close(returnValue) {
    this.element.close(returnValue)
  }

  /**
   * @this {DomElement<HTMLDialogElement>}
   * @returns {string}
   */
  get returnValue() {
    return this.element.returnValue
  }

  /**
   * @this {DomElement<HTMLDialogElement>}
   * @param {string} value
   */
  set returnValue(value) {
    this.element.returnValue = value
  }

  /** @this {DomElement<HTMLElement | SVGElement>} */
  focus() {
    this.element.focus()
  }

  /** @this {DomElement<HTMLElement | SVGElement>} */
  blur() {
    this.element.blur()
  }

  /**
   * @param {Node} node
   * @returns {boolean}
   */
  contains(node) {
    return this.element.contains(node)
  }

  remove() {
    this.element.remove()
  }

  /**
   * @template {keyof GlobalEventHandlersEventMap} K
   * @param {K} type
   * @param {(event: GlobalEventHandlersEventMap[K]) => void} handler
   * @param {boolean | AddEventListenerOptions} [options]
   */
  on(type, handler, options) {
    this.element.addEventListener(type, /** @type {EventListener} */ (handler), options)
    return this
  }

  /**
   * @this {DomElement<HTMLInputElement>}
   * @returns {boolean}
   */
  get checked() {
    return this.element.checked
  }

  /**
   * @this {DomElement<HTMLInputElement>}
   * @param {boolean} value
   */
  set checked(value) {
    this.element.checked = value
  }

  /**
   * @this {DomElement<Element & { disabled: boolean }>}
   * @returns {boolean}
   */
  get disabled() {
    return this.element.disabled
  }

  /**
   * @this {DomElement<Element & { disabled: boolean }>}
   * @param {boolean} value
   */
  set disabled(value) {
    this.element.disabled = value
  }

  /**
   * @this {DomElement<HTMLInputElement>}
   * @returns {string}
   */
  get value() {
    return this.element.value
  }

  /**
   * @this {DomElement<HTMLInputElement>}
   * @param {string} value
   */
  set value(value) {
    this.element.value = value
  }

  /**
   * @this {DomElement<HTMLElement>}
   * @returns {boolean | 'until-found'}
   */
  get hidden() {
    return this.element.hidden
  }

  /**
   * @this {DomElement<HTMLElement>}
   * @param {boolean} value
   */
  set hidden(value) {
    this.element.hidden = value
  }
}

export class Dom {
  /** @param {Document} doc */
  constructor(doc) {
    this.doc = doc
  }

  /** @returns {DomElement<HTMLElement> | null} */
  get root() {
    const html = this.doc.documentElement
    return html === null ? null : this.wrap(html)
  }

  /**
   * @template {Element} T
   * @param {T} element
   * @returns {DomElement<T>}
   */
  wrap(element) {
    return new DomElement(element)
  }

  /**
   * @template {keyof HTMLElementTagNameMap} K
   * @param {K} tag
   * @returns {DomElement<HTMLElementTagNameMap[K]>}
   */
  createElement(tag) {
    return this.wrap(this.doc.createElement(tag))
  }

  /**
   * @param {string | null} namespace
   * @param {string} tag
   * @returns {DomElement<Element>}
   */
  createElementNS(namespace, tag) {
    return this.wrap(this.doc.createElementNS(namespace, tag))
  }

  /**
   * @param {string} tag
   * @returns {DomElement<SVGElement>}
   */
  createSVG(tag) {
    return /** @type {DomElement<SVGElement>} */ (this.createElementNS(SVG_NS, tag))
  }

  /**
   * @param {Document | Element | DomElement} root
   * @param {string} selector
   * @param {string} type
   * @param {(event: Event, match: DomElement) => void} handler
   */
  delegate(root, selector, type, handler) {
    const rootEl = root instanceof DomElement ? root.element : root
    // Validate the selector now: a bad one throws here, not on the first event.
    rootEl.querySelector(selector)
    rootEl.addEventListener(type, (event) => {
      const target = /** @type {Element | null} */ (event.target)
      const match = target?.closest?.(selector)
        ?? target?.parentElement?.closest?.(selector)
        ?? null
      if (match === null || !rootEl.contains(match)) return
      handler(event, this.wrap(match))
    })
  }
}
