import { CustomDOMError as CDE } from '../errors/CustomDOMError.js'
import { indexOfPoint, pointOfIndex, renderBoard, renderStatus } from '../ui/render.js'

/** @typedef {import('../dom/Dom.js').Dom} Dom */
/**
 * @template {Element} [E=Element]
 * @typedef {import('../dom/Dom.js').DomElement<E>} DomElement
 */
/** @typedef {import('../ui/elements.js').Elements} Elements */
/** @typedef {import('../ui/symbols.js').CatalogEntry} CatalogEntry */
/** @typedef {import('../core/Game.js').Game} Game */
/** @typedef {import('../core/Game.js').Point} Point */
/** @typedef {import('../config.js').DefaultSettings} Settings */
/** @typedef {{ opponent: Settings['opponent'], difficulty: Settings['difficulty'] }} BoardMatch */
/** @typedef {{ mode: 'game' | 'replay' }} BoardView */

/**
 * The controller state the board reads.
 * @typedef {object} BoardState
 * @property {Settings} settings
 * @property {Game | null} game
 * @property {BoardMatch | null} match
 * @property {BoardView} view
 * @property {number | null} botTimer
 */

/**
 * @param {object} options
 * @param {Dom} options.dom
 * @param {Elements} options.elements
 * @param {CatalogEntry[]} options.catalog
 * @param {BoardState} options.state
 * @param {(point: Point) => void} options.onCellClick
 * @returns {{ render: (options?: { animate?: boolean, symbols?: Settings['symbols'], status?: boolean }) => void, bind: () => void, focusCell: (point: Point) => void, canUndo: () => boolean }}
 */
export function createBoardView({ dom, elements, catalog, state, onCellClick }) {
  /** @type {DomElement | null} */
  let mirroredCell = null

  /** @param {DomElement} cell */
  function showReadout(cell) {
    mirroredCell = cell
    elements.boardReadout.text = cell.data.get('position') ?? ''
  }

  function clearReadout() {
    mirroredCell = null
    elements.boardReadout.text = ''
  }

  function refreshReadout() {
    if (mirroredCell === null) return
    elements.boardReadout.text = mirroredCell.data.get('position') ?? ''
  }

  /** @returns {boolean} */
  function canUndo() {
    return state.view.mode === 'game' && state.game !== null && !state.game.finished && state.game.moves.length > 0
  }

  /** @param {Point} point */
  function focusCell(point) {
    const { boardMode } = elements
    if (!boardMode.finite) return
    const cell = elements.cells[indexOfPoint(point, boardMode)]
    if (cell !== undefined) cell.focus()
  }

  /**
   * @param {{ animate?: boolean, symbols?: Settings['symbols'], status?: boolean }} [options]
   */
  function render({ animate = true, symbols = state.settings.symbols, status = true } = {}) {
    if (state.game === null || state.match === null) return
    renderBoard({
      elements,
      catalog,
      game: state.game,
      settings: { symbols },
      canUndo: canUndo(),
      busy: state.botTimer !== null,
      viewMode: state.view.mode,
      animate,
    })
    if (status) renderStatus({ elements, game: state.game, match: state.match, viewMode: state.view.mode })
    refreshReadout()
  }

  /**
   * @param {DomElement} cell
   * @returns {Point | null}
   */
  function pointOfCell(cell) {
    const raw = cell.data.get('index')
    const index = Number(raw)
    if (!Number.isInteger(index) || index < 0 || index >= elements.cells.length) {
      throw new CDE({
        reason: 'invalid-value',
        field: 'data-index',
        value: raw,
        expected: `0..${elements.cells.length - 1}`,
        parent: '#board',
      })
    }
    const { boardMode } = elements
    if (!boardMode.finite) return null
    return pointOfIndex(index, boardMode)
  }

  /**
   * @param {Event} event
   * @param {DomElement} cell
   */
  function handleBoardClick(event, cell) {
    const point = pointOfCell(cell)
    if (point !== null) onCellClick(point)
  }

  /**
   * The cell holding the event target, or null for the board's own surface.
   * @param {Event} event
   * @returns {DomElement | null}
   */
  function cellFromEvent(event) {
    const target = /** @type {Element | null} */ (event.target)
    if (target === null) return null
    return elements.cells.find(cell => cell.contains(target)) ?? null
  }

  function blurBoardFocus() {
    const focused = /** @type {DomElement<HTMLElement | SVGElement> | null} */ (elements.board.qs(':focus'))
    if (focused !== null) focused.blur()
  }

  /**
   * @param {EventTarget | null} target
   * @returns {boolean}
   */
  function isInsideBoard(target) {
    return target instanceof Element && elements.board.contains(target)
  }

  /**
   * @param {MouseEvent} event
   */
  function handlePointerMove(event) {
    const cell = cellFromEvent(event)
    const previous = mirroredCell
    blurBoardFocus()
    if (cell !== null) showReadout(cell)
    else if (!isInsideBoard(event.target)) clearReadout()
    else if (previous !== null) showReadout(previous)
  }

  /**
   * @param {FocusEvent} event
   */
  function handleFocusOut(event) {
    if (isInsideBoard(event.relatedTarget)) return
    clearReadout()
  }

  function bind() {
    dom.delegate(elements.board, '[data-index]', 'click', handleBoardClick)
    dom.delegate(elements.board, '[data-index]', 'pointerover', (event, cell) => showReadout(cell))
    dom.delegate(elements.board, '[data-index]', 'focusin', (event, cell) => showReadout(cell))
    elements.app.on('pointermove', handlePointerMove)
    elements.board.on('pointerleave', clearReadout)
    elements.board.on('focusout', handleFocusOut)
  }

  return { render, bind, focusCell, canUndo }
}
