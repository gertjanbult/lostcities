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
  ,{ name: 'roundTotal telt vijf expedities op',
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
];

if (typeof module !== 'undefined' && module.exports) { module.exports = { SCORE_TESTS: SCORE_TESTS }; }
