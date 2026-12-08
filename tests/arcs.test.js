import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, runNextPhase } from '../src/engine/simulation.js';
import { runPrequel } from '../src/engine/prequel.js';
import { PRESETS } from '../src/data/presets.js';
import { buildVictory, answerQuestion, buildVillage, defaultAnswer } from '../src/engine/victory.js';

function play(presetId, seed) {
  const p = PRESETS[presetId];
  const g = createGame(p.tributes, { arena: p.arena, gameNumber: p.gameNumber, ruleChange: p.ruleChange, bonds: structuredClone(p.bonds) }, seed);
  const stages = runPrequel(g, p);
  let guard = 0;
  while (!g.finished && guard++ < 200) runNextPhase(g);
  return { g, stages };
}

test('every Games gets story arcs, goodbyes, and no romance for the youngest tributes', () => {
  const kinds = new Set();
  let nights = 0, asides = 0;
  for (const id of ['74th', '75th', '50th', 'custom']) {
    for (let seed = 1; seed <= 25; seed++) {
      const { g, stages } = play(id, seed);
      assert.ok(g.arcs.length >= 2, `${id} ${seed} has arcs`);
      const gb = stages.find(s => s.key === 'goodbyes');
      assert.ok(gb && gb.events.length === g.arcs.length, `${id} ${seed} goodbyes`);
      gb.events.forEach(e => assert.ok(!/\{[A-Za-z.]+\}/.test(e.text), `unfilled: ${e.text}`));
      g.arcs.forEach(a => {
        kinds.add(a.kind);
        if (a.kind === 'lovers' || a.kind === 'crush') a.ids.forEach(x => assert.ok(!['Rue', 'Louella McCoy'].includes(g.tributes[x].name)));
      });
      const evs = g.phases.flatMap(p => p.events);
      nights += evs.filter(e => e.arc && e.arc !== 'feud').length;
      asides += evs.filter(e => e.arc).length;
      evs.filter(e => e.arc).forEach(e => assert.ok(!/\{[A-Za-z.]+\}/.test(e.text), `unfilled: ${e.text}`));
    }
  }
  for (const k of ['lovers', 'leftBehind', 'protector', 'feud', 'siblings']) assert.ok(kinds.has(k), k);
  assert.ok(nights > 50 && asides > 50, `arc scenes ${nights}/${asides}`);
});

test('Haymitch leaves Lenore Dove behind and protects Louella in the 50th', () => {
  const { g, stages } = play('50th', 3);
  const hay = g.tributes.find(t => t.name === 'Haymitch Abernathy');
  assert.ok(g.arcs.some(a => a.kind === 'leftBehind' && a.ids[0] === hay.id && a.home === 'Lenore Dove Baird'));
  assert.ok(g.arcs.some(a => a.kind === 'protector' && a.ids[0] === hay.id));
  assert.ok(stages.find(s => s.key === 'goodbyes').events.some(e => /sweetheart/.test(e.text)));
});

test('arcs reach the victor interview and the Victors\' Village', () => {
  let asked = 0, endings = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { g } = play(seed % 2 ? '74th' : '50th', seed);
    const story = buildVictory(g);
    const v = g.tributes[g.victors[0]];
    const q = story.questions.find(x => x.key === 'home');
    g.victory = { answers: {}, lines: {} };
    if (q) {
      asked++;
      const text = answerQuestion(g, g.victory, q, defaultAnswer(g, v, 'home'));
      assert.ok(text && text.length > 10, `answer ${seed}`);
    }
    const village = buildVillage(g);
    if (village.some(l => /came home to|married|kept the promise|never forgave|came home alone|outlived the feud|never married|visits/.test(l))) endings++;
  }
  assert.ok(asked >= 5, `asked ${asked}`);
  assert.ok(endings > 10, `endings ${endings}`);
});
