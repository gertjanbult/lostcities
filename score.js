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
