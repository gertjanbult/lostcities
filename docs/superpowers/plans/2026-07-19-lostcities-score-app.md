# Lost Cities score-app Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Een offline-werkende PWA die de score bijhoudt voor een potje Lost Cities (2 spelers, 3 rondes), te installeren op een iPhone via Safari zonder App Store.

**Architecture:** Eén statische pagina (`index.html`) met vanilla HTML/CSS/JS, geen build-stap. De pure scorelogica leeft in `score.js` (geen DOM, apart testbaar). `app.js` doet state, rendering en `localStorage`-persistentie. Een service worker (`sw.js`) cachet alle assets cache-first zodat de app offline werkt. Gehost op GitHub Pages vanaf de repo-root.

**Tech Stack:** Vanilla HTML/CSS/JS (ES2020), geen dependencies, geen bundler. Tests: pure asserties in `score.assertions.js`, gedraaid in de browser via `score.test.html` én headless via `osascript -l JavaScript` (JavaScriptCore, standaard op macOS).

## Global Constraints

- **Geen dependencies, geen build-stap.** Alleen bestanden die de browser direct kan laden. Geen `npm`, geen bundler, geen framework.
- **Geen Node/Deno/Bun beschikbaar in deze omgeving.** Headless testen gebeurt met `osascript -l JavaScript` (JavaScriptCore). Er is geen `require`/`module` in JXA — deelbare code mag daar niet van afhangen.
- **`score.js` bevat géén DOM-toegang.** Alleen pure functies, zodat het in browser én JXA identiek draait.
- **Vaste spelparameters:** 2 spelers; 5 expedities in vaste volgorde `blauw, paars, rood, groen, geel`; 3 rondes.
- **Scoreregels (verbatim uit spec):** Getalkaarten 2 t/m 10 (elk max. 1×). Inzetkaarten 0 t/m 3. `score = (som getalkaarten − 20) × (inzetkaarten + 1)`. Bonus `+20` als totaal aantal kaarten (getal- én inzetkaarten) `≥ 8`; bonus wordt **niet** vermenigvuldigd en telt ook bij negatieve basisscore. Expeditie zonder énige kaart (0 getallen én 0 inzet) = `0` punten (geen −20).
- **Opslag:** `localStorage`, autosave bij elke wijziging. Corrupte/ontbrekende state → schone start, historie waar mogelijk behouden.
- **Mobiel-eerst, portret, iPhone.** Chips duim-groot. Licht/donker via `prefers-color-scheme`.
- **Service worker cachenaam bevat een versienummer** zodat updates na een push doorkomen bij heropenen.
- **Bestandslocatie:** alle app-bestanden in de repo-root (GitHub Pages serveert vanaf root).

---

## File Structure

| Bestand | Verantwoordelijkheid |
|---|---|
| `score.js` | Pure scorefuncties: `expeditionScore`, `roundTotal`. Geen DOM. Werkt als browser-global én in JXA. |
| `score.assertions.js` | Deelbare testdefinities (`SCORE_TESTS`-array). Geen host-afhankelijkheden. |
| `score.test.html` | Browser-testpagina: laadt `score.js` + `score.assertions.js`, rendert pass/fail. |
| `run-score-tests.sh` | Headless runner: voert `score.js` + `score.assertions.js` uit via `osascript`. |
| `index.html` | Structuur van de ene pagina (kop, ronde-tabs, expeditierijen, knoppen, historie). |
| `style.css` | Mobiel-eerst styling, expeditiekleuren, licht/donker. |
| `app.js` | State, rendering, event handling, `localStorage`-persistentie, service-worker-registratie. |
| `manifest.webmanifest` | Naam, kleuren, iconen voor "Zet op beginscherm". |
| `sw.js` | Service worker: cache-first, versienummer in cachenaam. |
| `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png` | App-iconen. |

**Volgorde:** eerst de pure logica + tests (Taken 1–2), dan de statische assets/tests-infra, dan de UI (Taken 3–6), dan PWA-verpakking (Taken 7–8), tenslotte deploy-docs (Taak 9). Iedere taak levert iets zelfstandig testbaars.

---

### Task 1: Pure scorelogica — `expeditionScore`

**Files:**
- Create: `score.js`
- Create: `score.assertions.js`
- Create: `run-score-tests.sh`
- Test: `score.assertions.js` (asserties), gedraaid via `run-score-tests.sh`

**Interfaces:**
- Produces: `expeditionScore(cards, wagers) → number` — `cards` is een array van getallen (2–10), `wagers` een integer 0–3. Retourneert de expeditiescore volgens de scoreregels.
- Produces: `SCORE_TESTS` — array van `{ name: string, actual: () => number, expected: number }`. Wordt door zowel `score.test.html` als `run-score-tests.sh` doorlopen.

- [ ] **Step 1: Write the failing test**

Maak `score.assertions.js` met (voorlopig alleen de `expeditionScore`-cases):

```javascript
// Deelbare testdefinities. Geen require/module — leunt op globale
// expeditionScore/roundTotal, zodat dit in de browser én in JXA draait.
var SCORE_TESTS = [
  { name: 'lege expeditie (0 kaarten, 0 inzet) = 0',
    actual: function () { return expeditionScore([], 0); }, expected: 0 },
  { name: 'alleen inzet: 2 inzet, 0 getallen = (0-20)x3 = -60',
    actual: function () { return expeditionScore([], 2); }, expected: -60 },
  { name: 'spelregelvoorbeeld: 4..10 + 2 inzet = 107',
    actual: function () { return expeditionScore([4,5,6,7,8,9,10], 2); }, expected: 107 },
  { name: 'bonusgrens precies 8 kaarten (6 getal + 2 inzet) = 95',
    actual: function () { return expeditionScore([5,6,7,8,9,10], 2); }, expected: 95 },
  { name: '7 kaarten (5 getal + 2 inzet) = geen bonus = 60',
    actual: function () { return expeditionScore([6,7,8,9,10], 2); }, expected: 60 },
  { name: 'negatieve basis, < 8 kaarten, geen bonus: 2,3 + 3 inzet = -60',
    actual: function () { return expeditionScore([2,3], 3); }, expected: -60 },
  { name: 'bonus telt bij nul-basis met 8 kaarten: 2..6 + 3 inzet = 20',
    actual: function () { return expeditionScore([2,3,4,5,6], 3); }, expected: 20 },
];

if (typeof module !== 'undefined' && module.exports) { module.exports = { SCORE_TESTS: SCORE_TESTS }; }
```

Maak `run-score-tests.sh` (headless runner via JavaScriptCore):

```bash
#!/usr/bin/env bash
# Draait de pure scoretests headless via macOS JavaScriptCore (osascript).
# Geen Node nodig. Exit-code 1 bij een falende test.
set -euo pipefail
cd "$(dirname "$0")"

RUNNER='
  var results = SCORE_TESTS.map(function (t) {
    var got;
    try { got = t.actual(); } catch (e) { got = "THREW: " + e; }
    return { name: t.name, ok: got === t.expected, got: got, expected: t.expected };
  });
  var failed = results.filter(function (r) { return !r.ok; });
  results.forEach(function (r) {
    console.log((r.ok ? "PASS " : "FAIL ") + r.name +
      (r.ok ? "" : "  (kreeg " + r.got + ", verwacht " + r.expected + ")"));
  });
  console.log(failed.length === 0
    ? ("Alle " + results.length + " tests geslaagd.")
    : (failed.length + " van " + results.length + " tests gefaald."));
  if (failed.length > 0) { throw new Error("tests failed"); }
'

osascript -l JavaScript \
  -e "$(cat score.js)" \
  -e "$(cat score.assertions.js)" \
  -e "$RUNNER"
```

- [ ] **Step 2: Run test to verify it fails**

```bash
chmod +x run-score-tests.sh && ./run-score-tests.sh
```
Expected: FAIL — `osascript` foutmeldt dat `expeditionScore` niet bestaat (`score.js` bestaat nog niet / is leeg), of alle cases gooien `THREW: ReferenceError`.

- [ ] **Step 3: Write minimal implementation**

Maak `score.js`:

```javascript
// Pure scorefuncties voor Lost Cities. Geen DOM — draait in browser én JXA.

// cards: array getallen 2..10 (elk max 1x). wagers: 0..3 inzetkaarten.
function expeditionScore(cards, wagers) {
  cards = cards || [];
  wagers = wagers || 0;
  if (cards.length === 0 && wagers === 0) { return 0; }
  var sum = cards.reduce(function (a, c) { return a + c; }, 0);
  var base = (sum - 20) * (wagers + 1);
  var totalCards = cards.length + wagers;
  var bonus = totalCards >= 8 ? 20 : 0;
  return base + bonus;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { expeditionScore: expeditionScore };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
./run-score-tests.sh
```
Expected: PASS — alle 7 `expeditionScore`-cases geslaagd, slotregel "Alle 7 tests geslaagd.", exit-code 0.

- [ ] **Step 5: Commit**

```bash
git add score.js score.assertions.js run-score-tests.sh
git commit -m "feat: pure expeditionScore met headless testrunner"
```

---

### Task 2: Pure scorelogica — `roundTotal`

**Files:**
- Modify: `score.js`
- Modify: `score.assertions.js`

**Interfaces:**
- Consumes: `expeditionScore(cards, wagers)` uit Taak 1.
- Produces: `roundTotal(expeditions) → number` — `expeditions` is een object met (deel)verzameling van de sleutels `blauw, paars, rood, groen, geel`, elk `{ cards: number[], wagers: number }` (mag ontbreken of leeg zijn). Retourneert de som van de vijf expeditiescores.

- [ ] **Step 1: Write the failing test**

Voeg aan `SCORE_TESTS` in `score.assertions.js` toe (vóór de afsluitende `]`):

Let op: de vorige case eindigt al met een komma, dus begin deze **zonder** leidende komma.

```javascript
  { name: 'roundTotal telt vijf expedities op',
    actual: function () {
      return roundTotal({
        blauw: { cards: [4,5,6,7,8,9,10], wagers: 2 }, // 107
        paars: { cards: [], wagers: 0 },               // 0
        rood:  { cards: [], wagers: 2 },               // -60
        groen: { cards: [6,7,8,9,10], wagers: 2 },     // 60
        geel:  { cards: [], wagers: 0 },               // 0
      });
    }, expected: 107 },
  { name: 'roundTotal met leeg object = 0',
    actual: function () { return roundTotal({}); }, expected: 0 }
```

- [ ] **Step 2: Run test to verify it fails**

```bash
./run-score-tests.sh
```
Expected: FAIL — de twee nieuwe cases gooien `THREW: ReferenceError: Can't find variable: roundTotal`.

- [ ] **Step 3: Write minimal implementation**

Voeg in `score.js` `roundTotal` toe (na `expeditionScore`) en breid de export uit:

```javascript
var EXPEDITIONS = ['blauw', 'paars', 'rood', 'groen', 'geel'];

function roundTotal(expeditions) {
  expeditions = expeditions || {};
  return EXPEDITIONS.reduce(function (sum, key) {
    var e = expeditions[key];
    if (!e) { return sum; }
    return sum + expeditionScore(e.cards, e.wagers);
  }, 0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { expeditionScore: expeditionScore, roundTotal: roundTotal, EXPEDITIONS: EXPEDITIONS };
}
```

(Verwijder de oudere `module.exports`-regel uit Taak 1 zodat er één export onderaan staat.)

- [ ] **Step 4: Run test to verify it passes**

```bash
./run-score-tests.sh
```
Expected: PASS — "Alle 9 tests geslaagd.", exit-code 0.

- [ ] **Step 5: Commit**

```bash
git add score.js score.assertions.js
git commit -m "feat: roundTotal over de vijf expedities"
```

---

### Task 3: Browser-testpagina `score.test.html`

**Files:**
- Create: `score.test.html`

**Interfaces:**
- Consumes: `SCORE_TESTS` (Taak 1–2), `score.js` (Taak 1–2).

- [ ] **Step 1: Write the failing test**

Deze taak *is* de testinfrastructuur voor de browser; de "test" is dat de pagina de bekende cases laat slagen. Maak `score.test.html`:

```html
<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lost Cities — scoretests</title>
  <style>
    body { font: 16px system-ui, sans-serif; margin: 1rem; }
    li.pass { color: #157f3b; }
    li.fail { color: #b00020; font-weight: bold; }
    #summary { margin-top: 1rem; font-weight: bold; }
  </style>
</head>
<body>
  <h1>Scoretests</h1>
  <ul id="results"></ul>
  <p id="summary"></p>
  <script src="score.js"></script>
  <script src="score.assertions.js"></script>
  <script>
    var ul = document.getElementById('results');
    var failed = 0;
    SCORE_TESTS.forEach(function (t) {
      var got;
      try { got = t.actual(); } catch (e) { got = 'THREW: ' + e; }
      var ok = got === t.expected;
      if (!ok) { failed++; }
      var li = document.createElement('li');
      li.className = ok ? 'pass' : 'fail';
      li.textContent = (ok ? 'PASS ' : 'FAIL ') + t.name +
        (ok ? '' : '  (kreeg ' + got + ', verwacht ' + t.expected + ')');
      ul.appendChild(li);
    });
    document.getElementById('summary').textContent = failed === 0
      ? ('Alle ' + SCORE_TESTS.length + ' tests geslaagd.')
      : (failed + ' van ' + SCORE_TESTS.length + ' tests gefaald.');
  </script>
</body>
</html>
```

- [ ] **Step 2: Run test to verify it fails**

Er is geen headless browser. Verifieer in plaats daarvan de HTML-structuur en dat de scripts bestaan die de pagina laadt:

```bash
grep -q 'src="score.js"' score.test.html && grep -q 'src="score.assertions.js"' score.test.html && echo "scripts referenced" || echo "MISSING"
```
Expected (vóór deze stap zonder bestand): `grep` faalt / geen output. Na aanmaken: `scripts referenced`. De echte pass/fail-controle is Step 4.

- [ ] **Step 3: Write minimal implementation**

(Zelfde bestand als Step 1 — geen extra implementatie nodig.)

- [ ] **Step 4: Run test to verify it passes**

Headless bewijs dat dezelfde asserties slagen (de browserpagina draait exact dezelfde `SCORE_TESTS`):

```bash
./run-score-tests.sh
```
Expected: PASS — "Alle 9 tests geslaagd." Handmatig (optioneel op de Mac): `open score.test.html` → alle regels groen.

- [ ] **Step 5: Commit**

```bash
git add score.test.html
git commit -m "test: browser-testpagina voor scorelogica"
```

---

### Task 4: Statische structuur en styling — `index.html` + `style.css`

**Files:**
- Create: `index.html`
- Create: `style.css`

**Interfaces:**
- Produces: DOM-ankers waar `app.js` (Taak 5) aan hangt — exacte id's:
  - `#player-0-name`, `#player-1-name` (spelernaam-inputs)
  - `#standings` (tussenstand-kop)
  - `#round-tabs` (container voor de 3 ronde-tabs)
  - `#board` (container waar `app.js` de expeditierijen per speler in rendert)
  - `#close-round` (knop "Ronde afsluiten")
  - `#endgame` (eindscherm-container, standaard verborgen)
  - `#new-game` (knop "Nieuw potje")
  - `#show-history`, `#history` (knop + container historie)
- Produces: CSS-custom-properties voor de vijf expeditiekleuren: `--exp-blauw`, `--exp-paars`, `--exp-rood`, `--exp-groen`, `--exp-geel`.

- [ ] **Step 1: Write the failing test**

Test = smoke-check op de aanwezige ankers (er is geen DOM-runtime). Schrijf eerst een check-commando dat later moet slagen:

```bash
for id in player-0-name player-1-name standings round-tabs board close-round endgame new-game show-history history; do
  grep -q "id=\"$id\"" index.html || echo "MISSING #$id"
done; echo "check done"
```
Expected nu (geen bestand): meerdere `MISSING #...` regels.

- [ ] **Step 2: Run it to confirm it fails**

Draai het commando uit Step 1. Expected: `MISSING #player-0-name` … t/m `MISSING #history`, dan `check done`.

- [ ] **Step 3: Write minimal implementation**

Maak `index.html`:

```html
<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#1b3a6b">
  <title>Lost Cities — score</title>
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <div class="players">
      <input id="player-0-name" class="player-name" type="text" inputmode="text"
             autocomplete="off" placeholder="Speler 1" aria-label="Naam speler 1">
      <input id="player-1-name" class="player-name" type="text" inputmode="text"
             autocomplete="off" placeholder="Speler 2" aria-label="Naam speler 2">
    </div>
    <div id="standings" class="standings"></div>
  </header>

  <nav id="round-tabs" class="round-tabs" aria-label="Rondes"></nav>

  <main id="board" class="board"></main>

  <div class="actions">
    <button id="close-round" type="button">Ronde afsluiten</button>
    <button id="show-history" type="button" class="secondary">Historie</button>
  </div>

  <section id="endgame" class="endgame" hidden>
    <h2 class="endgame-title"></h2>
    <button id="new-game" type="button">Nieuw potje</button>
  </section>

  <section id="history" class="history" hidden></section>

  <script src="score.js"></script>
  <script src="app.js"></script>
</body>
</html>
```

Maak `style.css`:

```css
:root {
  --bg: #f4f1ea;
  --fg: #1c1c1c;
  --card: #ffffff;
  --line: #d8d2c4;
  --accent: #1b3a6b;
  --muted: #6b6b6b;
  --exp-blauw: #2f6fb0;
  --exp-paars: #7a4fa3;
  --exp-rood:  #c0392b;
  --exp-groen: #2e8b57;
  --exp-geel:  #d4a017;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #14161a; --fg: #ececec; --card: #1e2126; --line: #333842;
    --accent: #5b8fd6; --muted: #9aa0a8;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0; padding: env(safe-area-inset-top) 0.75rem 2rem;
  font: 16px/1.4 system-ui, -apple-system, sans-serif;
  background: var(--bg); color: var(--fg);
}
header { padding-top: 0.5rem; }
.players { display: flex; gap: 0.5rem; }
.player-name {
  flex: 1; min-width: 0; padding: 0.6rem; font-size: 1.1rem;
  border: 1px solid var(--line); border-radius: 0.5rem;
  background: var(--card); color: var(--fg);
}
.standings { display: flex; justify-content: space-between; margin: 0.5rem 0; font-variant-numeric: tabular-nums; }
.standings .total { font-size: 1.4rem; font-weight: bold; }
.round-tabs { display: flex; gap: 0.25rem; margin: 0.5rem 0; }
.round-tabs button {
  flex: 1; padding: 0.5rem; border: 1px solid var(--line);
  background: var(--card); color: var(--fg); border-radius: 0.5rem; font-size: 1rem;
}
.round-tabs button[aria-selected="true"] { background: var(--accent); color: #fff; border-color: var(--accent); }
.round-tabs button[disabled] { opacity: 0.55; }

.board { display: flex; flex-direction: column; gap: 1rem; }
.player-block { background: var(--card); border: 1px solid var(--line); border-radius: 0.75rem; padding: 0.6rem; }
.player-block h2 { margin: 0 0 0.5rem; font-size: 1.05rem; }
.player-block .round-score { float: right; font-variant-numeric: tabular-nums; }

.exp-row { display: flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0; border-top: 1px solid var(--line); }
.exp-row:first-of-type { border-top: 0; }
.exp-swatch { width: 0.9rem; height: 0.9rem; border-radius: 50%; flex: none; }
.exp-blauw .exp-swatch { background: var(--exp-blauw); }
.exp-paars .exp-swatch { background: var(--exp-paars); }
.exp-rood  .exp-swatch { background: var(--exp-rood); }
.exp-groen .exp-swatch { background: var(--exp-groen); }
.exp-geel  .exp-swatch { background: var(--exp-geel); }

.chips { display: flex; flex-wrap: wrap; gap: 0.25rem; flex: 1; }
.chip {
  min-width: 2.1rem; min-height: 2.1rem; padding: 0; font-size: 0.95rem;
  border: 1px solid var(--line); border-radius: 0.5rem;
  background: var(--bg); color: var(--fg);
}
.chip[aria-pressed="true"] { background: var(--accent); color: #fff; border-color: var(--accent); }
.wager { min-width: 2.6rem; min-height: 2.1rem; border: 1px solid var(--line); border-radius: 0.5rem; background: var(--bg); color: var(--fg); font-variant-numeric: tabular-nums; }
.exp-score { min-width: 3rem; text-align: right; font-variant-numeric: tabular-nums; }
.locked .chip, .locked .wager { pointer-events: none; opacity: 0.7; }

.actions { display: flex; gap: 0.5rem; margin-top: 1rem; }
.actions button { flex: 1; padding: 0.9rem; font-size: 1.05rem; border: 0; border-radius: 0.6rem; background: var(--accent); color: #fff; }
.actions button.secondary { background: var(--card); color: var(--fg); border: 1px solid var(--line); }

.endgame { margin-top: 1rem; text-align: center; }
.endgame button { padding: 0.9rem 1.5rem; font-size: 1.1rem; border: 0; border-radius: 0.6rem; background: var(--accent); color: #fff; }

.history { margin-top: 1rem; }
.history table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
.history th, .history td { text-align: left; padding: 0.35rem; border-bottom: 1px solid var(--line); }
.history .clear { margin-top: 0.5rem; background: transparent; color: var(--exp-rood); border: 1px solid var(--exp-rood); border-radius: 0.5rem; padding: 0.5rem 1rem; }
```

- [ ] **Step 4: Run tests and confirm they pass**

Draai het check-commando uit Step 1 opnieuw. Expected: geen `MISSING`-regels, alleen `check done`.

- [ ] **Step 5: Commit**

```bash
git add index.html style.css
git commit -m "feat: statische pagina-structuur en mobiele styling"
```

---

### Task 5: App-state, rendering en persistentie — `app.js`

**Files:**
- Create: `app.js`

**Interfaces:**
- Consumes: `expeditionScore`, `roundTotal`, `EXPEDITIONS` uit `score.js`; alle DOM-id's uit Taak 4.
- Produces (op `window`, zodat het headless getest kan worden in JXA zonder DOM):
  - `createEmptyGame() → game` — nieuw potje: `{ startedAt, activeRound: 0, rounds: [3× { closed:false, scores:[ {expObj}, {expObj} ] }] }` waar elke `expObj` de vijf kleuren bevat als `{ cards:[], wagers:0 }`.
  - `toggleCard(game, roundIdx, playerIdx, color, value) → game` — voegt kaartwaarde toe/verwijdert (toggle); negeert als de ronde `closed` is; houdt `cards` gesorteerd.
  - `cycleWager(game, roundIdx, playerIdx, color) → game` — cyclet `wagers` 0→1→2→3→0; negeert als ronde `closed`.
  - `closeRound(game, roundIdx) → game` — zet `rounds[roundIdx].closed = true` en `activeRound` naar de volgende ronde (max 2); idempotent.
  - `gameTotals(game) → [number, number]` — totaal per speler over alle rondes.
  - `isGameOver(game) → boolean` — true als alle 3 rondes `closed`.
  - `winnerIndex(game) → 0 | 1 | -1` — index van winnaar, `-1` bij gelijkspel.
  - `loadState()` / `saveState(state)` — leest/schrijft `{ players, currentGame, history }` naar `localStorage` met try/catch.

De DOM-rendering (`render()`) en event-listeners hangen onder een `if (typeof document !== 'undefined')`-guard, zodat het laden van `app.js` in JXA geen DOM aanraakt.

- [ ] **Step 1: Write the failing test**

Maak `app.assertions.js` (aparte, deelbare state-tests — zelfde patroon als `score.assertions.js`):

```javascript
// Deelbare tests voor de pure state-helpers uit app.js. Geen DOM.
var APP_TESTS = [
  { name: 'createEmptyGame: 3 rondes, 2 spelers, 5 expedities, activeRound 0',
    actual: function () {
      var g = createEmptyGame();
      return g.rounds.length === 3 &&
        g.rounds[0].scores.length === 2 &&
        Object.keys(g.rounds[0].scores[0]).length === 5 &&
        g.rounds[0].scores[0].blauw.cards.length === 0 &&
        g.rounds[0].scores[0].blauw.wagers === 0 &&
        g.activeRound === 0 && g.rounds[0].closed === false;
    }, expected: true },
  { name: 'toggleCard voegt toe en verwijdert (toggle), blijft gesorteerd',
    actual: function () {
      var g = createEmptyGame();
      g = toggleCard(g, 0, 0, 'blauw', 7);
      g = toggleCard(g, 0, 0, 'blauw', 3);
      var afterAdd = g.rounds[0].scores[0].blauw.cards.join(',');
      g = toggleCard(g, 0, 0, 'blauw', 7);
      var afterRemove = g.rounds[0].scores[0].blauw.cards.join(',');
      return afterAdd === '3,7' && afterRemove === '3';
    }, expected: true },
  { name: 'toggleCard genegeerd op afgesloten ronde',
    actual: function () {
      var g = createEmptyGame();
      g = closeRound(g, 0);
      g = toggleCard(g, 0, 0, 'blauw', 7);
      return g.rounds[0].scores[0].blauw.cards.length;
    }, expected: 0 },
  { name: 'cycleWager 0->1->2->3->0',
    actual: function () {
      var g = createEmptyGame();
      var seq = [];
      for (var i = 0; i < 5; i++) { g = cycleWager(g, 0, 1, 'rood'); seq.push(g.rounds[0].scores[1].rood.wagers); }
      return seq.join(',');
    }, expected: '1,2,3,0,1' },
  { name: 'closeRound zet closed en schuift activeRound op',
    actual: function () {
      var g = createEmptyGame();
      g = closeRound(g, 0);
      return g.rounds[0].closed === true && g.activeRound === 1;
    }, expected: true },
  { name: 'closeRound op ronde 3 laat activeRound op 2 (geen out-of-range)',
    actual: function () {
      var g = createEmptyGame();
      g = closeRound(g, 0); g = closeRound(g, 1); g = closeRound(g, 2);
      return g.activeRound;
    }, expected: 2 },
  { name: 'gameTotals sommeert per speler over rondes',
    actual: function () {
      var g = createEmptyGame();
      g = toggleCard(g, 0, 0, 'blauw', 10); // speler0: (10-20)= -10
      g = toggleCard(g, 1, 1, 'rood', 10);  // speler1 ronde2: -10
      var t = gameTotals(g);
      return t[0] + '|' + t[1];
    }, expected: '-10|-10' },
  { name: 'isGameOver pas true als alle 3 rondes closed',
    actual: function () {
      var g = createEmptyGame();
      g = closeRound(g, 0); g = closeRound(g, 1);
      var mid = isGameOver(g);
      g = closeRound(g, 2);
      return mid === false && isGameOver(g) === true;
    }, expected: true },
  { name: 'winnerIndex: hoogste totaal wint, gelijk = -1',
    actual: function () {
      var g = createEmptyGame();
      g = toggleCard(g, 0, 0, 'blauw', 10); // speler0 = -10
      var w1 = winnerIndex(g);              // speler1 = 0, dus speler1 wint => 1
      g = toggleCard(g, 0, 1, 'blauw', 10); // speler1 ook -10 => gelijk
      return w1 + '|' + winnerIndex(g);
    }, expected: '1|-1' },
];

if (typeof module !== 'undefined' && module.exports) { module.exports = { APP_TESTS: APP_TESTS }; }
```

Maak `run-app-tests.sh`:

```bash
#!/usr/bin/env bash
# Draait de pure state-helpers uit app.js headless via JavaScriptCore.
set -euo pipefail
cd "$(dirname "$0")"

RUNNER='
  var results = APP_TESTS.map(function (t) {
    var got;
    try { got = t.actual(); } catch (e) { got = "THREW: " + e; }
    return { name: t.name, ok: got === t.expected, got: got, expected: t.expected };
  });
  var failed = results.filter(function (r) { return !r.ok; });
  results.forEach(function (r) {
    console.log((r.ok ? "PASS " : "FAIL ") + r.name +
      (r.ok ? "" : "  (kreeg " + r.got + ", verwacht " + r.expected + ")"));
  });
  console.log(failed.length === 0
    ? ("Alle " + results.length + " tests geslaagd.")
    : (failed.length + " van " + results.length + " tests gefaald."));
  if (failed.length > 0) { throw new Error("tests failed"); }
'

# localStorage/window/document bestaan niet in JXA; shim minimaal window.
SHIM='var window = this; var document = undefined; var localStorage = undefined;'

osascript -l JavaScript \
  -e "$SHIM" \
  -e "$(cat score.js)" \
  -e "$(cat app.js)" \
  -e "$(cat app.assertions.js)" \
  -e "$RUNNER"
```

- [ ] **Step 2: Run test to verify it fails**

```bash
chmod +x run-app-tests.sh && ./run-app-tests.sh
```
Expected: FAIL — `THREW: ReferenceError` op `createEmptyGame` etc. (`app.js` bestaat nog niet).

- [ ] **Step 3: Write minimal implementation**

Maak `app.js`:

```javascript
// State, rendering en persistentie voor de Lost Cities score-app.
// Pure helpers hangen aan window zodat ze headless (JXA) testbaar zijn;
// DOM-code staat achter een document-guard.

var STORAGE_KEY = 'lostcities-v1';
var ROUND_COUNT = 3;

function emptyExpeditions() {
  var obj = {};
  EXPEDITIONS.forEach(function (c) { obj[c] = { cards: [], wagers: 0 }; });
  return obj;
}

function createEmptyGame() {
  var rounds = [];
  for (var r = 0; r < ROUND_COUNT; r++) {
    rounds.push({ closed: false, scores: [emptyExpeditions(), emptyExpeditions()] });
  }
  return { startedAt: nowISO(), activeRound: 0, rounds: rounds };
}

function nowISO() {
  // In JXA bestaat Date; in de browser ook. Losse functie voor test-shim.
  try { return new Date().toISOString(); } catch (e) { return ''; }
}

function toggleCard(game, roundIdx, playerIdx, color, value) {
  var round = game.rounds[roundIdx];
  if (round.closed) { return game; }
  var exp = round.scores[playerIdx][color];
  var i = exp.cards.indexOf(value);
  if (i === -1) { exp.cards.push(value); exp.cards.sort(function (a, b) { return a - b; }); }
  else { exp.cards.splice(i, 1); }
  return game;
}

function cycleWager(game, roundIdx, playerIdx, color) {
  var round = game.rounds[roundIdx];
  if (round.closed) { return game; }
  var exp = round.scores[playerIdx][color];
  exp.wagers = (exp.wagers + 1) % 4;
  return game;
}

function closeRound(game, roundIdx) {
  game.rounds[roundIdx].closed = true;
  game.activeRound = Math.min(roundIdx + 1, ROUND_COUNT - 1);
  return game;
}

function gameTotals(game) {
  return [0, 1].map(function (p) {
    return game.rounds.reduce(function (sum, round) {
      return sum + roundTotal(round.scores[p]);
    }, 0);
  });
}

function isGameOver(game) {
  return game.rounds.every(function (r) { return r.closed; });
}

function winnerIndex(game) {
  var t = gameTotals(game);
  if (t[0] === t[1]) { return -1; }
  return t[0] > t[1] ? 0 : 1;
}

function loadState() {
  var fallback = { players: ['', ''], currentGame: null, history: [] };
  if (typeof localStorage === 'undefined' || !localStorage) { return fallback; }
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { return fallback; }
    var parsed = JSON.parse(raw);
    return {
      players: Array.isArray(parsed.players) ? parsed.players : ['', ''],
      currentGame: parsed.currentGame || null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch (e) {
    // Corrupte state: probeer alleen de historie te redden.
    try {
      var salvage = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { players: ['', ''], currentGame: null, history: Array.isArray(salvage.history) ? salvage.history : [] };
    } catch (e2) { return fallback; }
  }
}

function saveState(state) {
  if (typeof localStorage === 'undefined' || !localStorage) { return; }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* quota/private mode: negeer */ }
}

// Exporteer pure helpers voor tests.
if (typeof window !== 'undefined') {
  window.createEmptyGame = createEmptyGame;
  window.toggleCard = toggleCard;
  window.cycleWager = cycleWager;
  window.closeRound = closeRound;
  window.gameTotals = gameTotals;
  window.isGameOver = isGameOver;
  window.winnerIndex = winnerIndex;
  window.loadState = loadState;
  window.saveState = saveState;
}

// ---- DOM-laag (alleen in de browser) ----
if (typeof document !== 'undefined') {
  var state = loadState();
  if (!state.currentGame) { state.currentGame = createEmptyGame(); }

  var els = {
    names: [document.getElementById('player-0-name'), document.getElementById('player-1-name')],
    standings: document.getElementById('standings'),
    tabs: document.getElementById('round-tabs'),
    board: document.getElementById('board'),
    closeRound: document.getElementById('close-round'),
    endgame: document.getElementById('endgame'),
    endgameTitle: document.querySelector('.endgame-title'),
    newGame: document.getElementById('new-game'),
    showHistory: document.getElementById('show-history'),
    history: document.getElementById('history'),
  };

  var viewRound = state.currentGame.activeRound;

  function persist() { saveState(state); }

  function playerLabel(i) { return state.players[i] || ('Speler ' + (i + 1)); }

  function render() {
    var game = state.currentGame;
    els.names[0].value = state.players[0];
    els.names[1].value = state.players[1];

    var totals = gameTotals(game);
    els.standings.innerHTML =
      '<span>' + escapeHtml(playerLabel(0)) + ' <span class="total">' + totals[0] + '</span></span>' +
      '<span>' + escapeHtml(playerLabel(1)) + ' <span class="total">' + totals[1] + '</span></span>';

    // Ronde-tabs
    els.tabs.innerHTML = '';
    game.rounds.forEach(function (round, r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Ronde ' + (r + 1) + (round.closed ? ' ✓' : '');
      b.setAttribute('aria-selected', String(r === viewRound));
      b.addEventListener('click', function () { viewRound = r; render(); });
      els.tabs.appendChild(b);
    });

    // Bord: per speler een blok met vijf expeditierijen
    var round = game.rounds[viewRound];
    var locked = round.closed;
    els.board.innerHTML = '';
    [0, 1].forEach(function (p) {
      var block = document.createElement('div');
      block.className = 'player-block' + (locked ? ' locked' : '');
      var rTotal = roundTotal(round.scores[p]);
      var h = document.createElement('h2');
      h.innerHTML = escapeHtml(playerLabel(p)) + '<span class="round-score">' + rTotal + '</span>';
      block.appendChild(h);

      EXPEDITIONS.forEach(function (color) {
        block.appendChild(renderExpRow(round, p, color));
      });
      els.board.appendChild(block);
    });

    els.closeRound.disabled = locked;
    els.closeRound.textContent = locked ? 'Ronde afgesloten' : 'Ronde afsluiten';

    renderEndgame(game);
  }

  function renderExpRow(round, p, color) {
    var exp = round.scores[p][color];
    var row = document.createElement('div');
    row.className = 'exp-row exp-' + color;

    var sw = document.createElement('span');
    sw.className = 'exp-swatch';
    row.appendChild(sw);

    var chips = document.createElement('div');
    chips.className = 'chips';
    for (var v = 2; v <= 10; v++) {
      (function (value) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.textContent = value;
        chip.setAttribute('aria-pressed', String(exp.cards.indexOf(value) !== -1));
        chip.addEventListener('click', function () {
          toggleCard(state.currentGame, viewRound, p, color, value);
          persist(); render();
        });
        chips.appendChild(chip);
      })(v);
    }
    row.appendChild(chips);

    var wager = document.createElement('button');
    wager.type = 'button';
    wager.className = 'wager';
    wager.textContent = '×' + (exp.wagers + 1);
    wager.setAttribute('aria-label', 'Inzetkaarten: ' + exp.wagers);
    wager.addEventListener('click', function () {
      cycleWager(state.currentGame, viewRound, p, color);
      persist(); render();
    });
    row.appendChild(wager);

    var score = document.createElement('span');
    score.className = 'exp-score';
    score.textContent = expeditionScore(exp.cards, exp.wagers);
    row.appendChild(score);

    return row;
  }

  function renderEndgame(game) {
    if (isGameOver(game)) {
      var w = winnerIndex(game);
      els.endgameTitle.textContent = w === -1
        ? 'Gelijkspel!'
        : (playerLabel(w) + ' wint!');
      els.endgame.hidden = false;
    } else {
      els.endgame.hidden = true;
    }
  }

  function renderHistory() {
    if (els.history.hidden === false) { els.history.hidden = true; return; }
    var rows = state.history.map(function (h) {
      var date = (h.finishedAt || '').slice(0, 10);
      return '<tr><td>' + escapeHtml(date) + '</td><td>' + escapeHtml(h.players[0]) + ' vs ' +
        escapeHtml(h.players[1]) + '</td><td>' + h.totals[0] + '–' + h.totals[1] + '</td><td>' +
        (h.winner === -1 ? 'gelijk' : escapeHtml(h.players[h.winner])) + '</td></tr>';
    }).join('');
    els.history.innerHTML = state.history.length
      ? '<table><thead><tr><th>Datum</th><th>Spelers</th><th>Stand</th><th>Winnaar</th></tr></thead><tbody>' +
        rows + '</tbody></table><button type="button" class="clear">Historie wissen</button>'
      : '<p>Nog geen afgeronde potjes.</p>';
    els.history.hidden = false;
    var clear = els.history.querySelector('.clear');
    if (clear) { clear.addEventListener('click', function () { state.history = []; persist(); renderHistory(); renderHistory(); }); }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Events
  els.names.forEach(function (input, i) {
    input.addEventListener('input', function () { state.players[i] = input.value; persist(); render(); });
  });
  els.closeRound.addEventListener('click', function () {
    closeRound(state.currentGame, viewRound);
    viewRound = state.currentGame.activeRound;
    persist(); render();
  });
  els.newGame.addEventListener('click', function () {
    var game = state.currentGame;
    if (isGameOver(game)) {
      var totals = gameTotals(game);
      state.history.unshift({
        finishedAt: nowISO(),
        players: [playerLabel(0), playerLabel(1)],
        totals: totals,
        winner: winnerIndex(game),
      });
    }
    state.currentGame = createEmptyGame();
    viewRound = 0;
    els.history.hidden = true;
    persist(); render();
  });
  els.showHistory.addEventListener('click', renderHistory);

  render();

  // Service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline-first is best-effort */ });
    });
  }
}
```

> Let op: `renderHistory` in de `clear`-handler roept zichzelf tweemaal aan om eerst te sluiten en weer te openen met verse (lege) inhoud. Als dat bij review onhandig blijkt, vervang de body door directe DOM-update — gedrag (lege lijst tonen) blijft gelijk.

- [ ] **Step 4: Run test to verify it passes**

```bash
./run-app-tests.sh
```
Expected: PASS — "Alle 9 tests geslaagd.", exit-code 0. (Deze runner shimt `window`, en laat `document`/`localStorage` undefined, dus de DOM-laag wordt overgeslagen.)

- [ ] **Step 5: Commit**

```bash
git add app.js app.assertions.js run-app-tests.sh
git commit -m "feat: game-state, rendering en localStorage-persistentie"
```

---

### Task 6: Handmatige UI-verificatie in de browser

**Files:**
- (geen; verificatietaak)

**Interfaces:**
- Consumes: `index.html`, `style.css`, `app.js`, `score.js`.

- [ ] **Step 1: Definieer de checklist**

Schrijf de acceptatiestappen op (uit spec §Testen, "Handmatig"):
1. Open `index.html` in een browser; vul twee namen in.
2. Tik in ronde 1 chips + inzet aan; controleer dat expeditiescore, rondetotaal en tussenstand live meebewegen.
3. Sluit ronde 1 → tab toont ✓, ronde 1 vergrendeld maar terug te bekijken, ronde 2 actief.
4. Herlaad de pagina → namen en ingevoerde scores zijn hersteld.
5. Doorloop ronde 2 en 3, sluit ronde 3 → eindscherm met winnaar (of gelijkspel).
6. "Nieuw potje" → potje verschijnt in historie; bord is leeg; namen blijven.
7. "Historie" toont het afgeronde potje; "Historie wissen" leegt de lijst.

- [ ] **Step 2: Voer de checklist uit**

```bash
open index.html   # macOS; of sleep het bestand in Safari/Chrome
```
Loop stap 1–7 door. Expected: elk punt gedraagt zich zoals beschreven. Noteer afwijkingen als bug → los op via superpowers:systematic-debugging (nieuwe failing case in `app.assertions.js` waar mogelijk).

- [ ] **Step 3: (indien bug) Regressietest toevoegen**

Voor elke gevonden logica-bug: voeg een case toe aan `app.assertions.js` of `score.assertions.js`, laat falen, fix, laat slagen. DOM-only bugs worden handmatig geverifieerd.

- [ ] **Step 4: Bevestig groen**

```bash
./run-score-tests.sh && ./run-app-tests.sh
```
Expected: beide runners "Alle … tests geslaagd."

- [ ] **Step 5: Commit (alleen als er fixes waren)**

```bash
git add -A && git commit -m "fix: correcties uit handmatige UI-verificatie"
```

---

### Task 7: PWA-manifest en iconen

**Files:**
- Create: `manifest.webmanifest`
- Create: `icons/icon-192.png`
- Create: `icons/icon-512.png`
- Create: `icons/apple-touch-icon.png`

**Interfaces:**
- Consumes: `index.html` verwijst al naar `manifest.webmanifest` en `icons/apple-touch-icon.png` (Taak 4).

- [ ] **Step 1: Write the failing test**

```bash
test -f manifest.webmanifest && python3 -c "import json,sys; json.load(open('manifest.webmanifest'))" \
  && test -f icons/icon-192.png && test -f icons/icon-512.png && test -f icons/apple-touch-icon.png \
  && echo "pwa assets ok" || echo "MISSING pwa assets"
```
Expected nu: `MISSING pwa assets`.

- [ ] **Step 2: Run it to confirm it fails**

Draai het commando uit Step 1. Expected: `MISSING pwa assets`.

- [ ] **Step 3: Write minimal implementation**

Maak `manifest.webmanifest`:

```json
{
  "name": "Lost Cities score",
  "short_name": "Lost Cities",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#f4f1ea",
  "theme_color": "#1b3a6b",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
```

Genereer de drie PNG-iconen zonder externe tools met Python (Pillow is niet gegarandeerd; gebruik daarom een minimale zelf-geschreven PNG-writer of een effen-kleur icoon). Simpelste betrouwbare route met alleen stdlib:

```bash
mkdir -p icons
python3 - <<'PY'
import struct, zlib

def solid_png(path, size, rgb):
    # Effen vierkant PNG (RGB), geen dependencies.
    w = h = size
    raw = bytearray()
    row = bytes(rgb) * w
    for _ in range(h):
        raw.append(0)          # filter type 0
        raw.extend(row)
    def chunk(typ, data):
        c = typ + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)
    sig = b'\x89PNG\r\n\x1a\n'
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)  # 8-bit, colour type 2 (RGB)
    idat = zlib.compress(bytes(raw), 9)
    with open(path, 'wb') as f:
        f.write(sig + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b''))

navy = (27, 58, 107)  # #1b3a6b
solid_png('icons/icon-192.png', 192, navy)
solid_png('icons/icon-512.png', 512, navy)
solid_png('icons/apple-touch-icon.png', 180, navy)
print('icons written')
PY
```

> De iconen zijn bewust een effen merkkleur (navy `#1b3a6b`). Wil je later een echt logo, vervang de drie PNG's; de bestandsnamen en manifest-verwijzingen blijven gelijk.

- [ ] **Step 4: Run tests and confirm they pass**

Draai het commando uit Step 1 opnieuw. Expected: `pwa assets ok`.

- [ ] **Step 5: Commit**

```bash
git add manifest.webmanifest icons/
git commit -m "feat: PWA-manifest en app-iconen"
```

---

### Task 8: Service worker (offline, cache-first)

**Files:**
- Create: `sw.js`

**Interfaces:**
- Consumes: alle app-assets (`index.html`, `style.css`, `app.js`, `score.js`, `manifest.webmanifest`, de drie iconen). `app.js` registreert `sw.js` al (Taak 5).

- [ ] **Step 1: Write the failing test**

```bash
test -f sw.js \
  && grep -q "lostcities-cache-v" sw.js \
  && grep -q "addEventListener('install'" sw.js \
  && grep -q "addEventListener('fetch'" sw.js \
  && grep -q "addEventListener('activate'" sw.js \
  && echo "sw ok" || echo "MISSING sw"
```
Expected nu: `MISSING sw`.

- [ ] **Step 2: Run it to confirm it fails**

Draai het commando uit Step 1. Expected: `MISSING sw`.

- [ ] **Step 3: Write minimal implementation**

Maak `sw.js`:

```javascript
// Cache-first service worker. Verhoog CACHE_VERSION bij elke release,
// zodat gebruikers na een push de nieuwe versie krijgen bij heropenen.
var CACHE_VERSION = 'lostcities-cache-v1';
var ASSETS = [
  './',
  './index.html',
  './style.css',
  './score.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') { return; }
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request).then(function (resp) {
        // Nieuwe requests opportunistisch cachen (bijv. na versie-update).
        var copy = resp.clone();
        caches.open(CACHE_VERSION).then(function (cache) { cache.put(event.request, copy); });
        return resp;
      }).catch(function () { return cached; });
    })
  );
});
```

- [ ] **Step 4: Run tests and confirm they pass**

Draai het commando uit Step 1 opnieuw. Expected: `sw ok`.

Handmatige offline-check (op de Mac of iPhone): laad de app één keer online, zet daarna het netwerk uit / vliegtuigmodus, herlaad → app werkt nog. (Service workers vereisen `https://` of `localhost`; `file://` registreert geen SW — test dus via GitHub Pages of een lokale server, zie Taak 9.)

- [ ] **Step 5: Commit**

```bash
git add sw.js
git commit -m "feat: cache-first service worker voor offline gebruik"
```

---

### Task 9: Deploy naar GitHub Pages + README

**Files:**
- Create: `README.md`
- Create: `.gitignore`

**Interfaces:**
- Consumes: de volledige app in de repo-root.

- [ ] **Step 1: Write the failing test**

```bash
test -f README.md && grep -q "github.io" README.md && test -f .gitignore && echo "docs ok" || echo "MISSING docs"
```
Expected nu: `MISSING docs`.

- [ ] **Step 2: Run it to confirm it fails**

Draai het commando uit Step 1. Expected: `MISSING docs`.

- [ ] **Step 3: Write minimal implementation**

Maak `.gitignore`:

```gitignore
.DS_Store
```

Maak `README.md`:

```markdown
# Lost Cities score-app

Offline PWA-scorebord voor Lost Cities (2 spelers, 3 rondes). Vanilla HTML/CSS/JS,
geen build-stap, geen dependencies.

## Lokaal draaien

Service workers vereisen `http(s)://` (niet `file://`). Start een lokale server:

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```

De scorelogica zelf werkt ook via `file://` (`score.test.html` direct openen).

## Tests

```bash
./run-score-tests.sh   # pure scorefuncties (headless via JavaScriptCore)
./run-app-tests.sh     # game-state helpers (headless via JavaScriptCore)
open score.test.html   # dezelfde scoretests in de browser
```

## Deploy (GitHub Pages)

1. Push de repo naar GitHub (publiek).
2. Settings → Pages → Source: `Deploy from a branch`, branch `main`, map `/ (root)`.
3. De app staat op `https://<gebruikersnaam>.github.io/lostcities/`.
4. Op de iPhone: open die URL in Safari → deelknop → **Zet op beginscherm**.

### Updates uitrollen

Verhoog `CACHE_VERSION` in `sw.js` (bijv. `v1` → `v2`) bij elke release en push.
De service worker vervangt dan de oude cache bij het volgende bezoek.
```

- [ ] **Step 4: Run tests and confirm they pass**

Draai het commando uit Step 1 opnieuw. Expected: `docs ok`.

Eindcontrole van de hele suite:

```bash
./run-score-tests.sh && ./run-app-tests.sh
```
Expected: beide "Alle … tests geslaagd."

- [ ] **Step 5: Commit**

```bash
git add README.md .gitignore
git commit -m "docs: README en deploy-instructies voor GitHub Pages"
```

---

## Self-Review

**1. Spec coverage:**

| Spec-onderdeel | Taak |
|---|---|
| PWA op GitHub Pages | 9 |
| Vanilla, geen build/dependencies | Global Constraints, alle taken |
| Score-invoer via chips + app rekent | 4, 5 |
| Vast 2 spelers, invulbare/onthouden namen | 5 (`players`, autosave) |
| Vaste 5 expedities | 2 (`EXPEDITIONS`), 4, 5 |
| Vaste 3 rondes, totaal bepaalt winnaar | 5 (`createEmptyGame`, `gameTotals`, `winnerIndex`) |
| Historie lokaal | 5 (`renderHistory`, `newGame`) |
| localStorage autosave | 5 (`saveState` bij elke mutatie) |
| Scoreregels (incl. bonus, lege expeditie) | 1 |
| Rondescore = som 5 expedities; eind = som 3 rondes | 2, 5 |
| UI-flow: kop, ronde-tabs, kleurrijen, chips, inzet-cyclus, live score | 4, 5 |
| "Ronde afsluiten" vergrendelt + activeert volgende | 5 (`closeRound`) |
| Eindscherm + "Nieuw potje" | 5 (`renderEndgame`, `newGame`) |
| Mobiel-eerst, licht/donker | 4 (`style.css`) |
| Componenten/bestanden zoals opgesomd | File Structure |
| Datamodel localStorage | 5 (`createEmptyGame`, `loadState`/`saveState`) |
| Foutafhandeling corrupte state | 5 (`loadState` try/catch) |
| Ronde afsluiten kan altijd; niet heropenen | 5 (`closeRound` idempotent, geen reopen) |
| Testen: scorefunctie-asserties | 1, 2, 3 |
| Testen: handmatig 3 rondes/herladen/offline | 6, 8 |
| Deploy + SW-versienummer | 8, 9 |

Geen gaten gevonden.

**2. Placeholder scan:** Geen TODO/TBD/"handle edge cases"-placeholders; elke code-stap bevat volledige code. De enige afwijking van pure TDD zijn de statische/asset-taken (4, 7, 8, 9) waar geen runtime-assertie mogelijk is zonder browser — daar gebruikt het plan concrete `grep`/`test`-smoke-checks als falende-dan-slagende verificatie, wat expliciet is benoemd.

**3. Type consistency:** `expeditionScore(cards, wagers)`, `roundTotal(expeditions)`, `EXPEDITIONS`, `createEmptyGame/toggleCard/cycleWager/closeRound/gameTotals/isGameOver/winnerIndex/loadState/saveState` en de DOM-id's uit Taak 4 worden consistent gebruikt tussen `app.js`, `app.assertions.js` en `index.html`. `STORAGE_KEY` en `CACHE_VERSION` staan elk op één plek.
