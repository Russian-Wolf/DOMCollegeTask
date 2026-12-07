# DOMCollegeTask Tic-Tac-Toe

**Student's project that demonstrates frontend and native JS DOM knowledge.**

A tic-tac-toe game built with plain HTML, CSS and JavaScript - ES modules, native DOM, no framework, no build step, no backend.

**Play it:** [Tic-Tac-Toe](https://russian-wolf.github.io/DOMCollegeTask/)

## Status

**v1 is the current state of the project.** The 3x3 game is playable end to end, the settings, statistics and history surfaces are live, and settings, statistics and history are saved in the browser.

### In v1

- **3x3 board** with X and O by default, drawn from an SVG sprite. A hovered or focused empty cell previews the symbol and colour of the player whose turn it is.
- **Two players on one device:** turns alternate, the status line follows the turn, a win draws the line and dims the board, a full board is a tie, and **Play again** starts a fresh game.
- **Undo:** removes the last move; unavailable when the game has finished or there is nothing to undo.
- **Settings dialog** (gear in the Game panel header): first move, theme (auto/light/dark), one of eight symbols per player, and both player colours. Theme, symbols and colours preview immediately; **Done** keeps them, while X, an outside click or Escape discards the preview. Picking the same symbol for both players swaps them.
- **Match settings freeze at game start:** first move and opponent apply from the next game; appearance applies on **Done**.
- **Reset to defaults:** clears settings, statistics and history from this browser and starts a fresh default game, after a confirmation dialog.
- **Statistics:** per-player win rates, meters, and the total number of games and ties.
- **History:** the last 10 finished games, newest first, with result, opponent and difficulty. Rows are rendered but disabled until replay lands.
- **Persistence:** settings, statistics and history survive reloads in `localStorage` under `domcollege.ttt.v1`; the live game is intentionally not saved. A notice appears when the browser blocks storage.
- **Rules dialog:** opens on the first visit only, and from **Rules & info** in the footer at any time. Its flag is separate from saved data, so resetting does not bring it back.
- **Keyboard and screen-reader friendly:** cells are buttons with position labels, Enter and Space place a mark, status is a polite live region, and focus returns from every dialog.
- **Visual mirror line** under the board repeating the position of the hovered or focused cell.
- **Responsive and theme-aware:** 320 px to 4K; light/dark follow the operating system; reduced motion is honoured; without JavaScript the static board and a notice are still shown.
- No console errors, no tracking, nothing leaves the browser.

### Not in v1 (planned next)

1. **Bot opponent** - all five difficulties, from "tries to lose" to "impossible", with a thinking delay. The opponent and difficulty controls are visible but disabled.
2. **Replay** - step, back, play, next and exit over the stored last 10 games, with a warning when starting one mid-game. The controls are hidden in v1; history rows are visible but disabled.
3. **Polish** - a further accessibility pass.

## Future plans

- **Variable boards** - a larger finite board with a configurable win length.
- **Infinite field** - a grow-only board with virtualised rendering.
- **Bot for large boards** - candidate generation near placed stones and depth limits.

Not on the roadmap: recursive tic-tac-toe, leaderboards, accounts and real multiplayer; those would need a backend, a database and anti-cheat.

## Design notes

- Status, win text, history, statistics, first-move choices and look/symbol labels use **roles**, never symbol names: `Player 1` / `Player 2` in PvP, and `Player` / `Bot` for bot games, with `p1` / `p2` as the internal slots.
- Symbols are display only; statistics rows show role text plus the current symbol.
- **One-way rendering:** the DOM is never the source of truth; state changes render, and a single controller owns every listener.
- CSS owns appearance, keyed off `data-*` hooks and native state; no class-name hooks, no `innerHTML` for data.
- Appearance applies on **Done**; match settings freeze when a game starts.
- Saved data is validated field by field, an unreadable blob is reported and replaced with defaults, and a write is verified by a read-back.

## AI usage disclosure

AI was used as an assistant under my direction:

- **AI-assisted:** HTML/CSS, documentation (including this README), environment setup, local tests, and drafts of specific implementation JS portions.
- **My work:** the design, requirements, JS review, corrections, and final approval.

HTML/CSS was AI-generated and accepted with limited review; JS drafts were read, tested, and edited before approval. I remain responsible for the final result.

## Stack

- HTML
- CSS
- JavaScript (vanilla DOM, ES modules; no DOM libraries)
- `localStorage` for persistence
- GitHub Pages: root `index.html`, relative paths, no build step

## Running it locally

Serve the **project root** and open `/`:

- VS Code Live Server: right-click the root `index.html` and choose *Open with Live Server*.
- Or `npx serve .` in the project root and open the printed URL.

Opening `index.html` straight from the filesystem does not work: ES modules are blocked under `file://`.
