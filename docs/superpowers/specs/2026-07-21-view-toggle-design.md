# Weergave-toggle: per speler / per kleur — ontwerp

**Datum:** 2026-07-21
**Status:** goedgekeurd door Gertjan

## Doel

Een tweede weergave voor het scorebord die het duel-gevoel versterkt: per expeditiekleur
staan beide spelers direct bij elkaar (eerst blauw van speler 1, dan blauw van speler 2,
enz.). Met een toggle terug te schakelen naar de huidige weergave (per speler).

## Beslissingen

| Onderwerp | Keuze |
|---|---|
| Weergaven | `byPlayer` (huidig, standaard) en `byColor` (nieuw) |
| Indeling `byColor` | Per kleur gegroepeerd, onder elkaar (geen twee kolommen) |
| Toggle | Compacte knop naast de rondetabs; label toont doel-modus |
| Persistentie | `viewMode` in `localStorage`, hersteld bij laden (onbekend → `byPlayer`) |
| Scorelogica | Ongewijzigd (`score.js` blijft puur) |

## Gedrag

### `byColor` (nieuw)
- Voor elke kleur in vaste volgorde (blauw, paars, rood, groen, geel) een groep:
  een kleurkopje (swatch + naam, bijv. "● Blauw"), daaronder speler 1's rij en
  speler 2's rij.
- Elke rij toont vooraan de **spelernaam** (i.p.v. de swatch — die zit in het kopje),
  daarna de `× 2 3 4 5 / 6 7 8 9 10`-grid en de expeditiescore. Zelfde chip-/inzet-logica.
- Bovenaan het bord een compact **rondetotaal-strookje** per speler
  (bijv. "Ronde 1 — Gert 87 · Anna 45"), omdat er hier geen speler-blok met rondetotaal is.

### `byPlayer` (huidig)
- Ongewijzigd: per speler een blok met naam + rondetotaal in de kop en vijf kleurrijen
  met swatch.

### Gedeeld
- Vergrendelde ronde: `.locked`-styling werkt identiek in beide modi.
- De toggle wisselt `viewMode`, slaat op via `persist()` en hertekent.

## Componenten (bestaande bestanden)

| Bestand | Wijziging |
|---|---|
| `index.html` | Toggle-knop `#view-toggle` bij de rondetabs; `#round-summary`-strook |
| `app.js` | `viewMode` in state; `loadState`/persist; `render()` kiest modus; `renderExpRow` krijgt context (swatch vs. naam); nieuwe `renderColorGroups()` + rondetotaal-strook; toggle-handler |
| `style.css` | Stijl voor toggle, kleurgroep/kopje, spelernaam-in-rij, rondetotaal-strook |
| `sw.js` | `CACHE_VERSION` → `v4` |

## Datamodel (uitbreiding)

`state.viewMode` = `"byPlayer"` \| `"byColor"` (default `"byPlayer"`), meegeschreven in de
bestaande `localStorage`-blob naast `players`, `currentGame`, `history`.

## Testen

- Pure helpers wijzigen niet → headless suites (`run-score-tests.sh`, `run-app-tests.sh`)
  blijven ongewijzigd groen.
- Nieuw gedrag is DOM-only → handmatig: wisselen tussen modi, herladen (keuze onthouden),
  vergrendelde ronde in beide modi, rondetotaal-strook klopt met de losse scores.

## Buiten scope

- Twee-kolommen-indeling; meer dan 2 spelers; per-kleur sorteren/ordenen.
