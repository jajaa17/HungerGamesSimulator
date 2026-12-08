import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, runNextPhase } from '../src/engine/simulation.js';
import { runPrequel } from '../src/engine/prequel.js';
import { buildMemoir, buildRetribution, capitolBroadcast } from '../src/engine/epilogue.js';
import { PRESETS } from '../src/data/presets.js';
import { queueOrder, finalJudgement } from '../src/engine/control.js';
import { HAZARDS } from '../src/engine/hazards.js';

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
      // (a tribute who died before the Games has no arena phase, ceremony or cannon)
      const arenaDead = dead.filter(t => t.death.day > 0);
      const phaseDeaths = phases.flatMap(p => p.deaths);
      assert.equal(new Set(phaseDeaths).size, arenaDead.length);
      const ceremonyDeaths = g.ceremonies.flatMap(c => c.fallen);
      assert.equal(ceremonyDeaths.length, arenaDead.length);
      // every death is attached to an event (so its cannon can fire)
      const eventDeaths = phases.flatMap(p => p.events.flatMap(e => e.deaths));
      assert.equal(eventDeaths.length, arenaDead.length);
      // no tokens left unfilled
      phases.forEach(p => p.events.forEach(e => assert.ok(!/\{[A-Z]/.test(e.text) && !/\[[^\]]*\|/.test(e.text) && !/undefined|NaN/.test(e.text), e.text)));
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

test('Control Room orders run and the AI President judges the Gamemaker', () => {
  let executed = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const p = PRESETS['74th'];
    const g = createGame(p.tributes, { arena: '74th', gameNumber: 74, controlRole: 'gamemaker', headGamemaker: 'Seneca Crane' }, seed);
    runPrequel(g, p);
    const phases = [];
    let i = 0;
    while (!g.finished && i++ < 200) {
      const alive = g.tributes.filter(t => t.alive);
      const pick = () => alive[Math.floor(Math.random() * alive.length)].id;
      if (i === 2) queueOrder(g, { type: 'hazard', hazard: HAZARDS[i % HAZARDS.length].id, target: pick() });
      if (i === 3) queueOrder(g, { type: 'strike', target: pick() });
      if (i === 4) queueOrder(g, { type: 'confront', target: alive[0].id, target2: alive[alive.length - 1].id });
      if (i === 5) { queueOrder(g, { type: 'feast' }); queueOrder(g, { type: 'rulechange' }); }
      if (i === 6) { queueOrder(g, { type: 'spare', target: pick() }); queueOrder(g, { type: 'gift', target: pick() }); queueOrder(g, { type: 'punish', district: 12 }); queueOrder(g, { type: 'blockSponsors', target: pick() }); }
      phases.push(runNextPhase(g));
    }
    assert.ok(g.finished);
    const dead = g.tributes.filter(t => !t.alive && t.death.day > 0).length;
    assert.equal(phases.flatMap(p => p.events.flatMap(e => e.deaths)).length, dead);
    const j = finalJudgement(g);
    assert.ok(j && j.lines.length);
    if (j.executed) executed++;
  }
  console.log('gamemakers executed', executed, 'of 40');
});

test('main characters get spotlight fights', () => {
  let spot = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { phases } = play('74th', seed, { mainCharacters: [23, 22] });
    phases.forEach(p => p.events.forEach(e => { if (e.spotlight) { spot++; assert.ok(e.spotlight.beats.length >= 2 && e.spotlight.outcome); } }));
  }
  assert.ok(spot > 10);
});

test('memoir reads cleanly in first person', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const p = PRESETS[['74th', '75th', '50th'][seed % 3]];
    const g = createGame(p.tributes, { arena: p.arena, ruleChange: p.ruleChange, mainCharacters: [0, 3] }, seed);
    runPrequel(g, p);
    while (!g.finished) runNextPhase(g);
    const m = buildMemoir(g).join(' ');
    assert.doesNotMatch(m, /betrayed I\b|\(unnamed\)|Rule change:|undefined|NaN/);
  }
});

test('interactive prequel leaves interviews for the player, and the parade knows each costume', () => {
  const p = PRESETS['74th'];
  const g = createGame(p.tributes, { arena: p.arena }, 9);
  const stages = runPrequel(g, p, { interactive: true });
  const iv = stages.find(s => s.key === 'interviews');
  assert.equal(iv.events.length, 0);
  assert.ok(stages.find(s => s.key === 'parade').events.filter(e => e.district).every(e => e.costume));
});

test('two-victor Games crown exactly two, with or without fated picks', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { g } = play(["74th", "75th", "50th"][seed % 3], seed, { victorCount: 2 });
    assert.ok(g.finished);
    assert.equal(g.victors.length, 2);
    assert.equal(g.tributes.filter(t => t.alive).length, 2);
  }
});

test('random two-victor pairs make sense: district partners or allies, crowned together', () => {
  let same = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const { g } = play(['74th', '50th', 'custom'][seed % 3], seed, { victorCount: 2 });
    assert.deepEqual([...g.victors].sort(), [...g.destined].sort());
    const [a, b] = g.victors.map(id => g.tributes[id]);
    if (a.district === b.district) same++;
    else assert.ok(a.career === b.career || g.bonds.some(x => x.ids?.includes(a.id) && x.ids?.includes(b.id)));
  }
  assert.ok(same >= 8);
});

test('a parade chariot accident sends a body double into the Games (always Louella in the 50th)', () => {
  const p50 = PRESETS['50th'];
  const g = createGame(p50.tributes, { arena: p50.arena, gameNumber: 50 }, 3);
  const stages = runPrequel(g, p50);
  const lou = g.tributes.find(t => t.name === 'Louella McCoy');
  assert.ok(lou.bodyDouble);
  assert.ok(stages.find(s => s.key === 'parade').events.some(e => /chariot/.test(e.text) && e.ids.includes(lou.id)));
  while (!g.finished) runNextPhase(g);
  const m = buildMemoir(g).join(' ');
  if (!g.victors.includes(lou.id)) assert.match(m, /Louella McCoy never even reached the arena|The one we called Louella McCoy/);

  const p = PRESETS['74th'];
  const h = createGame(p.tributes, { arena: p.arena, mainCharacters: [0] }, 4);
  runPrequel(h, p, { accident: true });
  const d = h.tributes.find(t => t.bodyDouble);
  assert.ok(d && !d.career && d.id !== 0);
});

test('plot armour keeps main characters alive until only they remain', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { g } = play('74th', seed, { mainCharacters: [5, 17], plotArmour: true });
    assert.ok(g.finished);
    assert.ok(g.victors.every(id => [5, 17].includes(id)));
    const deaths = g.tributes.filter(t => !t.alive).sort((a, b) => a.death.order - b.death.order);
    const firstMainDeath = deaths.findIndex(t => [5, 17].includes(t.id));
    if (firstMainDeath >= 0) assert.equal(firstMainDeath, deaths.length - 1);
  }
});

test('the President can rig the winner; a Gamemaker who rigs it anyway angers him', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const p = PRESETS['74th'];
    const g = createGame(p.tributes, { arena: '74th', controlRole: 'president' }, seed);
    runPrequel(g, p);
    runNextPhase(g); runNextPhase(g);
    const pickT = g.tributes.find(t => t.alive && !t.career);
    queueOrder(g, { type: 'crown', target: pickT.id });
    while (!g.finished) runNextPhase(g);
    assert.deepEqual(g.victors, [pickT.id]);
  }
  const p = PRESETS['74th'];
  const g = createGame(p.tributes, { arena: '74th', controlRole: 'gamemaker' }, 7);
  runPrequel(g, p);
  runNextPhase(g);
  const t = g.tributes.find(x => x.alive);
  const before = g.control.displeasure;
  queueOrder(g, { type: 'crownDefy', target: t.id });
  runNextPhase(g);
  assert.ok(g.control.displeasure >= before + 3);
  assert.ok(g.settings.fatedVictors.includes(t.id));
});

test('Quarter Quells open with the card: doubled 50th, victors in the 75th, a new twist for the 100th', async () => {
  const { quellCard } = await import('../src/engine/prequel.js');
  assert.match(quellCard(50, {}).text, /twice as many tributes/);
  assert.match(quellCard(50, {}).slogan, /Double the tributes/);
  assert.match(quellCard(75, { victorsReaped: true }).text, /existing pool of victors/);
  assert.match(quellCard(100, { quell: { title: 'X', text: 'Each district shall vote.' } }).text, /^On the hundredth anniversary, each district shall vote/);
  assert.equal(quellCard(74, {}), null);
  const p = PRESETS['50th'];
  const g = createGame(p.tributes, { arena: p.arena, gameNumber: 50 }, 2);
  const stages = runPrequel(g, p);
  assert.ok(stages[0].events[0].quell);
});

test('a saved game continues exactly where it left off', async () => {
  const { serialize, deserialize } = await import('../src/engine/save.js');
  const p = PRESETS['74th'];
  const a = createGame(p.tributes, { arena: p.arena, controlRole: 'gamemaker' }, 42);
  runPrequel(a, p);
  for (let i = 0; i < 4; i++) runNextPhase(a);
  const copy = deserialize(serialize({ game: a, screen: 'arena' })).game;
  assert.ok(copy.control.blocked instanceof Set);
  while (!a.finished) runNextPhase(a);
  while (!copy.finished) runNextPhase(copy);
  assert.deepEqual(copy.victors, a.victors);
  assert.equal(copy.phases.length, a.phases.length);
  assert.equal(copy.phases.at(-1).events.map(e => e.text).join('|'), a.phases.at(-1).events.map(e => e.text).join('|'));
});

test("director's cut: marked tributes die next phase, and the winner can change mid-Games", () => {
  for (let seed = 1; seed <= 10; seed++) {
    const p = PRESETS['74th'];
    const g = createGame(p.tributes, { arena: p.arena, director: true }, seed);
    runPrequel(g, p);
    runNextPhase(g); runNextPhase(g);
    const alive = g.tributes.filter(t => t.alive);
    const doomed = alive.slice(0, 2).map(t => t.id);
    const winner = alive.at(-1).id;
    g.doomed = [...doomed];
    g.settings.fatedVictors = [winner];
    runNextPhase(g);
    assert.ok(doomed.every(id => !g.tributes[id].alive));
    while (!g.finished) runNextPhase(g);
    assert.deepEqual(g.victors, [winner]);
  }
});

test('rare deaths before the arena: parade, training, illness and the launch-plate mine', () => {
  for (const kind of ['parade', 'training', 'illness']) {
    const p = PRESETS['74th'];
    const g = createGame(structuredClone(p.tributes), { arena: p.arena }, 77);
    const stages = runPrequel(g, p, { preDeath: kind });
    const pre = g.tributes.filter(t => t.death?.day === 0 && !t.bodyDouble);
    assert.equal(pre.length, 1, kind);
    const t = pre[0];
    assert.ok(!['Katniss Everdeen', 'Peeta Mellark', 'Rue'].includes(t.name));
    // they never reach the later stages or the arena
    assert.ok(!stages.find(s => s.key === 'scores').events.some(e => e.ids.includes(t.id)));
    assert.ok(!stages.find(s => s.key === 'interviews').order.includes(t.id));
    while (!g.finished) runNextPhase(g);
    assert.ok(!g.phases.some(ph => ph.events.some(e => e.ids?.includes(t.id))));
    assert.ok(buildMemoir(g).join(' ').includes('before the gong') || buildMemoir(g).join(' ').includes('never even reached'));
  }
  const p = PRESETS['74th'];
  const g = createGame(structuredClone(p.tributes), { arena: p.arena }, 5);
  runPrequel(g, p);
  g.forcePlateMine = true;
  const bb = runNextPhase(g);
  assert.ok(bb.plateMine && bb.plateMine.at >= 12 && bb.plateMine.at <= 48);
  assert.equal(g.tributes[bb.plateMine.id].alive, false);
  assert.ok(bb.events.some(e => e.deaths.includes(bb.plateMine.id)));
});

test('after the Games: recap, crowning, Caesar\'s interview, parade and Victors\' Village', async () => {
  const V = await import('../src/engine/victory.js');
  const keys = Object.keys(V.POST_ANSWERS);
  for (const id of ['74th', '50th', '75th']) {
    for (let seed = 1; seed <= 12; seed++) {
      const { g } = play(id, seed);
      const story = V.buildVictory(g);
      assert.ok(story.recap.reel.length >= 1 && story.questions.length >= 2);
      const vic = (g.victory = { idx: 0 });
      story.questions.forEach((q, i) => V.answerQuestion(g, vic, q, keys[(seed + i) % keys.length]));
      const verdict = V.closeInterview(g, vic);
      assert.ok(verdict.lines.length >= 1);
      const all = [story.recap.intro, story.recap.outro, ...story.recap.reel.map(x => x.text), ...story.crowning.lines, ...story.questions.map(q => q.caesar), ...Object.values(vic.lines), ...verdict.lines, ...V.buildParade(g), ...V.buildVillage(g)].join(' ');
      assert.ok(!/undefined|NaN|\{[A-Z]/.test(all), all.match(/.{40}(undefined|NaN|\{[A-Z]).{20}/)?.[0]);
    }
  }
  // Telling the truth marks the victor; Haymitch's village line keeps his promise
  const { g } = play('50th', 3);
  const v = g.tributes[g.victors[0]];
  const before = v.defiance;
  const vic = (g.victory = {});
  V.buildVictory(g).questions.forEach(q => V.answerQuestion(g, vic, q, 'truth'));
  V.closeInterview(g, vic);
  assert.equal(v.defiance, before + 1);
});

test('plot armour never stalls the Games with fated victors or Two Victors (issue #1)', () => {
  const p = PRESETS['74th'];
  const id = n => p.tributes.findIndex(t => t.name === n);
  const setups = [
    { victorCount: 1, main: ['Rue'], fated: ['Cato'] },
    { victorCount: 2, main: ['Rue'], fated: ['Cato', 'Clove'] },
    { victorCount: 2, main: ['Katniss Everdeen', 'Peeta Mellark'], fated: [] },
    { victorCount: 2, main: ['Rue'], fated: [] },
    { victorCount: 1, main: ['Rue', 'Thresh'], fated: [] },
  ];
  for (const s of setups) {
    s.main.concat(s.fated).forEach(n => assert.ok(id(n) >= 0, n));
    for (let seed = 1; seed <= 40; seed++) {
      const g = createGame(p.tributes, { arena: p.arena, gameNumber: 74, bonds: structuredClone(p.bonds), victorCount: s.victorCount, plotArmour: true,
        mainCharacters: s.main.map(id), fatedVictors: s.fated.map(id) }, seed);
      runPrequel(g, p);
      let n = 0;
      while (!g.finished && n++ < 300) runNextPhase(g);
      const tag = `${JSON.stringify(s)} seed ${seed}`;
      assert.ok(g.finished, `finished: ${tag}`);
      assert.ok(g.victors.length >= 1 && g.victors.length <= 2, `victors: ${tag}`);
      s.fated.slice(0, 2).forEach(n2 => assert.ok(g.victors.includes(id(n2)), `fated ${n2} wins: ${tag}`));
      assert.doesNotMatch(capitolBroadcast(g).join(' '), /undefined/);
    }
  }
});

test('a night with no deaths has no Fallen ceremony, only a quiet-sky line', () => {
  let quiet = 0;
  for (let s = 1; s <= 30; s++) {
    const p = PRESETS['74th'];
    const g = createGame(structuredClone(p.tributes), { arena: p.arena }, s);
    while (!g.finished) {
      const ph = runNextPhase(g);
      if (ph?.ceremony) assert.ok(ph.ceremony.fallen.length > 0);
      if (ph?.events.some(e => e.quietSky)) { quiet++; assert.equal(ph.ceremony, undefined); }
    }
  }
  assert.ok(quiet > 0);
});
