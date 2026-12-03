# DOMCollegeTask Tic-Tac-Toe

**Student's project that demonstrates frontend & native JS DOM knowledge.**

A tic-tac-toe game built with plain HTML, CSS and JavaScript — ES modules, native DOM, no framework, no build step, no backend.

**Deployment page:** [Tic Tac Toe](https://russian-wolf.github.io/DOMCollegeTask/)

## Status

### Working now (deployed)

- **3×3 board** with default X and O, rendered from a sprite; the preview under the pointer or keyboard focus uses the current player's symbol and colour.
- **Two players on one device:** turns alternate, status follows the turn, a win draws the line and dims the board, a full board is a tie, **Play again** starts a fresh game.
- **How to play** dialog over the first game on every load, and from **Rules & info** in the footer; it never starts or resets a game.
- **Keyboard and screen-reader friendly:** cells are buttons with position labels, Enter and Space place a mark, status is a polite live region, focus returns from every dialog.
- **Visual mirror line** under the board repeating the hovered/focused cell's position.
- **Responsive:** 320 px to 4K; light/dark follow the operating system; reduced-motion preference is honoured; without JavaScript the static board and a notice are still shown.
- No console errors; no storage, no tracking, nothing leaves the browser.

### In progress (rest of v1)

The MVP is playable; the remaining v1 features are planned but **not implemented yet**, and the Settings dialog is currently a placeholder: its controls do not do anything until settings are wired.

- Undo (rewinds to the start of your last turn; against the bot it also removes the reply).
- Settings, statistics and history panels, and saving to `localStorage`.
- Bot ladder: tries to lose, easy, medium, hard, impossible — with a thinking delay.
- Step-through replay of the last 10 games, with a reset warning when starting one mid-game.
- `localStorage` persistence under `domcollege.ttt.v1`, plus a visible hint when storage is unavailable.
- Accessibility and polish pass, then the v1 release.

## Planned after v1

1. **Variable / infinite board** — a larger or unbounded board needing more marks in a row.
2. **Recursive tic-tac-toe** — choosing a cell starts a sub-game that claims it.
3. Leaderboards, log-in and real multiplayer would need a backend, a database and anti-cheat; out of scope.

## Design notes

- Status, win text, history, statistics, first-move choices and look/symbol labels use **roles**, never symbol names: `Player 1` / `Player 2` in PvP, `Player` / `Bot` against the bot, in both cases internally the slots `p1` / `p2`.
- Symbols are display only; statistics rows show role text plus the current symbol.
- **One-way rendering:** the DOM is never the source of truth; state changes render, and a single controller owns every listener.
- CSS owns appearance, keyed off `data-*` hooks and native state; no class-name hooks, no `innerHTML` for data.
- Appearance will apply when you choose **Done**; match settings apply from the next game.

## AI usage disclosure

AI was used as an assistant under my direction:

- **AI-assisted:** HTML/CSS, documentation (including this README), environment setup, local tests, and drafts of specific implementation JS portions.
- **My work:** the design, requirements, JS review, corrections, and final approval.

HTML/CSS was AI-generated and accepted with limited review; JS drafts were read, tested, and edited before approval. I remain responsible for the final result.

## Stack

- HTML
- CSS
- JavaScript (vanilla DOM, ES modules; no DOM libraries)
- `localStorage` for persistence (planned)
- GitHub Pages: root `index.html`, relative paths, no build step

## Running it locally

Serve the **project root** and open `/`:

- VS Code Live Server: right-click the root `index.html` → *Open with Live Server*.
- Or `npx serve .` in the project root and open the printed URL.

Opening `index.html` straight from the filesystem does not work: ES modules are blocked under `file://`.
