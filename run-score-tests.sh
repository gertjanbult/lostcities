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
