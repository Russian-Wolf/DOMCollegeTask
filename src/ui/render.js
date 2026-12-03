import { CONFIG } from '../config.js'
import { symbolHref, symbolName } from './symbols.js'

/** @typedef {import('../dom/Dom.js').DomElement} DomElement */
/** @typedef {import('./symbols.js').CatalogEntry} CatalogEntry */
/** @typedef {import('./elements.js').BoardMode} BoardMode */
/** @typedef {import('../core/Game.js').Game} Game */
/** @typedef {import('../core/Game.js').Cell} Cell */
/** @typedef {import('../core/Game.js').Point} Point */
/** @typedef {import('../core/Game.js').player} player */

/** @typedef {{ symbols: { p1: string, p2: string } }} RenderSettings */
/** @typedef {{ opponent: 'human' | 'bot' }} RenderMatch */
/** @typedef {'game' | 'replay'} ViewMode */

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
 * @property {ViewMode} viewMode
 * @property {boolean} [animate]
 */

/**
 * @typedef {object} RenderStatusOptions
 * @property {RenderElements} elements
 * @property {Game} game
 * @property {RenderMatch} match
 * @property {ViewMode} viewMode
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
  segment
    .attr.add('x1', `${origin.x}%`)
    .attr.add('y1', `${origin.y}%`)
    .attr.add('x2', `${end.x}%`)
    .attr.add('y2', `${end.y}%`)
    .attr.add('pathLength', '1')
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
  if (game.winner === null) board.data.remove('winner')
  else board.data.add('winner', game.winner)

  const blocked = game.finished || Boolean(busy) || viewMode === 'replay'

  elements.cells.forEach((cell, index) => {
    const point = pointOfIndex(index, grid)
    const occupant = game.cellAt(point)?.player ?? 'empty'
    cell.data.add('occupant', occupant)

    const won = game.winLines?.some(line => line.some(entry => entry.x === point.x && entry.y === point.y)) ?? false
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
}

/**
 * @param {RenderStatusOptions} options
 */
export function renderStatus(options) {
  const { elements, game, match, viewMode } = options
  if (viewMode === 'replay') return

  /** @param {player} slot */
  const roleName = slot => CONFIG.roleNames[match.opponent][slot]

  let text
  /** @type {player | 'tie'} */
  let tone

  if (game.finished) {
    if (game.winner !== null) {
      text = `${roleName(game.winner)} wins!`
      tone = game.winner
    }
    else {
      text = 'It\'s a tie!'
      tone = 'tie'
    }
  }
  else if (match.opponent === 'bot' && game.turn === 'p2') {
    text = 'Bot is thinking…'
    tone = 'p2'
  }
  else {
    text = `${roleName(game.turn)}'s turn`
    tone = game.turn
  }

  elements.status.text = text
  elements.status.data.add('tone', tone)
}
