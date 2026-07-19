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
  { name: 'isValidGame: createEmptyGame() is geldig',
    actual: function () {
      return isValidGame(createEmptyGame());
    }, expected: true },
  { name: 'isValidGame: leeg object is ongeldig',
    actual: function () {
      return isValidGame({});
    }, expected: false },
  { name: 'isValidGame: null is ongeldig',
    actual: function () {
      return isValidGame(null);
    }, expected: false },
  { name: 'isValidGame: rounds met verkeerde vorm/lengte is ongeldig',
    actual: function () {
      return isValidGame({ rounds: [1, 2] });
    }, expected: false },
  { name: 'isValidGame: ontbrekende expeditiekleur in scores is ongeldig',
    actual: function () {
      var g = createEmptyGame();
      delete g.rounds[0].scores[0].geel;
      return isValidGame(g);
    }, expected: false },
];

if (typeof module !== 'undefined' && module.exports) { module.exports = { APP_TESTS: APP_TESTS }; }
