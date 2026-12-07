import { CustomDOMError as CDE } from '../errors/CustomDOMError.js'

/** @typedef {import('../dom/Dom.js').DomElement} DomElement */

/** @typedef {{ finite: true, rows: number, cols: number } | { finite: false }} BoardMode */

/**
 * @typedef {object} Elements
 * @property {BoardMode} boardMode
 * @property {DomElement} root
 * @property {DomElement} app
 * @property {DomElement} board
 * @property {DomElement[]} cells
 * @property {DomElement} winLine
 * @property {DomElement} status
 * @property {DomElement} boardReadout
 * @property {DomElement} undo
 * @property {DomElement} restart
 * @property {DomElement} replayBar
 * @property {DomElement} replayBack
 * @property {DomElement} replayToggle
 * @property {DomElement} replayForward
 * @property {DomElement} replayExit
 * @property {DomElement} settingsOpen
 * @property {DomElement} settingsDialog
 * @property {DomElement} settingsClose
 * @property {DomElement} settingsReset
 * @property {DomElement} settingsCancel
 * @property {DomElement} settings
 * @property {DomElement[]} firstPlayerInputs
 * @property {DomElement[]} opponentInputs
 * @property {DomElement[]} themeInputs
 * @property {DomElement} difficulty
 * @property {DomElement} firstP1Label
 * @property {DomElement} firstP2Label
 * @property {DomElement} lookP1Label
 * @property {DomElement} lookP2Label
 * @property {DomElement} symbolP1Group
 * @property {DomElement} symbolP2Group
 * @property {DomElement[]} symbolP1Inputs
 * @property {DomElement[]} symbolP2Inputs
 * @property {DomElement} colorP1
 * @property {DomElement} colorP2
 * @property {DomElement} storageHint
 * @property {DomElement} p1Label
 * @property {DomElement} p1Name
 * @property {DomElement} p1Meter
 * @property {DomElement} p1Winrate
 * @property {DomElement} p2Label
 * @property {DomElement} p2Name
 * @property {DomElement} p2Meter
 * @property {DomElement} p2Winrate
 * @property {DomElement} statsMeta
 * @property {DomElement} history
 * @property {DomElement} resetDialog
 * @property {DomElement} resetMessage
 * @property {DomElement} resetCancel
 * @property {DomElement} resetConfirm
 * @property {DomElement} defaultsDialog
 * @property {DomElement} defaultsDismiss
 * @property {DomElement} defaultsCancel
 * @property {DomElement} defaultsConfirm
 * @property {DomElement} infoOpen
 * @property {DomElement} infoDialog
 * @property {DomElement} infoClose
 * @property {DomElement} infoDismiss
 * @property {DomElement} sprite
 */

/** @type {Record<string, BoardMode | undefined>} */
export const BOARD_MODES = {
  '3x3': { finite: true, rows: 3, cols: 3 },
}

/**
 * @param {import('../dom/Dom.js').Dom} dom
 * @param {{ mode?: string }} [options]
 * @returns {Elements}
 */
export function getElements(dom, { mode = '3x3' } = {}) {
  const boardMode = BOARD_MODES[mode]
  if (boardMode === undefined) {
    throw new CDE({
      reason: 'unknown-board-mode',
      field: 'mode',
      value: mode,
      expected: Object.keys(BOARD_MODES).join(' | '),
    })
  }

  const root = dom.root
  if (root === null) {
    throw new CDE({ reason: 'missing-element', field: '<html>', parent: 'document' })
  }

  /** @param {string} selector */
  const getRequired = (selector) => {
    const node = root.qs(selector)
    if (node === null) {
      throw new CDE({ reason: 'missing-element', field: selector, parent: 'document' })
    }
    return node
  }

  /**
   * @param {import('../dom/Dom.js').DomElement} scope
   * @param {string} selector
   */
  const getAllRequired = (scope, selector) => {
    const nodes = scope.qsa(selector)
    if (nodes.length === 0) {
      const id = scope.id
      throw new CDE({
        reason: 'missing-elements',
        field: selector,
        parent: id === '' ? scope.element.tagName.toLowerCase() : `#${id}`,
      })
    }
    return nodes
  }

  const app = getRequired('#app')
  const board = getRequired('#board')
  const cells = getAllRequired(board, '[data-index]')
    .sort((a, b) => Number(a.data.get('index')) - Number(b.data.get('index')))
  const winLine = getRequired('#win-line')
  const status = getRequired('#status')
  const boardReadout = getRequired('#board-readout')
  const undo = getRequired('#undo')
  const restart = getRequired('#restart')
  const replayBar = getRequired('#replay-bar')
  const replayBack = getRequired('#replay-back')
  const replayToggle = getRequired('#replay-toggle')
  const replayForward = getRequired('#replay-forward')
  const replayExit = getRequired('#replay-exit')
  const settingsOpen = getRequired('#settings-open')
  const settingsDialog = getRequired('#settings-dialog')
  const settingsClose = getRequired('#settings-close')
  const settingsReset = getRequired('#settings-reset')
  const settingsCancel = getRequired('#settings-cancel')
  const settings = getRequired('#settings')
  const firstPlayerInputs = getAllRequired(settings, 'input[name="first-player"]')
  const opponentInputs = getAllRequired(settings, 'input[name="opponent"]')
  const themeInputs = getAllRequired(settings, 'input[name="theme"]')
  const difficulty = getRequired('#difficulty')
  const firstP1Label = getRequired('#first-p1-label')
  const firstP2Label = getRequired('#first-p2-label')
  const lookP1Label = getRequired('#look-p1-label')
  const lookP2Label = getRequired('#look-p2-label')
  const symbolP1Group = getRequired('#symbol-p1-group')
  const symbolP2Group = getRequired('#symbol-p2-group')
  const symbolP1Inputs = getAllRequired(symbolP1Group, 'input[name="symbol-p1"]')
  const symbolP2Inputs = getAllRequired(symbolP2Group, 'input[name="symbol-p2"]')
  const colorP1 = getRequired('#color-p1')
  const colorP2 = getRequired('#color-p2')
  const storageHint = getRequired('#storage-hint')
  const p1Label = getRequired('#p1-label')
  const p1Name = getRequired('#p1-name')
  const p1Meter = getRequired('#p1-meter')
  const p1Winrate = getRequired('#p1-winrate')
  const p2Label = getRequired('#p2-label')
  const p2Name = getRequired('#p2-name')
  const p2Meter = getRequired('#p2-meter')
  const p2Winrate = getRequired('#p2-winrate')
  const statsMeta = getRequired('#stats-meta')
  const history = getRequired('#history')
  const resetDialog = getRequired('#reset-dialog')
  const resetMessage = getRequired('#reset-message')
  const resetCancel = getRequired('#reset-cancel')
  const resetConfirm = getRequired('#reset-confirm')
  const defaultsDialog = getRequired('#defaults-dialog')
  const defaultsDismiss = getRequired('#defaults-dismiss')
  const defaultsCancel = getRequired('#defaults-cancel')
  const defaultsConfirm = getRequired('#defaults-confirm')
  const infoOpen = getRequired('#info-open')
  const infoDialog = getRequired('#info-dialog')
  const infoClose = getRequired('#info-close')
  const infoDismiss = getRequired('#info-dismiss')
  const sprite = getRequired('#sprite')

  if (boardMode.finite && cells.length !== boardMode.rows * boardMode.cols) {
    throw new CDE({
      reason: 'invalid-cell-count',
      field: 'cells',
      parent: '#board',
      value: cells.length,
      expected: boardMode.rows * boardMode.cols,
    })
  }

  return {
    boardMode,
    root, app, board, cells, winLine, status, boardReadout, undo, restart,
    replayBar, replayBack, replayToggle, replayForward, replayExit,
    settingsOpen, settingsDialog, settingsClose, settingsReset, settingsCancel,
    settings, firstPlayerInputs, opponentInputs, themeInputs, difficulty,
    firstP1Label, firstP2Label, lookP1Label, lookP2Label,
    symbolP1Group, symbolP2Group, symbolP1Inputs, symbolP2Inputs,
    colorP1, colorP2, storageHint,
    p1Label, p1Name, p1Meter, p1Winrate,
    p2Label, p2Name, p2Meter, p2Winrate,
    statsMeta, history,
    resetDialog, resetMessage, resetCancel, resetConfirm,
    defaultsDialog, defaultsDismiss, defaultsCancel, defaultsConfirm,
    infoOpen, infoDialog, infoClose, infoDismiss,
    sprite,
  }
}
