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

// Valideert of `game` de verwachte vorm heeft (zie createEmptyGame). Gooit nooit,
// geeft bij twijfel false terug zodat render() nooit op corrupte state kan crashen.
function isValidGame(game) {
  try {
    if (!game || typeof game !== 'object') { return false; }
    if (!Array.isArray(game.rounds) || game.rounds.length !== ROUND_COUNT) { return false; }
    var roundsOk = game.rounds.every(function (round) {
      if (!round || typeof round !== 'object') { return false; }
      if (typeof round.closed !== 'boolean') { return false; }
      if (!Array.isArray(round.scores) || round.scores.length !== 2) { return false; }
      return round.scores.every(function (score) {
        if (!score || typeof score !== 'object') { return false; }
        return EXPEDITIONS.every(function (color) {
          var e = score[color];
          return !!e && typeof e === 'object' && Array.isArray(e.cards) && typeof e.wagers === 'number';
        });
      });
    });
    if (!roundsOk) { return false; }
    if (typeof game.activeRound !== 'number' || game.activeRound % 1 !== 0) { return false; }
    if (game.activeRound < 0 || game.activeRound > ROUND_COUNT - 1) { return false; }
    return true;
  } catch (e) { return false; }
}

function loadState() {
  var fallback = { players: ['', ''], currentGame: null, history: [], viewMode: 'byPlayer' };
  if (typeof localStorage === 'undefined' || !localStorage) { return fallback; }
  var raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) { return fallback; }
  var parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    // Onherstelbaar corrupte JSON: niets valt te redden, start schoon.
    return fallback;
  }
  // JSON was geldig, maar (sub)velden kunnen alsnog fout zijn: red wat te redden valt.
  var players = Array.isArray(parsed.players)
    ? [String(parsed.players[0] || ''), String(parsed.players[1] || '')]
    : ['', ''];
  var history = Array.isArray(parsed.history) ? parsed.history : [];
  var currentGame = isValidGame(parsed.currentGame) ? parsed.currentGame : null;
  var viewMode = parsed.viewMode === 'byColor' ? 'byColor' : 'byPlayer';
  return { players: players, currentGame: currentGame, history: history, viewMode: viewMode };
}

function saveState(state) {
  if (typeof localStorage === 'undefined' || !localStorage) { return; }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* quota/private mode: negeer */ }
}

// Exporteer pure helpers voor tests.
if (typeof window !== 'undefined') {
  window.createEmptyGame = createEmptyGame;
  window.isValidGame = isValidGame;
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
    viewToggle: document.getElementById('view-toggle'),
    roundSummary: document.getElementById('round-summary'),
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
    els.names[0].value = state.players[0] || '';
    els.names[1].value = state.players[1] || '';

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

    // Weergave-toggle: markeer het actieve segment.
    Array.prototype.forEach.call(els.viewToggle.children, function (btn) {
      var active = btn.getAttribute('data-mode') === state.viewMode;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('active', active);
    });

    // Bord
    var round = game.rounds[viewRound];
    var locked = round.closed;
    els.board.innerHTML = '';
    if (state.viewMode === 'byColor') {
      renderRoundSummary(round);
      renderColorGroups(round, locked);
    } else {
      els.roundSummary.hidden = true;
      // Per speler een blok met vijf expeditierijen.
      [0, 1].forEach(function (p) {
        var block = document.createElement('div');
        block.className = 'player-block' + (locked ? ' locked' : '');
        var rTotal = roundTotal(round.scores[p]);
        var h = document.createElement('h2');
        h.innerHTML = escapeHtml(playerLabel(p)) + '<span class="round-score">' + rTotal + '</span>';
        block.appendChild(h);

        EXPEDITIONS.forEach(function (color) {
          block.appendChild(renderExpRow(round, p, color, 'player'));
        });
        els.board.appendChild(block);
      });
    }

    els.closeRound.disabled = locked;
    els.closeRound.textContent = locked ? 'Ronde afgesloten' : 'Ronde afsluiten';

    renderEndgame(game);
  }

  // context 'player' → swatch vooraan (naam staat in het blok-kopje);
  // context 'color'  → spelernaam vooraan (swatch staat in het kleurkopje).
  function renderExpRow(round, p, color, context) {
    var exp = round.scores[p][color];
    var row = document.createElement('div');
    row.className = 'exp-row exp-' + color;

    if (context === 'color') {
      var name = document.createElement('span');
      name.className = 'exp-name';
      name.textContent = playerLabel(p);
      row.appendChild(name);
    } else {
      var sw = document.createElement('span');
      sw.className = 'exp-swatch';
      row.appendChild(sw);
    }

    // Inzet-knop en de negen getalkaarten in één grid van 5 kolommen:
    // regel 1 = × 2 3 4 5, regel 2 = 6 7 8 9 10 (gelijk verdeeld).
    var cells = document.createElement('div');
    cells.className = 'cells';

    var wager = document.createElement('button');
    wager.type = 'button';
    wager.className = exp.wagers > 0 ? 'wager set' : 'wager';
    wager.textContent = '×' + (exp.wagers + 1);
    wager.setAttribute('aria-label', 'Inzetkaarten: ' + exp.wagers);
    wager.addEventListener('click', function () {
      cycleWager(state.currentGame, viewRound, p, color);
      persist(); render();
    });
    cells.appendChild(wager);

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
        cells.appendChild(chip);
      })(v);
    }
    row.appendChild(cells);

    var score = document.createElement('span');
    score.className = 'exp-score';
    score.textContent = expeditionScore(exp.cards, exp.wagers);
    row.appendChild(score);

    return row;
  }

  function colorName(c) { return c.charAt(0).toUpperCase() + c.slice(1); }

  // 'byColor'-weergave: per kleur een kopje met beide spelers eronder.
  function renderColorGroups(round, locked) {
    EXPEDITIONS.forEach(function (color) {
      var group = document.createElement('div');
      group.className = 'color-group exp-' + color + (locked ? ' locked' : '');

      var head = document.createElement('div');
      head.className = 'color-header';
      var sw = document.createElement('span');
      sw.className = 'exp-swatch';
      head.appendChild(sw);
      var label = document.createElement('span');
      label.textContent = colorName(color);
      head.appendChild(label);
      group.appendChild(head);

      [0, 1].forEach(function (p) {
        group.appendChild(renderExpRow(round, p, color, 'color'));
      });
      els.board.appendChild(group);
    });
  }

  // Compacte rondetotaal-strook per speler (alleen in 'byColor').
  function renderRoundSummary(round) {
    var t0 = roundTotal(round.scores[0]);
    var t1 = roundTotal(round.scores[1]);
    els.roundSummary.innerHTML =
      '<span class="rs-label">Ronde ' + (viewRound + 1) + '</span>' +
      '<span>' + escapeHtml(playerLabel(0)) + ' <strong>' + t0 + '</strong></span>' +
      '<span>' + escapeHtml(playerLabel(1)) + ' <strong>' + t1 + '</strong></span>';
    els.roundSummary.hidden = false;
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

  // Tekent de historie-inhoud (zonder de zichtbaarheid te wijzigen).
  function drawHistory() {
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
    var clear = els.history.querySelector('.clear');
    if (clear) { clear.addEventListener('click', function () { state.history = []; persist(); drawHistory(); }); }
  }

  // Knop "Historie": open/dicht klappen; bij openen de inhoud (her)tekenen.
  function toggleHistory() {
    if (els.history.hidden === false) { els.history.hidden = true; return; }
    drawHistory();
    els.history.hidden = false;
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
  els.showHistory.addEventListener('click', toggleHistory);
  els.viewToggle.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('button[data-mode]') : null;
    if (!btn) { return; }
    state.viewMode = btn.getAttribute('data-mode');
    persist(); render();
  });

  render();

  // Service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline-first is best-effort */ });
    });
  }
}
