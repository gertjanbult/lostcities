# Lost Cities score-app — ontwerp

**Datum:** 2026-07-19
**Status:** goedgekeurd door Gertjan

## Doel

Een score-app voor het kaartspel Lost Cities (2 spelers, 3 rondes) die op een iPhone
draait zonder App Store en zonder Xcode: een PWA (web-app) die via Safari aan het
beginscherm wordt toegevoegd en offline werkt.

## Beslissingen

| Onderwerp | Keuze |
|---|---|
| Platform | PWA, gehost op GitHub Pages |
| Tech-stack | Vanilla HTML/CSS/JS, geen build-stap, geen dependencies |
| Score-invoer | Per expeditie kaarten aantikken; app rekent zelf |
| Spelers | Vast 2, met invulbare namen (worden onthouden) |
| Expedities | Vast 5 kleuren: blauw, paars, rood, groen, geel |
| Rondes | Vast 3; totaal over 3 rondes bepaalt de winnaar |
| Historie | Afgeronde potjes lokaal bewaard in een simpel lijstje (nice-to-have, simpel gehouden) |
| Opslag | `localStorage`, autosave bij elke wijziging; geen backend of account |

## Scoreregels (per expeditie)

- Negen getalkaarten per kleur: 2 t/m 10 (elk maximaal één keer).
- Inzetkaarten (handshake): 0 t/m 3 per expeditie.
- Score = (som van getalkaarten − 20) × (inzetkaarten + 1).
- Bonus: +20 als de expeditie in totaal ≥ 8 kaarten heeft (getal- én inzetkaarten
  tellen mee). De bonus wordt **niet** vermenigvuldigd en telt ook bij een negatieve
  basisscore.
- Expeditie zonder kaarten = 0 punten (geen −20).
- Rondescore speler = som van de 5 expeditiescores; eindstand = som van 3 rondes.

Voorbeeld: kaarten 4+5+6+7+8+9+10 = 49; (49 − 20) = 29; met 2 inzetkaarten ×3 = 87;
totaal 9 kaarten ⇒ +20 bonus ⇒ 107.

## UI-flow (één pagina)

1. **Kop:** twee spelersnamen (invulbaar) en de tussenstand (totaal per speler,
   plus per-rondetotalen zodra rondes zijn afgesloten).
2. **Ronde-tabs 1 / 2 / 3.** De actieve ronde is bewerkbaar; afgesloten rondes zijn
   vergrendeld maar wel terug te bekijken.
3. **Per ronde, per speler vijf kleurrijen** (blauw, paars, rood, groen, geel):
   - negen tikbare chips **2–10** (toggle aan/uit);
   - een inzet-knop die cyclet **×1 → ×2 → ×3 → ×4** (0–3 inzetkaarten);
   - live berekende expeditiescore naast de rij, rondetotaal onderaan.
4. **"Ronde afsluiten"** vergrendelt de ronde en activeert de volgende. Na ronde 3:
   eindscherm met winnaar (of gelijkspel) en knop **"Nieuw potje"**.
5. **Historie:** afgerond potje wordt bij "Nieuw potje" weggeschreven naar een
   lijstje (datum, spelersnamen, eindstand, winnaar), bereikbaar via een knop.
   Alleen tonen en wissen; geen verdere functies.

Mobiel-eerst: chips groot genoeg voor duimen, kleurrijen in de vijf spelkleuren,
werkt in portret op een iPhone-scherm.

## Componenten en bestanden

| Bestand | Verantwoordelijkheid |
|---|---|
| `index.html` | Structuur van de ene pagina |
| `style.css` | Mobiel-eerst styling, expeditiekleuren, licht/donker via `prefers-color-scheme` |
| `app.js` | State, rendering, event handling, `localStorage`-persistentie |
| `score.js` | Pure scorefuncties (`expeditionScore`, `roundTotal`) — geen DOM, apart testbaar |
| `score.test.html` | Mini-testpagina die `score.js` tegen bekende voorbeelden checkt (geen framework) |
| `manifest.webmanifest` | Naam, kleuren, icoon voor "Zet op beginscherm" |
| `sw.js` | Service worker: cache-first zodat de app offline werkt |
| `icons/` | App-icoon (192/512 px PNG, apple-touch-icon) |

## Datamodel (localStorage)

```json
{
  "players": ["Gertjan", "…"],
  "currentGame": {
    "startedAt": "2026-07-19T10:00:00",
    "activeRound": 1,
    "rounds": [
      { "closed": false,
        "scores": [
          { "blauw": {"cards": [5, 7, 10], "wagers": 1}, "paars": {"cards": [], "wagers": 0},
            "rood": {}, "groen": {}, "geel": {} },
          { "…speler 2…": {} }
        ] }
    ]
  },
  "history": [
    { "finishedAt": "…", "players": ["…", "…"], "totals": [123, 98], "winner": 0 }
  ]
}
```

Elke mutatie schrijft de hele state weg (klein genoeg); bij het laden wordt een
lopend potje hersteld.

## Foutafhandeling

- Corrupte/ontbrekende `localStorage`-state: vang JSON-fouten af en start met een
  schone state (historie blijft waar mogelijk behouden).
- Invoer kan niet ongeldig zijn: chips zijn toggles, inzet is een cyclus — er is
  niets te typen behalve spelersnamen.
- Ronde afsluiten kan altijd (ook met 0 expedities); heropenen van een afgesloten
  ronde kan niet (bewuste versimpeling).

## Testen

- `score.test.html`: asserties voor de scorefunctie — leeg = 0; alleen inzetkaarten
  (bijv. 2 inzet, 0 getallen = −60… namelijk (0−20)×3); bonusgrens op precies 8
  kaarten; voorbeeld uit de spelregels.
- Handmatig: potje van 3 rondes doorlopen op de iPhone, app sluiten/heropenen
  midden in een ronde, offline gebruiken na eerste bezoek.

## Deploy

1. GitHub-repo `lostcities` (publiek), Pages op de main-branch (root).
2. App staat op `https://<gebruikersnaam>.github.io/lostcities/`.
3. Op de iPhone: URL openen in Safari → deelknop → **Zet op beginscherm**.
4. Service worker gebruikt een versienummer in de cachenaam zodat updates na een
   push doorkomen bij heropenen.

## Buiten scope

- App Store / TestFlight / Xcode.
- Meer dan 2 spelers, 6e expeditie, ander aantal rondes.
- Sync tussen apparaten, accounts, backend.
