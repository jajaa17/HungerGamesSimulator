import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, runNextPhase } from '../src/engine/simulation.js';
import { runPrequel } from '../src/engine/prequel.js';
import { PRESETS } from '../src/data/presets.js';
import { HAZARDS } from '../src/engine/hazards.js';

const play = (id, seed) => {
  const p = PRESETS[id];
  const g = createGame(structuredClone(p.tributes), { arena: p.arena, gameNumber: p.gameNumber, bonds: structuredClone(p.bonds) }, seed);
  runPrequel(g, p);
  let guard = 0;
  while (!g.finished && guard++ < 500) runNextPhase(g);
  return g;
};
const texts = g => g.phases.flatMap(ph => ph.events.map(e => e.text)).join('\n');

test('Brainrot Edition: 24 tributes, Triple T in District 12, every portrait set', () => {
  const p = PRESETS.brainrot;
  assert.equal(p.gameNumber, 67);
  assert.equal(p.tributes.length, 24);
  assert.equal(p.tributes.find(t => t.name === 'Tung Tung Tung Sahur').district, 12);
  assert.ok(p.tributes.every(t => /^https:\/\//.test(t.portrait)));
  for (let d = 1; d <= 12; d++) assert.equal(p.tributes.filter(t => t.district === d).length, 2);
});

test('Brainrot Edition plays to a victor with meme events and no leftover tokens', () => {
  let memes = 0;
  for (let s = 1; s <= 20; s++) {
    const g = play('brainrot', s);
    assert.ok(g.finished && g.victors.length >= 1);
    const all = texts(g);
    assert.doesNotMatch(all, /\{[A-Za-z.]+\}/);
    if (/tung|Tralalero|crocodile|espresso|sneaker|banana|chat|beanie/i.test(all)) memes++;
  }
  assert.ok(memes >= 18);
});

test('brainrot hazards and mishaps stay out of the canon Games', () => {
  const br = HAZARDS.filter(h => h.games === 'brainrot').map(h => h.name);
  assert.ok(br.length >= 4);
  for (let s = 1; s <= 6; s++) {
    const all = texts(play('74th', s));
    assert.doesNotMatch(all, /crocodile bomber|Tung Tung mutts|espresso|banana peel|sneaker shark/i);
  }
});
