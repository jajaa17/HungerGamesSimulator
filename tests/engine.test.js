import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, runNextPhase } from '../src/engine/simulation.js';
import { runPrequel } from '../src/engine/prequel.js';
import { buildMemoir, buildRetribution, capitolBroadcast } from '../src/engine/epilogue.js';
import { PRESETS } from '../src/data/presets.js';

function play(presetId, seed, extra = {}) {
  const p = PRESETS[presetId];
  const g = createGame(p.tributes, { arena: p.arena, gameNumber: p.gameNumber, ruleChange: p.ruleChange, bonds: structuredClone(p.bonds), ...extra }, seed);
  const stages = runPrequel(g, p);
  const phases = [];
  let guard = 0;
  while (!g.finished && guard++ < 200) phases.push(runNextPhase(g));
  return { g, stages, phases };
}

for (const id of ['74th', '75th', '50th', 'custom']) {
  test(`${id} games always finish with a victor and every death is accounted for`, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { g, phases } = play(id, seed);
      assert.ok(g.finished, 'finished');
      assert.ok(g.victors.length >= 1 && g.victors.length <= 2);
      const dead = g.tributes.filter(t => !t.alive);
      assert.equal(dead.length, g.tributes.length - g.victors.length);
      // every death appears in exactly one phase's death list and one ceremony
      const phaseDeaths = phases.flatMap(p => p.deaths);
      assert.equal(new Set(phaseDeaths).size, dead.length);
      const ceremonyDeaths = g.ceremonies.flatMap(c => c.fallen);
      assert.equal(ceremonyDeaths.length, dead.length);
      // every death is attached to an event (so its cannon can fire)
      const eventDeaths = phases.flatMap(p => p.events.flatMap(e => e.deaths));
      assert.equal(eventDeaths.length, dead.length);
      // no tokens left unfilled
      phases.forEach(p => p.events.forEach(e => assert.ok(!/\{[A-Z]/.test(e.text) && !/\[[^\]]*\|/.test(e.text), e.text)));
      const memoir = buildMemoir(g).join(' ');
      assert.ok(memoir.length > 100);
      buildRetribution(g); capitolBroadcast(g);
    }
  });
}

test('Careers dominate the 74th Games over many runs', () => {
  let careerWins = 0, total = 0, careerKills = 0, kills = 0;
  for (let seed = 100; seed < 400; seed++) {
    const { g } = play('74th', seed);
    total++;
    if (g.victors.some(id => g.tributes[id].career)) careerWins++;
    g.tributes.forEach(t => { kills += t.kills.length; if (t.career) careerKills += t.kills.length; });
  }
  console.log('career win rate', (careerWins / total).toFixed(2), 'career kill share', (careerKills / kills).toFixed(2));
  assert.ok(careerWins / total > 0.3);
});

test('two fated victors are both crowned', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { g } = play('50th', seed, { fatedVictors: [44, 46] });
    assert.deepEqual([...g.victors].sort(), [44, 46], `seed ${seed}`);
  }
});

test('a fated victor always wins', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { g } = play('74th', seed, { fatedVictor: 21 });
    assert.ok(g.victors.includes(21), `seed ${seed}`);
  }
});
