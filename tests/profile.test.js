import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const P = await import('../src/engine/profile.js');
const { createGame, runNextPhase, sendGift } = await import('../src/engine/simulation.js');
const { runPrequel } = await import('../src/engine/prequel.js');
const { PRESETS } = await import('../src/data/presets.js');

const play = (id, seed, before) => {
  const p = PRESETS[id];
  const g = createGame(structuredClone(p.tributes), { arena: p.arena, gameNumber: p.gameNumber }, seed);
  runPrequel(g, p);
  before?.(g);
  while (!g.finished) runNextPhase(g);
  return g;
};

test('bets pay out at their odds, achievements unlock, victors enter the Hall', () => {
  const prof = P.loadProfile();
  assert.equal(prof.coins, 100);
  let g;
  const p74 = PRESETS['74th'];
  g = createGame(structuredClone(p74.tributes), { arena: '74th' }, 9); runPrequel(g, p74);
  const odds = g.tributes.map(t => P.oddsFor(g, t));
  assert.ok(odds.every(o => o >= 1.5 && o <= 60));
  const career = g.tributes.find(t => t.name === 'Cato'); const d12 = g.tributes.find(t => t.district === 11 && t.gender === 'Female');
  assert.ok(P.oddsFor(g, career) < P.oddsFor(g, d12));
  P.placeBet(prof, g, career.id, 50);
  while (!g.finished) runNextPhase(g);
  const res = P.recordGame(prof, g);
  assert.equal(res.bets.length, 1);
  assert.equal(prof.coins, 50 + (res.bets[0].won ? Math.round(50 * res.bets[0].odds) : 0));
  assert.ok(res.achievements.includes('first'));
  assert.equal(prof.hall.length, g.victors.length);
  assert.equal(P.recordGame(prof, g), null, 'a Games is only recorded once');
});

test('the Daily Reaping is the same Games for everyone', () => {
  const seed = P.dailySeed('2026-12-08');
  assert.equal(seed, P.dailySeed('2026-12-08'));
  assert.notEqual(seed, P.dailySeed('2026-12-09'));
  const a = play(P.dailyPreset('2026-12-08'), seed), b = play(P.dailyPreset('2026-12-08'), seed);
  assert.deepEqual(a.victors, b.victors);
  assert.equal(a.phases.length, b.phases.length);
});

test('parachutes bought with coins land in the next phase; cosmetics can be bought and equipped', () => {
  const g = play('74th', 4, g => { runNextPhase(g); const t = g.tributes.find(x => x.alive); sendGift(g, t.id, 'medicine'); });
  assert.ok(g.phases[1].events.some(e => e.playerGift));
  const prof = P.loadProfile(); prof.coins = 1000;
  assert.ok(P.buyCosmetic(prof, 'gold-mockingjay'));
  P.equip(prof, 'gold-mockingjay');
  assert.equal(prof.equipped.frame, 'gold-mockingjay');
  assert.ok(!P.buyCosmetic(prof, 'gold-mockingjay'));
});
