import { CONFIG } from './config.js'
import { Game, resolveFirstPlayer } from './core/Game.js'
import { CustomDOMError as CDE } from './errors/CustomDOMError.js'
import {
  applyColors,
  applyTheme,
  renderHistory,
  renderSettings,
  renderStats,
} from './ui/render.js'
import { normalizeSymbols } from './ui/symbols.js'
import { createBoardView } from './controller/board.js'

/** @typedef {import('./config.js').DefaultSettings} Settings */
/** @typedef {ReturnType<typeof import('./ui/elements.js').getElements>} Elements */
/** @typedef {import('./ui/symbols.js').CatalogEntry} CatalogEntry */
/** @typedef {import('./dom/Dom.js').Dom} Dom */
/** @typedef {import('./dom/Dom.js').DomElement} DomElement */
/** @typedef {import('./core/Game.js').Point} Point */
/** @typedef {import('./storage.js').Storage} Storage */
/** @typedef {import('./storage.js').Stats} Stats */
/** @typedef {import('./storage.js').HistoryEntry} HistoryEntry */
/** @typedef {{ opponent: Settings['opponent'], difficulty: Settings['difficulty'], gameId: number }} Match */
/** @typedef {{ mode: 'game' | 'replay', replay: null }} View */

/**
 * @typedef {object} ControllerState
 * @property {Settings} settings
 * @property {Stats} stats
 * @property {HistoryEntry[]} history
 * @property {Game | null} game
 * @property {Match | null} match
 * @property {View} view
 * @property {number} gameId
 * @property {boolean} resultRecorded
 * @property {number | null} botTimer
 */

/**
 * @param {{ dom: Dom, elements: Elements, catalog: CatalogEntry[], storage: Storage }} options
 * @returns {{ start: () => void }}
 */
export function createController({ dom, elements, catalog, storage }) {
  /** @type {ControllerState} */
  const state = {
    settings: structuredClone(CONFIG.defaultSettings),
    stats: structuredClone(CONFIG.initialStats),
    history: [],
    game: null,
    match: null,
    view: { mode: 'game', replay: null },
    gameId: 0,
    resultRecorded: false,
    botTimer: null,
  }
  /** @type {Settings['symbols']} */
  let draftSymbols = { ...state.settings.symbols }
  let previewActive = false

  const board = createBoardView({
    dom,
    elements,
    catalog,
    state,
    onCellClick: point => handleCellClick(point),
  })

  function scheduleBot() {}

  function cancelBot() {}

  /** @param {boolean} canPersist */
  function updateStorageHint(canPersist) {
    elements.storageHint.hidden = canPersist
  }

  function saveNow() {
    updateStorageHint(storage.save({ settings: state.settings, stats: state.stats, history: state.history }))
  }

  function recordResult() {
    if (state.game === null || state.match === null) return
    state.resultRecorded = true

    state.stats.total += 1
    const winner = state.game.winner
    if (winner === null) state.stats.ties += 1
    else state.stats.wins[winner] += 1

    /** @type {HistoryEntry} */
    const entry = {
      result: winner ?? 'tie',
      moves: state.game.moves.map(({ x, y, player }) => ({ x, y, player })),
      firstPlayer: state.game.firstPlayer,
      at: Date.now(),
      opponent: state.match.opponent,
      difficulty: state.match.opponent === 'bot' ? state.match.difficulty : null,
    }
    state.history.unshift(entry)
    state.history = state.history.slice(0, CONFIG.storage.historyLimit)

    renderStats({ elements, stats: state.stats, settings: state.settings })
    renderHistory({ elements, dom, history: state.history, settings: state.settings })
    elements.history.element.scrollTop = 0
    saveNow()
  }

  function undo() {
    if (state.game === null || !board.canUndo()) return
    const removed = state.game.moves.at(-1)
    state.game.undo()
    board.render()
    if (!board.canUndo() && removed !== undefined) board.focusCell(removed)
  }

  function isBotTurn() {
    return state.game !== null && state.match !== null && state.match.opponent === 'bot' && state.game.turn === 'p2'
  }

  function finishGame() {
    cancelBot()
    board.render()
    if (!state.resultRecorded) recordResult()
  }

  /** @param {Point} point */
  function handleCellClick(point) {
    if (state.view.mode !== 'game' || state.game === null) return
    if (state.game.finished) return
    if (state.botTimer !== null) return
    if (state.game.cellAt(point) !== null) return

    const result = state.game.play(point)
    if (!result.ok) return

    if (result.outcome !== null) {
      finishGame()
      return
    }

    board.render()
    if (isBotTurn()) scheduleBot()
  }

  function newGame() {
    cancelBot()
    const firstPlayer = resolveFirstPlayer(state.settings.firstPlayer)
    state.match = {
      opponent: state.settings.opponent,
      difficulty: state.settings.difficulty,
      gameId: ++state.gameId,
    }
    state.game = new Game({ firstPlayer })
    state.view = { mode: 'game', replay: null }
    elements.app.data.add('view', 'game')
    state.resultRecorded = false
    board.render({ animate: false })
    elements.cells[0].focus()
    if (isBotTurn()) scheduleBot()
  }

  /**
   * @param {DomElement[]} inputs
   * @param {string} field
   * @returns {string}
   */
  function checkedValue(inputs, field) {
    const input = inputs.find(candidate => candidate.checked)
    if (input === undefined) {
      throw new CDE({
        reason: 'invalid-value',
        field,
        value: null,
        expected: 'one checked radio',
        parent: '#settings',
      })
    }
    return input.value
  }

  /**
   * The controls are static markup, so their values are the settings literals.
   * @returns {Settings}
   */
  function readSettingsForm() {
    return /** @type {Settings} */ ({
      firstPlayer: checkedValue(elements.firstPlayerInputs, 'first-player'),
      opponent: checkedValue(elements.opponentInputs, 'opponent'),
      difficulty: elements.difficulty.value,
      theme: checkedValue(elements.themeInputs, 'theme'),
      symbols: {
        p1: checkedValue(elements.symbolP1Inputs, 'symbol-p1'),
        p2: checkedValue(elements.symbolP2Inputs, 'symbol-p2'),
      },
      colors: {
        p1: elements.colorP1.value,
        p2: elements.colorP2.value,
      },
    })
  }

  function applySettings() {
    applyTheme(elements.root, state.settings.theme)
    applyColors(elements.app, state.settings.colors)
    board.render({ animate: false })
    renderStats({ elements, stats: state.stats, settings: state.settings })
    renderHistory({ elements, dom, history: state.history, settings: state.settings })
  }

  function previewColors() {
    previewActive = true
    applyColors(elements.app, {
      p1: elements.colorP1.value,
      p2: elements.colorP2.value,
    })
  }

  function previewTheme() {
    previewActive = true
    const theme = /** @type {Settings['theme']} */ (checkedValue(elements.themeInputs, 'theme'))
    applyTheme(elements.root, theme)
  }

  function previewSymbols() {
    if (state.game === null) return
    previewActive = true
    const symbols = { ...draftSymbols }
    board.render({ animate: false, symbols, status: false })
    renderStats({ elements, stats: state.stats, settings: { opponent: state.settings.opponent, symbols } })
    renderHistory({ elements, dom, history: state.history, settings: { symbols } })
  }

  function handleSettingsDone() {
    state.settings = readSettingsForm()
    previewActive = false
    applySettings()
    elements.settingsDialog.close()
    saveNow()
  }

  function revertPreview() {
    if (!previewActive) return
    previewActive = false
    applySettings()
  }

  function closeSettings() {
    revertPreview()
    elements.settingsDialog.close()
  }

  function openSettings() {
    previewActive = false
    draftSymbols = { ...state.settings.symbols }
    renderSettings({ elements, settings: state.settings })
    elements.settingsOpen.focus()
    elements.settingsDialog.showModal()
  }

  function openDefaults() {
    elements.defaultsDialog.returnValue = ''
    elements.settingsReset.focus()
    elements.defaultsDialog.showModal()
  }

  function handleDefaultsClose() {
    if (elements.defaultsDialog.returnValue !== 'confirm') return
    const cleared = storage.clear()
    previewActive = false
    state.settings = structuredClone(CONFIG.defaultSettings)
    state.stats = structuredClone(CONFIG.initialStats)
    state.history = []
    renderSettings({ elements, settings: state.settings })
    applySettings()
    elements.settingsDialog.close()
    updateStorageHint(cleared)
    newGame()
  }

  function syncSymbolGroups() {
    renderSettings({
      elements,
      settings: { ...readSettingsForm(), symbols: { ...draftSymbols } },
    })
    previewSymbols()
  }

  /**
   * @param {'p1' | 'p2'} slot
   * @param {string} picked
   */
  function swapSymbols(slot, picked) {
    const other = slot === 'p1' ? 'p2' : 'p1'
    if (picked === draftSymbols[other]) draftSymbols[other] = draftSymbols[slot]
    draftSymbols[slot] = picked
    syncSymbolGroups()
  }

  /**
   * @param {DomElement} dialog
   * @param {() => void} [beforeClose]
   */
  function bindBackdropClose(dialog, beforeClose) {
    /** @param {MouseEvent} event */
    function onBackdropClick(event) {
      if (event.target !== dialog.element) return
      const box = dialog.rect()
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom
      if (inside) return
      beforeClose?.()
      dialog.close()
    }
    dialog.on('click', onBackdropClick)
  }

  function openInfo() {
    elements.infoOpen.focus()
    elements.infoDialog.showModal()
  }

  function bindDialogs() {
    elements.infoOpen.on('click', openInfo)
    elements.infoClose.on('click', () => elements.infoDialog.close())
    elements.infoDismiss.on('click', () => elements.infoDialog.close())
    elements.settingsOpen.on('click', openSettings)
    elements.settingsCancel.on('click', closeSettings)
    elements.settingsClose.on('click', handleSettingsDone)
    elements.settingsReset.on('click', openDefaults)
    elements.settingsDialog.on('cancel', revertPreview)
    elements.settingsDialog.on('close', revertPreview)
    bindBackdropClose(elements.settingsDialog, revertPreview)
    bindBackdropClose(elements.infoDialog)
    bindBackdropClose(elements.defaultsDialog)
    elements.defaultsDismiss.on('click', () => elements.defaultsDialog.close('cancel'))
    elements.defaultsCancel.on('click', () => elements.defaultsDialog.close('cancel'))
    elements.defaultsConfirm.on('click', () => elements.defaultsDialog.close('confirm'))
    elements.defaultsDialog.on('close', handleDefaultsClose)
  }

  function bindSettingsForm() {
    dom.delegate(elements.settings, 'input[name="symbol-p1"], input[name="symbol-p2"]', 'change', (event, input) => {
      swapSymbols(input.attr.get('name') === 'symbol-p1' ? 'p1' : 'p2', input.value)
    })
    dom.delegate(elements.settings, 'input[name="theme"]', 'change', previewTheme)
    dom.delegate(elements.settings, 'input[type="color"]', 'input', previewColors)
  }

  function bindRestart() {
    elements.restart.on('click', newGame)
  }

  function bindUndo() {
    elements.undo.on('click', undo)
  }

  function bindEvents() {
    bindDialogs()
    bindSettingsForm()
    board.bind()
    bindRestart()
    bindUndo()
  }

  function start() {
    const { data, persistent, infoSeen } = storage.load()
    const symbols = normalizeSymbols(catalog, data.settings.symbols)

    state.settings = { ...data.settings, symbols }
    state.stats = data.stats
    state.history = data.history

    applyTheme(elements.root, state.settings.theme)
    applyColors(elements.app, state.settings.colors)
    renderSettings({ elements, settings: state.settings })
    renderStats({ elements, stats: state.stats, settings: state.settings })
    renderHistory({ elements, dom, history: state.history, settings: state.settings })
    updateStorageHint(persistent)

    bindEvents()
    newGame()
    if (!infoSeen) {
      elements.infoDialog.showModal()
      storage.markInfoSeen()
    }
  }

  return { start }
}
