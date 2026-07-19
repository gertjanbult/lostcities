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
