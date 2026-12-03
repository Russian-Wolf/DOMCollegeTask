import { CONFIG } from './config.js'
import { Game, resolveFirstPlayer } from './core/Game.js'
import { CustomDOMError as CDE } from './errors/CustomDOMError.js'
import { applyColors, applyTheme, indexOfPoint, pointOfIndex, renderBoard, renderStatus } from './ui/render.js'

/** @typedef {import('./config.js').DefaultSettings} Settings */
/** @typedef {ReturnType<typeof import('./ui/elements.js').getElements>} Elements */
/** @typedef {import('./ui/symbols.js').CatalogEntry} CatalogEntry */
/** @typedef {import('./dom/Dom.js').Dom} Dom */
/** @typedef {import('./dom/Dom.js').DomElement} DomElement */
/** @typedef {import('./core/Game.js').Point} Point */
/** @typedef {{ opponent: Settings['opponent'], difficulty: Settings['difficulty'], gameId: number }} Match */
/** @typedef {{ mode: 'game' | 'replay', replay: null }} View */

/**
 * @param {{ dom: Dom, elements: Elements, catalog: CatalogEntry[] }} options
 * @returns {{ start: () => void }}
 */
export function createController({ dom, elements, catalog }) {
  /** @type {Settings} */
  let settings = { ...CONFIG.defaultSettings }
  /** @type {Game | null} */
  let game = null
  /** @type {Match | null} */
  let match = null
  /** @type {View} */
  let view = { mode: 'game', replay: null }
  let gameId = 0
  let resultRecorded = false
  /** @type {number | null} */
  let botTimer = null
  /** @type {DomElement | null} */
  let mirroredCell = null

  function scheduleBot() {}

  function cancelBot() {}

  // Placeholder: the guard is real, TBD at persistence stage.
  function recordResult() {
    resultRecorded = true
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

  /**
   * @returns {boolean}
   */
  function canUndo() {
    return view.mode === 'game' && game !== null && !game.finished && game.moves.length > 0
  }

  /**
   * @param {Point} point
   */
  function focusCell(point) {
    const { boardMode } = elements
    if (!boardMode.finite) return
    const cell = elements.cells[indexOfPoint(point, boardMode)]
    if (cell !== undefined) cell.focus()
  }

  function renderGame({ animate = true } = {}) {
    if (game === null || match === null) return
    renderBoard({ elements, catalog, game, settings, canUndo: canUndo(), busy: botTimer !== null, viewMode: view.mode, animate })
    renderStatus({ elements, game, match, viewMode: view.mode })
    refreshReadout()
  }

  function undo() {
    if (game === null || !canUndo()) return
    const removed = game.moves.at(-1)
    game.undo()
    renderGame()
    if (!canUndo() && removed !== undefined) focusCell(removed)
  }

  function isBotTurn() {
    return game !== null && match !== null && match.opponent === 'bot' && game.turn === 'p2'
  }

  function finishGame() {
    cancelBot()
    renderGame()
    if (!resultRecorded) recordResult()
  }

  /** @param {Point} point */
  function handleCellClick(point) {
    if (view.mode !== 'game' || game === null) return
    if (game.finished) return
    if (botTimer !== null) return
    if (game.cellAt(point) !== null) return

    const result = game.play(point)
    if (!result.ok) return

    if (result.outcome !== null) {
      finishGame()
      return
    }

    renderGame()
    if (isBotTurn()) scheduleBot()
  }

  function newGame() {
    cancelBot()
    const firstPlayer = resolveFirstPlayer(settings.firstPlayer)
    match = { opponent: settings.opponent, difficulty: settings.difficulty, gameId: ++gameId }
    game = new Game({ firstPlayer })
    view = { mode: 'game', replay: null }
    elements.app.data.add('view', 'game')
    resultRecorded = false
    renderGame()
    elements.cells[0].focus()
    if (isBotTurn()) scheduleBot()
  }

  function bindDialogs() {
    elements.infoOpen.on('click', () => {
      elements.infoOpen.focus()
      elements.infoDialog.showModal()
    })
    elements.infoClose.on('click', () => elements.infoDialog.close())
    elements.settingsOpen.on('click', () => {
      elements.settingsOpen.focus()
      elements.settingsDialog.showModal()
    })
    elements.settingsClose.on('click', () => elements.settingsDialog.close())
  }

  function bindBoard() {
    dom.delegate(elements.board, '[data-index]', 'click', (event, cell) => {
      const point = pointOfCell(cell)
      if (point !== null) handleCellClick(point)
    })
  }

  function bindRestart() {
    elements.restart.on('click', newGame)
  }

  function bindUndo() {
    elements.undo.on('click', undo)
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
    const focused = elements.board.qs(':focus')
    if (focused !== null) focused.blur()
  }

  /**
   * @param {EventTarget | null} target
   * @returns {boolean}
   */
  function isInsideBoard(target) {
    return target instanceof Element && elements.board.contains(target)
  }

  function bindReadout() {
    dom.delegate(elements.board, '[data-index]', 'pointerover', (event, cell) => showReadout(cell))
    dom.delegate(elements.board, '[data-index]', 'focusin', (event, cell) => showReadout(cell))
    elements.app.on('pointermove', (event) => {
      const cell = cellFromEvent(event)
      const previous = mirroredCell
      blurBoardFocus()
      if (cell !== null) showReadout(cell)
      else if (!isInsideBoard(/** @type {Element | null} */ (event.target))) clearReadout()
      else if (previous !== null) showReadout(previous)
    })
    elements.board.on('pointerleave', clearReadout)
    elements.board.on('focusout', (event) => {
      if (isInsideBoard(/** @type {FocusEvent} */ (event).relatedTarget)) return
      clearReadout()
    })
  }

  function bindEvents() {
    bindDialogs()
    bindBoard()
    bindRestart()
    bindUndo()
    bindReadout()
  }

  function start() {
    applyTheme(elements.root, settings.theme)
    applyColors(elements.app, settings.colors)
    bindEvents()
    newGame()
    elements.infoDialog.showModal()
  }

  return { start }
}
