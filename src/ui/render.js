import { CONFIG } from '../config.js'
import { getCountStr } from '../helpers/useful.js'
import { createIcon, symbolHref, symbolName } from './symbols.js'

/** @typedef {import('../dom/Dom.js').DomElement} DomElement */
/** @typedef {import('../dom/Dom.js').Dom} Dom */
/** @typedef {import('./symbols.js').CatalogEntry} CatalogEntry */
/** @typedef {import('./elements.js').BoardMode} BoardMode */
/** @typedef {import('../core/Game.js').Game} Game */
/** @typedef {import('../core/Game.js').Cell} Cell */
/** @typedef {import('../core/Game.js').Point} Point */
/** @typedef {import('../core/Game.js').player} player */
/** @typedef {import('../config.js').DefaultSettings} Settings */
/** @typedef {import('../storage.js').opponent} opponent */
/** @typedef {import('../storage.js').result} result */
/** @typedef {import('../storage.js').Stats} Stats */
/** @typedef {import('../storage.js').HistoryEntry} HistoryEntry */
/** @typedef {{ opponent: opponent, symbols: { p1: string, p2: string } }} PanelSettings */
/** @typedef {{ symbols: { p1: string, p2: string } }} RenderSettings */
/** @typedef {{ opponent: opponent }} RenderMatch */
/** @typedef {'game' | 'replay'} viewMode */

/**
 * Registry fields render uses.
 * @typedef {object} RenderElements
 * @property {BoardMode} boardMode
 * @property {DomElement} app
 * @property {DomElement} board
 * @property {DomElement[]} cells
 * @property {DomElement} winLine
 * @property {DomElement} status
 * @property {DomElement} undo
 * @property {DomElement} restart
 */

/**
 * @typedef {object} PanelElements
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
 */

/**
 * @typedef {object} FormElements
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
 */

/** @typedef {{ x: number, y: number }} PercentPoint */
/** @typedef {{ rows: number, cols: number }} Grid */

/**
 * @typedef {object} RenderBoardOptions
 * @property {RenderElements} elements
 * @property {CatalogEntry[]} catalog
 * @property {Game} game
 * @property {RenderSettings} settings
 * @property {boolean} canUndo
 * @property {boolean} busy
 * @property {viewMode} viewMode
 * @property {boolean} [animate]
 */

/**
 * @typedef {object} RenderStatusOptions
 * @property {RenderElements} elements
 * @property {Game} game
 * @property {RenderMatch} match
 * @property {viewMode} viewMode
 */

/**
 * @typedef {object} RenderStatsOptions
 * @property {PanelElements} elements
 * @property {Stats} stats
 * @property {PanelSettings} settings
 */

/**
 * @typedef {object} RenderHistoryOptions
 * @property {PanelElements} elements
 * @property {Dom} dom
 * @property {HistoryEntry[]} history
 * @property {RenderSettings} settings
 * @property {boolean} [resetScroll]
 */

/**
 * @typedef {object} RenderSettingsOptions
 * @property {FormElements} elements
 * @property {Settings} settings
 */

/**
 * Conversion of indexes to coordinates.
 * Coordinates are from Game and geometric convention:
 * x grows right
 * y grows up
 * 0,0 point is bottom left
 * Indexes are top-left 0 and bottom-right - last index.
 * Increases by row first, upper row 0 for 3x3: 0, 1, 2
 * @param {number} index
 * @param {Grid} grid
 * @returns {Point}
 */
export function pointOfIndex(index, grid) {
  return { x: index % grid.cols, y: grid.rows - 1 - Math.floor(index / grid.cols) }
}

/**
 * Reverse of the above function.
 * @param {Point} point
 * @param {Grid} grid
 * @returns {number}
 */
export function indexOfPoint(point, grid) {
  return (grid.rows - 1 - point.y) * grid.cols + point.x
}

/**
 * @param {DomElement} rootEl
 * @param {'auto' | 'light' | 'dark'} theme
 */
export function applyTheme(rootEl, theme) {
  rootEl.data.add('theme', theme)

  for (const meta of rootEl.qsa('meta[name="theme-color"]')) {
    const dark = (meta.attr.get('media') ?? '').includes('dark')
    meta.attr.add('content', theme === 'auto'
      ? (dark ? CONFIG.themeColor.dark : CONFIG.themeColor.light)
      : CONFIG.themeColor[theme])
  }
}

/**
 * @param {DomElement} appEl
 * @param {{ p1: string, p2: string }} colors
 */
export function applyColors(appEl, colors) {
  appEl.style.add('--p1', colors.p1).style.add('--p2', colors.p2)
}

/**
 * @param {number} value
 * @returns {number}
 */
function roundPercent(value) {
  return Math.round(value * 1000) / 1000
}

/**
 * @param {DomElement} cell
 * @param {DOMRect} boardBox
 * @returns {PercentPoint}
 */
function cellCentre(cell, boardBox) {
  const box = cell.rect()
  return {
    x: roundPercent((box.left + box.width / 2 - boardBox.left) / boardBox.width * 100),
    y: roundPercent((box.top + box.height / 2 - boardBox.top) / boardBox.height * 100),
  }
}

/**
 * @param {Point} a
 * @param {Point} b
 * @returns {boolean}
 */
function samePoint(a, b) {
  return a.x === b.x && a.y === b.y
}

/**
 * @param {DomElement} segment
 * @param {PercentPoint} origin
 * @param {PercentPoint} end
 */
function setSegment(segment, origin, end) {
  segment.attr.append({
    x1: `${origin.x}%`,
    y1: `${origin.y}%`,
    x2: `${end.x}%`,
    y2: `${end.y}%`,
    pathLength: '1',
  })
}

/**
 * @param {RenderElements} elements
 * @param {Game} game
 * @param {Grid} grid
 */
function renderWinLine(elements, game, grid) {
  elements.board.qsa('.board__win-line:not(#win-line)').forEach(overlay => overlay.remove())

  if (game.winLines === null) return
  const win = game.moves.at(-1)
  if (win === undefined) return

  const boardBox = elements.board.rect()
  if (boardBox.width === 0 || boardBox.height === 0) return

  const cells = elements.cells
  const originCell = cells[indexOfPoint(win, grid)]
  if (originCell === undefined) return
  const origin = cellCentre(originCell, boardBox)

  for (const line of game.winLines) {
    const first = cells[indexOfPoint(line[0], grid)]
    const last = cells[indexOfPoint(line[line.length - 1], grid)]
    if (first === undefined || last === undefined) continue

    const overlay = elements.winLine.clone()
    overlay.attr.remove('id')
    const segments = overlay.qsa('line')
    if (segments.length !== 2) continue

    const [toFirst, toLast] = segments
    if (samePoint(win, line[0])) toFirst.remove()
    else setSegment(toFirst, origin, cellCentre(first, boardBox))

    if (samePoint(win, line[line.length - 1])) toLast.remove()
    else setSegment(toLast, origin, cellCentre(last, boardBox))

    elements.board.append(overlay)
  }
}

/**
 * @param {RenderBoardOptions} options
 */
export function renderBoard(options) {
  const { elements, catalog, game, settings, canUndo, busy, viewMode, animate = true } = options
  const grid = elements.boardMode
  if (!grid.finite) return // dynamic fields need a coordinate-to-screen mapping: TBD

  const board = elements.board
  board.data.add('turn', game.turn)
  board.data.toggle('finished', game.finished)
  board.data.toggle('busy', Boolean(busy))
  board.data.toggle('instant', !animate)
  board.data.toggle('instantPreview', !animate)
  if (game.winner === null) board.data.remove('winner')
  else board.data.add('winner', game.winner)

  const blocked = game.finished || Boolean(busy) || viewMode === 'replay'

  elements.cells.forEach((cell, index) => {
    const point = pointOfIndex(index, grid)
    const occupant = game.cellAt(point)?.player ?? 'empty'
    cell.data.add('occupant', occupant)

    const won = game.winLines?.some(line => line.some(entry => samePoint(entry, point))) ?? false
    cell.data.toggle('win', won)

    if (occupant !== 'empty' || blocked) cell.attr.add('aria-disabled', 'true')
    else cell.attr.remove('aria-disabled')

    const row = grid.rows - point.y
    const column = point.x + 1
    const position = `Row ${row}, column ${column}`
    const symbolId = settings.symbols[occupant === 'empty' ? game.turn : occupant]
    const symbolText = occupant === 'empty' ? '' : `${symbolName(catalog, symbolId)}, `
    cell.attr.add('aria-label', `${symbolText}${position}`)
    cell.data.add('position', `${symbolText}Row: ${row} | Column: ${column}`)

    const use = cell.qs('use')
    if (use !== null) use.attr.add('href', symbolHref(symbolId))
  })

  renderWinLine(elements, game, grid)

  elements.restart.hidden = !game.finished || viewMode === 'replay'
  elements.undo.disabled = !canUndo

  if (!animate) {
    // Forces styles to compute right away.
    board.rect()
    board.data.remove('instantPreview')
  }
}

/**
 * @param {opponent} opponent
 * @param {player} slot
 * @returns {string}
 */
function roleName(opponent, slot) {
  return CONFIG.roleNames[opponent][slot]
}

/**
 * @param {RenderStatusOptions} options
 */
export function renderStatus(options) {
  const { elements, game, match, viewMode } = options
  if (viewMode === 'replay') return

  let text
  /** @type {player | 'tie'} */
  let tone

  if (game.finished) {
    if (game.winner !== null) {
      text = `${roleName(match.opponent, game.winner)} wins!`
      tone = game.winner
    }
    else {
      text = 'It\'s a tie!'
      tone = 'tie'
    }
  }
  else if (match.opponent === 'bot' && game.turn === 'p2') {
    text = 'Bot is thinking...'
    tone = 'p2'
  }
  else {
    text = `${roleName(match.opponent, game.turn)}'s turn`
    tone = game.turn
  }

  elements.status.text = text
  elements.status.data.add('tone', tone)
}

/**
 * @param {opponent} opponent
 * @param {result} result
 * @returns {string}
 */
export function resultText(opponent, result) {
  if (result === 'tie') return 'Tie'
  return `${roleName(opponent, result)} wins`
}

/**
 * @param {Stats} stats
 * @param {player} slot
 * @returns {number | null} Whole percentage, 0..100, or null before the first game.
 */
function winRate(stats, slot) {
  return stats.total === 0 ? null : Math.round(stats.wins[slot] / stats.total * 100)
}

/**
 * @param {HistoryEntry} entry
 * @returns {string}
 */
function historyMeta(entry) {
  if (entry.opponent === 'human') return 'Two players'
  const label = CONFIG.botDifficultyMap[entry.difficulty ?? 'medium'].label
  return `vs ${roleName(entry.opponent, 'p2')} · ${label}`
}

/**
 * @param {DomElement[]} inputs
 * @param {string} value
 */
function setChecked(inputs, value) {
  for (const input of inputs) input.checked = input.value === value
}

/**
 * @param {DomElement} label
 * @param {string} symbolId
 */
function setLabelIcon(label, symbolId) {
  const use = label.qs('use')
  if (use !== null) use.attr.add('href', symbolHref(symbolId))
}

/**
 * @param {RenderStatsOptions} options
 */
export function renderStats(options) {
  const { elements, stats, settings } = options

  elements.p1Name.text = roleName(settings.opponent, 'p1')
  elements.p2Name.text = roleName(settings.opponent, 'p2')
  setLabelIcon(elements.p1Label, settings.symbols.p1)
  setLabelIcon(elements.p2Label, settings.symbols.p2)

  const p1Rate = winRate(stats, 'p1')
  const p2Rate = winRate(stats, 'p2')
  const rateText = rate => (rate === null ? 'N/A' : `${rate}%`)
  elements.p1Winrate.text = rateText(p1Rate)
  elements.p2Winrate.text = rateText(p2Rate)
  elements.p1Meter.style.add('--value', p1Rate ?? 0)
  elements.p2Meter.style.add('--value', p2Rate ?? 0)

  if (stats.total === 0) {
    elements.statsMeta.text = 'No games yet.'
    return
  }
  const games = getCountStr(stats, 'game', 'games', s => s.total)
  const ties = getCountStr(stats, 'tie', 'ties', s => s.ties)
  elements.statsMeta.text = `${games} · ${ties}`
}

/**
 * @param {RenderHistoryOptions} options
 */
export function renderHistory(options) {
  const { elements, dom, history, settings, resetScroll = false } = options

  if (history.length === 0) {
    const empty = dom.createElement('li')
    empty.data.add('empty')
    empty.text = 'No games yet.'
    elements.history.replace(empty)
  }
  else {
    const rows = history.map((entry, index) => {
      const row = dom.createElement('li')
      const button = dom.createElement('button')
      button.attr.add('type', 'button')
      button.data.append({ result: entry.result, index })

      if (entry.result !== 'tie') button.append(createIcon(dom, settings.symbols[entry.result]))

      const content = dom.createElement('span')
      const title = dom.createElement('span')
      title.text = resultText(entry.opponent, entry.result)
      const meta = dom.createElement('small')
      meta.text = historyMeta(entry)
      content.append(title, meta)

      button.append(content)
      // Replay ships in 21; every row stays visibly unavailable until then.
      button.disabled = true
      row.append(button)
      return row
    })

    elements.history.replace(...rows)
  }

  if (resetScroll) elements.history.element.scrollTop = 0
}

/**
 * @param {RenderSettingsOptions} options
 */
export function renderSettings(options) {
  const { elements, settings } = options

  setChecked(elements.firstPlayerInputs, settings.firstPlayer)
  setChecked(elements.opponentInputs, settings.opponent)
  setChecked(elements.themeInputs, settings.theme)
  setChecked(elements.symbolP1Inputs, settings.symbols.p1)
  setChecked(elements.symbolP2Inputs, settings.symbols.p2)

  elements.difficulty.value = settings.difficulty
  elements.difficulty.disabled = settings.opponent !== 'bot'
  elements.colorP1.value = settings.colors.p1
  elements.colorP2.value = settings.colors.p2

  const p1Name = roleName(settings.opponent, 'p1')
  const p2Name = roleName(settings.opponent, 'p2')
  elements.firstP1Label.text = p1Name
  elements.firstP2Label.text = p2Name
  elements.lookP1Label.text = p1Name
  elements.lookP2Label.text = p2Name
  elements.symbolP1Group.attr.add('aria-label', `${p1Name} symbol`)
  elements.symbolP2Group.attr.add('aria-label', `${p2Name} symbol`)
}
