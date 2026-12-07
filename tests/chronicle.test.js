import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const { newChronicle, skipYear, LAST_YEAR } = await import('../src/engine/chronicle.js');

test('a chronicle that starts at the 50th runs through the canon years into the 76th', () => {
  let c = newChronicle(50);
  c.rebellionFrom = null;
  let guard = 0;
  while (c.year <= 76 && guard++ < 40) c = skipYear(c);
  const years = c.history.map(h => h.year);
  assert.deepEqual(years.slice(0, 27), Array.from({ length: 27 }, (_, i) => 50 + i));
  assert.equal(c.history[0].tributes, 48);
});

test('a forced rebellion ends the chronicle at the chosen Games', () => {
  let c = newChronicle(76); c.forceRebellionAt = 80; c.rebellionFrom = null;
  while (!c.ended && !c.complete) c = skipYear(c);
  assert.equal(c.ended, 'rebellion');
  assert.equal(c.history.at(-1).year, 80);
});

test('a chronicle can be skipped all the way to the 100th, and Snow dies first', () => {
  for (let run = 0; run < 15; run++) {
    let c = newChronicle();
    let guard = 0;
    while (!c.complete && !c.ended && guard++ < 40) c = skipYear(c);
    assert.ok(c.complete || c.ended === 'rebellion');
    if (c.complete) {
      assert.equal(c.history.at(-1).year, LAST_YEAR);
      assert.notEqual(c.president, 'Coriolanus Snow');
    }
    if (c.ended) assert.ok(c.mockingjays.length >= 1);
  }
});
