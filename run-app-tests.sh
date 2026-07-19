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
