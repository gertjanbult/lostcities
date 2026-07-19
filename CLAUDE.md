# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An offline PWA scoreboard for the card game Lost Cities (fixed: 2 players, 3 rounds,
5 expeditions in the order blauw/paars/rood/groen/geel). Vanilla HTML/CSS/JS served
statically from the repo root on GitHub Pages. **No build step, no dependencies, no
bundler** — every file is loaded directly by the browser. UI copy and code comments
are in Dutch.

## Hard constraints (do not break these)

- **No dependencies / no build.** Anything added must be a plain file the browser can
  load as-is. Don't introduce npm, a bundler, a framework, or a transpile step.
- **This environment has no Node/npm/Deno.** Tests run headless through macOS
  JavaScriptCore via `osascript -l JavaScript`. Code that must run in tests therefore
  cannot use `require`/`module`/Node APIs, and is written in ES5 style (`var`,
  `function`) for JXA compatibility.
- **`score.js` must stay pure** — no DOM access at all. It runs identically in the
  browser and in JXA. All scoring rules live here.
- **In `app.js`, all DOM/rendering/event code sits behind `if (typeof document !==
  'undefined')`.** The pure state helpers are declared above that guard and attached to
  `window`. This split is exactly what lets `run-app-tests.sh` load `app.js` headless
  (where `document` is undefined) without touching the DOM.

## Commands

```bash
# Run the headless test suites (macOS JavaScriptCore, no Node needed)
./run-score-tests.sh   # pure scoring functions (SCORE_TESTS)
./run-app-tests.sh     # pure game-state helpers (APP_TESTS)

# Run the app (service workers need http(s)://, not file://)
python3 -m http.server 8000   # then open http://localhost:8000/

# Same score assertions, in a real browser
open score.test.html
```

There is no single-test filter — each `*.assertions.js` is a flat array of cases and
the runner executes all of them. To iterate on one case, temporarily narrow the array
or add a focused case.

## Testing model (how the pieces connect)

Tests are defined once and consumed two ways:

- `score.assertions.js` defines a global `SCORE_TESTS` array; `app.assertions.js`
  defines `APP_TESTS`. Each entry is `{ name, actual: () => value, expected }`.
- `run-score-tests.sh` / `run-app-tests.sh` concatenate the source + assertions into
  one `osascript` invocation, iterate the array with strict `===`, print PASS/FAIL, and
  `exit 1` on any failure. `run-app-tests.sh` first shims `window`/`document`/
  `localStorage` so the DOM block is skipped and the `window`-exported helpers resolve
  as globals; `localStorage` is undefined there, so `loadState`/`saveState`
  short-circuit — **headless tests cannot exercise persistence**, only the pure helpers.
- `score.test.html` loads the same `score.js` + `score.assertions.js` and renders the
  identical `SCORE_TESTS` in a browser.

**To add a test:** append a case to the relevant `*.assertions.js` array. It is then
picked up by both the `.sh` runner and (for scoring) the browser page automatically.

## Architecture

- `score.js` — pure scoring. `expeditionScore(cards, wagers)` and
  `roundTotal(expeditions)`, plus the `EXPEDITIONS` order constant. Exported via a
  `typeof module`-guarded `module.exports` (a no-op under JXA/browser).
- `app.js` — everything else. Pure state helpers (`createEmptyGame`, `toggleCard`,
  `cycleWager`, `closeRound`, `gameTotals`, `isGameOver`, `winnerIndex`, `isValidGame`,
  `loadState`, `saveState`) are attached to `window`; the DOM layer below the guard
  renders round tabs, per-player expedition rows, live scores, endgame, and history,
  and registers the service worker.
- `index.html` + `style.css` — single page. The element **ids in `index.html` are a
  contract `app.js` depends on** (`player-0-name`, `player-1-name`, `standings`,
  `round-tabs`, `board`, `close-round`, `endgame`, `.endgame-title`, `new-game`,
  `show-history`, `history`); renaming one without updating the other breaks the app.
- `sw.js` — cache-first service worker. `ASSETS` must list the real runtime files
  (test files excluded). See release discipline below.
- `manifest.webmanifest`, `icons/` — PWA install metadata; icon `src` paths must resolve.

### State & persistence

Single `localStorage` key `lostcities-v1`, holding `{ players, currentGame, history }`,
autosaved (`persist()` → `saveState`) after every mutation. On load, `loadState`
recovers from corruption: unparseable JSON → clean fallback; valid JSON with a
bad-shaped `currentGame` → `isValidGame` rejects it and a fresh game starts while
`players` and `history` are preserved. A closed round can never be reopened — `closeRound`
only ever sets `closed = true`, and `toggleCard`/`cycleWager` early-return on closed rounds.

## Release / deploy discipline

Hosted via GitHub Pages from `main` at repo root → `https://<user>.github.io/lostcities/`.
**On every release, bump `CACHE_VERSION` in `sw.js`** (e.g. `lostcities-cache-v1` →
`v2`), otherwise the service worker keeps serving the old cached assets. If you add or
rename a runtime asset, update the `ASSETS` list in `sw.js` too.
