import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const { newChronicle, skipYear, LAST_YEAR, yearSettings, recordYear: recordYearFn } = await import('../src/engine/chronicle.js');

test('a chronicle that starts at the 50th runs through the canon years into the 76th', () => {
  let c = newChronicle(50);
  c.rebellionFrom = null;
  let guard = 0;
  while (c.year <= 76 && guard++ < 40) { c = skipYear(c); c.rebellionFrom = null; c.unrest = 0; }
  const years = c.history.map(h => h.year);
  assert.deepEqual(years.slice(0, 27), Array.from({ length: 27 }, (_, i) => 50 + i));
  assert.equal(c.history[0].tributes, 48);
});

test('a forced rebellion ends the chronicle at the chosen Games', () => {
  let c = newChronicle(76); c.forceRebellionAt = 80; c.rebellionFrom = null;
  while (!c.ended && !c.complete) { c = skipYear(c); c.rebellionFrom = null; c.unrest = 0; }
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

test('the player can name the Mockingjay, or leave it to fate', () => {
  let c = newChronicle(76); c.forceRebellionAt = 79; c.rebellionFrom = null;
  c.mockingjayMode = 'chosen'; c.mockingjayPick = ['Katniss Everdeen|12'];
  while (!c.ended && !c.complete) c = skipYear(c);
  assert.deepEqual(c.mockingjays.map(v => v.name), ['Katniss Everdeen']);
  assert.match(c.events.find(e => e.kind === 'rebellion').text, /^Katniss Everdeen became the Mockingjay/);

  for (let run = 0; run < 10; run++) {
    let f = newChronicle(76); f.forceRebellionAt = 80; f.rebellionFrom = null;
    while (!f.ended && !f.complete) f = skipYear(f);
    assert.ok(f.mockingjays.length >= 1 && f.mockingjays.length <= 2);
    assert.ok(f.mockingjays.every(m => f.history.some(h => h.victors.some(v => v.name === m.name))));
  }
});

test('after the failed rebellion of the 75th, District 13 falls and joins the Games', () => {
  const c = newChronicle(76);
  const s = yearSettings(c);
  assert.equal(s.roster.length, 26);
  assert.ok(s.roster.some(t => t.district === 13));
  assert.ok(c.events.some(e => e.kind === 'd13' && e.year === 75));

  let d = newChronicle(50); d.rebellionFrom = null;
  let guard = 0;
  while (d.year < 76 && guard++ < 40) { d = skipYear(d); d.rebellionFrom = null; d.unrest = 0; }
  assert.ok(d.events.some(e => e.kind === 'd13'));
  assert.equal(yearSettings(d).roster.filter(t => t.district === 13).length, 2);
  assert.ok(d.history.find(h => h.year === 74));
});

test('Haymitch\'s promise to Lenore Dove bends the timeline toward rebellion; unrest and news fill the years', () => {
  let c = newChronicle(50); c.rebellionFrom = null;
  const before = c.unrest;
  // pretend Haymitch won the 50th
  const g = { settings: { gameNumber: 50, title: 'The 50th Hunger Games' }, victors: [0], timeline: [], tributes: [
    { name: 'Haymitch Abernathy', district: 12, gender: 'Male', portrait: '', kills: [], defiance: 1, promises: ['Maysilee Donner'] },
    { name: 'Maysilee Donner', district: 12, gender: 'Female', kills: [], defiance: 0 },
  ] };
  c = recordYearFn(c, g);
  assert.ok(c.events.some(e => e.kind === 'promise' && /Lenore Dove/.test(e.text) && /reaped again/.test(e.text)));
  assert.ok(c.rebellionFrom >= 62 && c.rebellionFrom <= 99);
  assert.ok(c.unrest > before);
  assert.equal(c.promise.by, 'Haymitch Abernathy');
  assert.ok(c.events.some(e => e.kind === 'news' && e.year === 50));
  // A whole skipped timeline keeps unrest in range and always has news
  let d = newChronicle(76);
  while (!d.complete && !d.ended) { d = skipYear(d); assert.ok(d.unrest >= 0 && d.unrest <= 100); }
  assert.ok(d.events.filter(e => e.kind === 'news').length >= 1);
});

test('victors come back as veterans with traits and scars', async () => {
  const { applyVeterans } = await import('../src/engine/chronicle.js');
  let c = newChronicle(76); c.rebellionFrom = null;
  c = skipYear(c); c.rebellionFrom = null; c.unrest = 0;
  const v = c.history.at(-1).victors[0];
  const vet = c.veterans[`${v.name}|${v.district}`];
  assert.ok(vet && vet.games.includes(76) && (vet.traits.length || vet.scars.length));
  const [r] = applyVeterans(c, [{ name: v.name, district: v.district, gender: v.gender, archetype: 'Fighter' }]);
  assert.deepEqual(r.traits, vet.traits);
  assert.ok(r.statBonus && typeof r.startSanity === 'number');
});

test('the rebellion builds a war: every district has a part, Snow or his heir is executed, Coin falls', async () => {
  const { buildWar } = await import('../src/engine/war.js');
  for (const [president, d13] of [['Coriolanus Snow', 76], ['Aurelia Vane', null]]) {
    const c = { started: 'x', year: 90, president, district13From: d13, history: [{ year: 80, victors: [{ name: 'Test Victor', district: 4 }] }], mockingjays: [{ name: 'Jay Bird', district: 7, gender: 'Female' }], events: [{ year: 90, kind: 'rebellion' }] };
    const w = buildWar(c);
    assert.equal(w.districts.length, d13 ? 13 : 12);
    assert.deepEqual([...new Set(w.districts.map(d => d.district))].sort((a, b) => a - b), Array.from({ length: d13 ? 13 : 12 }, (_, i) => i + 1));
    assert.ok(w.execution.some(t => /shot Alma Coin|shot Coin|Coin through the heart/.test(t)));
    assert.ok(w.execution.join(' ').includes(president.split(' ').slice(-1)[0]));
    assert.deepEqual(buildWar(c), w, 'the same war every time');
  }
});
