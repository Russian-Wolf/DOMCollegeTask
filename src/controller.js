import { CONFIG } from './config.js'
import { Game, resolveFirstPlayer } from './core/Game.js'
import { applyColors, applyTheme, renderBoard, renderStatus } from './ui/render.js'

/** @typedef {import('./config.js').DefaultSettings} Settings */
/** @typedef {ReturnType<typeof import('./ui/elements.js').getElements>} Elements */
/** @typedef {import('./ui/symbols.js').CatalogEntry} CatalogEntry */
/** @typedef {{ opponent: Settings['opponent'], difficulty: Settings['difficulty'], gameId: number }} Match */
/** @typedef {{ mode: 'game' | 'replay', replay: null }} View */

/**
 * @param {{ elements: Elements, catalog: CatalogEntry[] }} options
 * @returns {{ start: () => void }}
 */
export function createController({ elements, catalog }) {
  /** @type {Settings} */
  let settings = { ...CONFIG.defaultSettings }
  /** @type {Game | null} */
  let game = null
  /** @type {Match | null} */
  let match = null
  /** @type {View} */
  let view = { mode: 'game', replay: null }
  let gameId = 0

  // TBD, stubs for now
  /* eslint-disable no-unused-vars */
  let resultRecorded = false
  /** @type {number | null} */
  let botTimer = null

  function scheduleBot() {}

  function cancelBot() {}
  /* eslint-enable no-unused-vars */

  function newGame() {
    const firstPlayer = resolveFirstPlayer(settings.firstPlayer)
    match = { opponent: settings.opponent, difficulty: settings.difficulty, gameId: ++gameId }
    game = new Game({ firstPlayer })
    view = { mode: 'game', replay: null }
    elements.app.data.add('view', 'game')
    resultRecorded = false
    renderBoard({ elements, catalog, game, settings, canUndo: false, busy: false, viewMode: view.mode })
    renderStatus({ elements, game, match, viewMode: view.mode })
  }

  function bindEvents() {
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

  function start() {
    applyTheme(elements.root, settings.theme)
    applyColors(elements.app, settings.colors)
    bindEvents()
    newGame()
    elements.cells[0].focus()
    elements.infoDialog.showModal()
  }

  return { start }
}
