// After the arena: the recap, the crowning, Caesar's post-Games interview, the victor's
// parade and a life in the Victors' Village. The interview answers feed back into what
// President Snow does next (victor.defiance / g.defiance, read by buildRetribution).
import { makeRng } from './random.js';
import { fill } from './text.js';
import { ordinal } from './simulation.js';
import { DISTRICTS } from '../data/districts.js';
import { arcQuestion, arcAnswer, arcEnding } from './arcs.js';

const nm = t => t.name.replace(/ \(unnamed\)$/, '');

export const POST_ANSWERS = {
  grateful: { label: 'Grateful to the Capitol', hint: 'Thank the sponsors and the President. Safe.' },
  charm: { label: 'Charm & jokes', hint: 'Give Caesar and the crowd a show.' },
  grief: { label: 'Honour the fallen', hint: 'Speak for the ones who died. Moving, a little dangerous.' },
  love: { label: 'It was love', hint: 'The star-crossed lovers. Can cover up an act of defiance.' },
  truth: { label: 'Tell the truth', hint: 'Say what the arena really is. Snow will remember.' },
  numb: { label: 'Say almost nothing', hint: 'Stare through the cameras. The crowd calls it shock.' },
};

// Who mattered to the victor in the arena: an ally who died, the district partner, a promise.
function fallenFor(g, v) {
  if (!v) return null;
  const T = g.tributes;
  if (v.promises?.length) { const p = T.find(t => t.name === v.promises[0]); if (p && !p.alive) return p; }
  const may = v.name === 'Haymitch Abernathy' && T.find(t => t.name === 'Maysilee Donner' && !t.alive);
  if (may) return may;
  const rue = v.name === 'Katniss Everdeen' && T.find(t => t.name === 'Rue' && !t.alive);
  if (rue) return rue;
  const goodbye = g.phases.flatMap(p => p.events).find(e => e.goodbye && e.ids?.[1] === v.id);
  if (goodbye) return T[goodbye.ids[0]];
  return T.find(t => !t.alive && t.district === v.district && t.id !== v.id && !(t.death?.killer === v.id)) || null;
}

export function buildVictory(g) {
  const r = makeRng(g.seed + 31);
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const v = vs[0];
  const partner = vs[1] || null;
  const n = ordinal(g.settings.gameNumber);
  const pres = g.settings.president || 'Coriolanus Snow';
  const presS = pres.split(' ').slice(-1)[0];
  const evs = g.phases.flatMap(p => p.events.map(e => ({ ...e, label: p.label })));
  const forced = g.timeline.some(e => /forced the Gamemakers|Nightlock gambit/.test(e.text));
  const fallen = fallenFor(g, v);

  // ---- The recap: three hours of highlights, the victor on a throne beside Caesar ----
  const reel = [];
  const bb = g.phases.find(p => p.kind === 'bloodbath');
  if (bb) reel.push({ label: 'The Bloodbath', text: `The gong, the run for the Cornucopia, and ${bb.deaths.length} cannon${bb.deaths.length === 1 ? '' : 's'}. The Capitol audience gasped on cue.` });
  const mine = vs.flatMap(x => evs.filter(e => e.deaths.length && e.ids?.includes(x.id) && e.deaths.every(d => d !== x.id)));
  const saves = evs.filter(e => vs.some(x => e.ids?.includes(x.id)) && / saved |stepped in|pulled .* clear|between them/i.test(e.text));
  const goodbyes = evs.filter(e => e.goodbye && vs.some(x => e.ids?.includes(x.id)));
  [...goodbyes.slice(0, 1), ...saves.slice(0, 1), ...mine.slice(0, 3)].forEach(e => reel.push({ label: e.label, text: e.text }));
  const last = evs.filter(e => e.deaths.length).at(-1);
  if (last && !reel.some(x => x.text === last.text)) reel.push({ label: last.label, text: last.text });
  const recap = {
    key: 'recap', title: 'The Recap', subtitle: 'Three hours of highlights. The victor watches every death again, on a throne, with the cameras on their face.',
    intro: fill(r.pick([
      '{A} sat on the victor\'s throne beside Caesar Flickerman while the lights went down. The Capitol had cut the Games into a story, and {A} was its hero.',
      'The highlights began with the reaping. {A} made {A.self} keep {A.his} eyes on the screen; the cameras were waiting for {A.him} to look away.',
    ]), { A: v }, r),
    reel: reel.slice(0, 7),
    outro: fallen ? fill(r.pick([
      'When {B} came on the screen, the audience sighed. The camera cut to {A}\'s face to see if {A.he} would cry.',
      'They played {B}\'s death in slow motion. {A} did not look away, and the Capitol loved {A.him} for it.',
    ]), { A: v, B: fallen }, r) : 'When the anthem played, the screen showed every one of the fallen, one last time.',
  };

  // ---- The crowning ----
  const crowning = {
    key: 'crowning', title: 'The Crowning', subtitle: `President ${presS} crowns the victor in front of all of Panem.`,
    lines: [
      fill(partner
        ? `President ${pres} came onto the stage with an assistant carrying two crowns. He smiled at {A} and {B} for the cameras${forced ? ', but his eyes were cold. Nobody had ever forced his hand before' : ''}. He set one crown on each head.`
        : `President ${pres} came onto the stage himself, a white rose in his lapel. He set the crown on {A}'s head and turned {A.him} to face the cheering crowd. "Congratulations," he said, and only {A} could smell the blood on his breath.`, { A: v, B: partner }, r),
      r.pick(['The anthem played. Confetti fell like snow in the City Circle.', 'The crowd chanted the victor\'s name until the lights went out.', 'Every screen in Panem showed the same picture: the crown, the smile, the President\'s hand on a shoulder.']),
    ],
  };

  // ---- Caesar's post-Games interview ----
  const questions = [];
  if (partner && forced) questions.push({ key: 'win', caesar: fill(v.name === 'Katniss Everdeen' || partner.name === 'Katniss Everdeen'
    ? 'Caesar leaned in. "And the berries! Panem held its breath. Tell me, whose idea was that?"'
    : 'Caesar leaned in. "You two refused to fight each other at the end. Panem has never seen anything like it. What was going through your heads?"', { A: v, B: partner }, r) });
  else questions.push({ key: 'win', caesar: fill(r.pick(['"When did you know?" Caesar asked. "The moment you knew you were going home."', '"Take us back to the end," Caesar said softly. "What were you thinking?"']), { A: v }, r) });
  if (fallen) questions.push({ key: 'fallen', fallen: fallen.id, caesar: fill(fallen.name === 'Maysilee Donner'
    ? 'Caesar\'s voice dropped. "Maysilee Donner. You two were quite a team. Do you think about her?"'
    : fallen.name === 'Rue' ? 'Caesar\'s voice dropped. "The little girl from District 11. The flowers. Why did you do that?"'
      : '"We have to talk about {B}," Caesar said, and the screen behind him filled with {B.his} face.', { A: v, B: fallen }, r) });
  const aq = arcQuestion(g, v);
  if (aq && !(aq.arc.ids.includes(fallen?.id) && aq.arc.kind !== 'lovers')) questions.push(aq);
  questions.push({ key: 'next', caesar: r.pick(['"So what now?" Caesar asked, beaming. "What does a victor do with the rest of their life?"', '"And now you\'re going home," Caesar said. "Who\'s waiting for you?"']) });

  return { recap, crowning, questions, fallen: fallen?.id ?? null, forced };
}

const ANSWER_TEXT = {
  win: {
    grateful: ['"I knew I had the sponsors behind me," {A} said. "I wouldn\'t be here without the Capitol." The crowd purred.'],
    charm: ['{A} grinned. "Honestly, Caesar? When I saw your face on the screen in my head." The audience howled.'],
    grief: ['"I never knew," {A} said. "Not until the trumpets. I was waiting to die."'],
    love: ['"I couldn\'t lose {B}," {A} said, and took {B.his} hand. "I didn\'t care about anything else." Half the women in the audience were crying.', '"I just couldn\'t go home without {B}," {A} said, looking down. The audience melted.'],
    truth: ['"I knew when there was nobody left to kill," {A} said flatly. "That\'s how you win." Caesar laughed too loudly to cover it.'],
    numb: ['{A} looked at Caesar for a long moment. "I don\'t remember," {A.he} said. Caesar patted {A.his} knee and moved on.'],
  },
  fallen: {
    grateful: ['"{C} was brave," {A} said carefully. "The Games honour everyone who takes part."'],
    charm: ['{A} told a funny story about {C} instead, the kind that made the audience laugh and then go quiet.'],
    grief: ['"I think about {C} every minute," {A} said. "{C} should be sitting here. Not me." The audience didn\'t know whether to clap.'],
    love: ['"{C} helped keep us alive," {A} said. "So we could have this." {A.He} glanced at {B}. The audience sighed.'],
    truth: ['"{C} was killed so you would have something to watch," {A} said. The studio went silent. The broadcast cut to an advertisement.'],
    numb: ['{A} didn\'t answer. {A.His} hands were shaking. Caesar filled the silence gracefully, as he always did.'],
  },
  next: {
    grateful: ['"I\'ll mentor the next tributes with everything I have," {A} said. "District {A.d} is so proud to serve Panem."'],
    charm: ['"First, a very long bath," {A} said. "Then I\'m coming back for your suits, Caesar." The audience roared.'],
    grief: ['"I\'m going to visit the families," {A} said. "Every one of them."'],
    love: ['"Home," {A} said, and looked at {B}. "Together." The Capitol was already planning the wedding.'],
    truth: ['"Next year I\'ll sit in the mentor\'s chair and watch two more children die," {A} said. "That\'s what victors do." Caesar thanked {A.him} very quickly.'],
    numb: ['"Sleep," {A} said. "If they let me."'],
  },
};

// The auto answer: what this victor would say if the player lets Caesar run it.
export function defaultAnswer(g, v, qKey) {
  const partner = g.victors.length > 1;
  if (v.defiance > 1) return 'truth';
  if (qKey === 'home') return v.sanity < 30 ? 'numb' : 'love';
  if (partner && (qKey === 'win' || qKey === 'next')) return 'love';
  if (v.sanity < 30) return 'numb';
  if (qKey === 'fallen') return v.career ? 'grateful' : 'grief';
  return v.career || v.stats.charisma >= 7 ? 'charm' : 'grateful';
}

// Answer one question. Returns the line, and nudges the crowd and the President.
export function answerQuestion(g, vic, q, key) {
  const r = makeRng(g.seed + 41 + q.key.length * 7 + key.length);
  const T = g.tributes;
  const v = T[g.victors[0]];
  const partner = g.victors[1] != null ? T[g.victors[1]] : null;
  const k = key === 'love' && !partner && q.key !== 'fallen' ? 'grief' : key;
  const C = q.fallen != null ? T[q.fallen] : v;
  if (q.key === 'home' && q.arc) {
    const text = arcAnswer(g, v, q, key) || fill(r.pick(ANSWER_TEXT.next[k] || ANSWER_TEXT.next.grateful), { A: v, B: partner || v }, r);
    vic.answers = { ...(vic.answers || {}), home: key };
    vic.lines = { ...(vic.lines || {}), home: text };
    if (key === 'truth') v.defiance += 1;
    return text;
  }
  const text = fill(r.pick(ANSWER_TEXT[q.key][k]), { A: v, B: partner || v, C }, r);
  vic.answers = { ...(vic.answers || {}), [q.key]: k };
  vic.lines = { ...(vic.lines || {}), [q.key]: text };
  return text;
}

// After the last answer: how the Capitol took it, and what Snow decided.
export function closeInterview(g, vic) {
  if (vic.closed) return vic.verdict;
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const a = Object.values(vic.answers || {});
  const count = k => a.filter(x => x === k).length;
  const pres = (g.settings.president || 'Coriolanus Snow').split(' ').slice(-1)[0];
  const lines = [];
  let crowd = count('charm') * 2 + count('love') * 3 + count('grateful') + count('grief') - count('numb') - count('truth') * 2;
  if (count('truth')) { vs.forEach(v => { v.defiance += 1; }); lines.push(`President ${pres} watched the interview from his study and set down his teacup very gently. Someone in District ${vs[0].district} would pay for every honest word.`); }
  if (g.defiance && count('love') >= 2 && !count('truth')) {
    // Canon: Katniss sold the berries as love, and it was almost enough.
    const believed = (g.seed % 10) < 6;
    if (believed) { g.defiance = false; vs.forEach(v => { v.defiance = Math.max(0, v.defiance - 1); }); lines.push('The Capitol believed it: not rebellion, just two children in love. For now, the districts would be told the same.'); }
    else lines.push(`The Capitol bought the love story. President ${pres} did not. A white rose arrived at the train before it left.`);
  } else if (count('grateful') >= 2 && !count('truth')) { vs.forEach(v => { if (v.defiance > 0) v.defiance -= 1; }); lines.push('It was the interview the Capitol wanted. The Gamemakers sent flowers.'); }
  if (count('grief') >= 2) lines.push(`In District ${vs[0].district}, people watched the victor speak about the dead and did not cheer. They pressed three fingers to their lips.`);
  lines.unshift(crowd >= 5 ? 'The studio audience gave a standing ovation that lasted longer than some tributes had.' : crowd >= 2 ? 'Warm applause carried the victor off the stage.' : crowd >= 0 ? 'The applause was polite, and a little uncertain.' : 'The audience didn\'t know what to do. The band started playing early.');
  vic.closed = true;
  vic.verdict = { crowd, lines };
  return vic.verdict;
}

// The victor's parade and the journey home.
export function buildParade(g) {
  const r = makeRng(g.seed + 51);
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const v = vs[0];
  const d = v.district;
  const vic = g.victory || {};
  const love = Object.values(vic.answers || {}).filter(x => x === 'love').length >= 2;
  const ctx = { A: v, B: vs[1] || v };
  return [
    fill(vs.length > 1
      ? 'The chariot rolled out into the City Circle one more time. This time there were only two of them in it, {A} and {B}, crowned, in matching gold, while the crowd threw roses until the horses were wading through them.'
      : 'The chariot rolled out into the City Circle one more time. Last time there had been twenty others behind {A}. Now {A.he} rode alone, crowned, while the crowd threw roses until the horses were wading through them.', ctx, r),
    r.pick([`Capitol children wore paper crowns and District ${d} colours. Somebody had already printed ${nm(v)}'s face on scarves.`, `The Gamemakers projected the highlights onto the buildings as the chariot passed: the bloodbath, the kills, the crowning.`, `Fireworks in District ${d}'s colours burst over the Training Center.`]),
    love ? fill('{A} and {B} held hands the whole way round, because the cameras were watching, and because they were both afraid to let go.', ctx, r) : r.pick(['The victor waved, and smiled, and counted the seconds until it was over.', 'Every few yards, someone from the crowd reached out to touch the chariot, as if a victory was something you could catch.']),
    fill(r.pick([
      'Then the train home. District {A.d} was waiting at the station: the whole district, scrubbed clean, made to cheer by the Peacekeepers and cheering anyway.',
      'The train pulled into District {A.d} at dawn. Families of the dead tributes stood at the front of the crowd. {A} made {A.self} look at every one of them.',
    ]), ctx, r),
  ];
}

// A life in the Victors' Village.
export function buildVillage(g) {
  const r = makeRng(g.seed + 61);
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const v = vs[0];
  const d = v.district;
  const vic = g.victory || {};
  const ans = Object.values(vic.answers || {});
  const marked = vs.some(x => x.defiance > 0) || g.defiance;
  const n = g.settings.gameNumber;
  const out = [];
  const empty = d === 12 ? 'Twelve houses, and only one of them lit.' : DISTRICTS[d]?.industry ? `Its neighbours were the old victors of District ${d}, who nodded at ${nm(v)} and asked nothing.` : '';
  out.push(fill(vs.length > 1
    ? `{A} and {B} were given houses side by side in the Victors' Village. ${empty}`
    : `{A} was given a house in the Victors' Village: more rooms than {A.his} whole street back home. ${empty}`, { A: v, B: vs[1] || v }, r));
  out.push(marked
    ? fill(r.pick(['The house was too big and too quiet. {A} left the lights on all night.', '{A} kept the curtains closed. The Peacekeepers stationed at the end of the lane never did.']), { A: v }, r)
    : fill(r.pick(['{A.His} family moved in with {A.him}. The first night, nobody could sleep: the beds were too soft, and nobody was hungry.', 'For the first time in {A.his} life, there was enough food. {A} gave most of it away, quietly, at the back door.']), { A: v }, r));
  out.push(fill(r.pick([
    `Six months later came the Victory Tour, twelve districts in twelve days. In every one, ${nm(v)} read the Capitol's speech in front of a dead tribute's family.`,
    `On the Victory Tour, the families of the fallen stood on a platform beside the stage. ${ans.includes('grief') ? `${nm(v)} threw away the Capitol's cards and spoke about their children instead.` : `${nm(v)} could not look at them.`}`,
  ]), { A: v }, r));
  out.push(`The next summer, at the reaping for the ${ordinal(n + 1)} Games, ${nm(v)} stood on the stage as a mentor. ${r.pick(['Neither tribute came home.', 'One of them almost made it.', `${nm(v)} kept a list of their names after that. It got very long.`])}`);
  // Years later
  let later;
  if (vs.length > 1 && ans.filter(x => x === 'love').length >= 2) later = fill('{A} and {B} were married in the Victors\' Village, on live television, because the Capitol insisted. Later, when nobody was filming, they married again, the district way, with bread toasted over a fire.', { A: v, B: vs[1] }, r);
  else if (v.name === 'Haymitch Abernathy') later = 'Haymitch kept his promise in the only way the Capitol allowed: he waited. He drank, and he waited, and every year he watched for the one tribute who might finish what he started.';
  else if (v.sanity < 35 || ans.filter(x => x === 'numb').length >= 2) later = fill(r.pick(['The nightmares never left. {A} found the white liquor, the way so many victors do, and the district learned to step around {A.him} in the square.', '{A} took up morphling to sleep. Then to wake up. The Capitol sent more whenever {A.he} ran out.']), { A: v }, r);
  else if (v.career) later = fill('{A} became the face of District {A.d}\'s training academy. Every year {A.he} sent a new class of volunteers to the Capitol, and every year {A.he} told {A.self} they had chosen it.', { A: v }, r);
  else if (marked) later = fill(r.pick(['{A} never stopped being watched. But {A.he} never stopped watching, either: every Victory Tour, a few words passed quietly to victors from other districts.', 'Years later, people in District {A.d} still left small things on {A.his} doorstep: a loaf, a flower, a mockingjay drawn in chalk.']), { A: v }, r);
  else later = fill(r.pick(['Years later, {A} planted a garden behind the house in the Victors\' Village, and grew the plants that had kept {A.him} alive in the arena.', '{A} grew older in the Victors\' Village, mentoring, painting, forgetting nothing. On reaping day {A.he} always wore {A.his} district token.']), { A: v }, r);
  const arcLines = arcEnding(g, v);
  if (arcLines.length) out.push(...arcLines);
  if (!(v.name === 'Haymitch Abernathy' && arcLines.length)) out.push(later);
  out.push(r.pick(['Victors don\'t really leave the arena. They just stop being filmed in it.', 'Panem called it a happy ending. It was an ending, at least.', 'The Capitol forgot the victor by the next Games. The victor never forgot anything.']));
  return out;
}
