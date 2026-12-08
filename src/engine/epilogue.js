// After the Games: the Victor's memoir (first person, every death accounted for),
// President Snow's retribution, and the Capitol's broadcast.
import { makeRng } from './random.js';
import { ordinal } from './simulation.js';
import { DISTRICTS } from '../data/districts.js';

const PR = { Male: ['he', 'him', 'his'], Female: ['she', 'her', 'her'], Nonbinary: ['they', 'them', 'their'] };
const p = (t, i) => (PR[t?.gender] || PR.Nonbinary)[i];

export function buildMemoir(g) {
  const r = makeRng(g.seed + 7);
  const T = g.tributes;
  const victor = T[g.victors[0]];
  if (!victor) return [];
  const partner = g.victors[1] != null ? T[g.victors[1]] : null;
  const n = ordinal(g.settings.gameNumber);
  const dead = T.filter(t => t.death).sort((a, b) => a.death.order - b.death.order);
  const launched = T.filter(t => !t.death || t.death.day > 0).length;
  const name = t => (t.id === victor.id ? 'I' : t.name.replace(/ \(unnamed\)$/, ''));
  const from = t => (t.name.includes('(unnamed)') ? `the ${t.gender === 'Male' ? 'boy' : t.gender === 'Female' ? 'girl' : 'tribute'} from District ${t.district}` : `${t.name.replace(/ \(unnamed\)$/, '')} from District ${t.district}`);
  const allyIds = new Set(g.timeline.filter(e => e.text.includes(victor.name) && /alliance|Alliance/i.test(e.text)).flatMap(e => T.filter(t => e.text.includes(t.name)).map(t => t.id)));
  allyIds.delete(victor.id);
  const paras = [];

  paras.push(r.pick([
    `They call me the victor of the ${n} Hunger Games. I want to write down what really happened, before the Capitol finishes telling it for me.`,
    `I am ${victor.name}, District ${victor.district}, victor of the ${n} Hunger Games. Every name in this account was a person. I owe them that much.`,
    `People in the Capitol ask me what it was like to win. I never answer them. This is the answer.`,
  ]) + ' ' + r.pick([
    `${launched} of us rose into the arena on those metal plates. ${partner ? 'Two' : 'One'} of us came home.`,
    `There were ${launched} of us when the gong sounded.`,
  ]));

  if (victor.trainingScore) paras.push(r.pick([
    `In training I scored a ${victor.trainingScore}. ${victor.trainingScore >= 9 ? 'It put a target on my back before I ever saw the arena.' : 'Nobody expected anything from me. That was my one advantage.'}`,
    `The Gamemakers gave me a ${victor.trainingScore}. ${victor.career ? 'I had trained for this my whole life; that was the plan.' : 'I remember thinking it did not matter. In the arena, numbers stop meaning anything.'}`,
  ]));

  const byDay = {};
  dead.forEach(t => { (byDay[t.death.day] ||= []).push(t); });
  const days = Object.keys(byDay).map(Number).sort((a, b) => a - b);
  days.forEach(day => {
    const list = byDay[day];
    const sentences = [];
    const bloodbath = list.filter(t => t.death.phase === 'bloodbath');
    const rest = list.filter(t => t.death.phase !== 'bloodbath');
    if (day === 0) {
      sentences.push(r.pick(['Some of us never even reached the arena.', 'The Games started killing us before the gong.']));
      list.forEach(t => sentences.push(`${cap(from(t))} ${t.death.memoir}.`));
      paras.push(sentences.join(' '));
      return;
    }
    if (bloodbath.length) {
      sentences.push(r.pick([
        `The bloodbath took ${bloodbath.length}.`,
        `${bloodbath.length} died at the Cornucopia before the sun had properly risen.`,
        `I still hear the bloodbath. ${bloodbath.length} cannons, fired all at once when it was over.`,
      ]));
      bloodbath.forEach(t => sentences.push(deathSentence(t, true)));
    }
    if (rest.length) {
      sentences.push(day === 1 && !bloodbath.length ? 'On the first day,' : r.pick([`On day ${day},`, `Day ${day} belonged to the arena.`, `By day ${day} the arena had started to feel smaller.`]));
      rest.forEach(t => sentences.push(deathSentence(t, false)));
    }
    paras.push(sentences.join(' ').replace(/(On day \d+,|On the first day,) ([A-Z])/g, (m, a, b) => `${a} ${b.toLowerCase() === 'i' ? 'I' : b}`));
    // Notable moments of that day
    const moments = g.timeline.filter(e => e.day === day && /Feast|betrayed|destroyed|defied|Snow|rule change|revoked|Alliance/i.test(e.text) && !/Victor crowned/.test(e.text));
    if (moments.length) paras.push(moments.map(e => momentSentence(e.text)).join(' '));
  });

  function deathSentence(t, bb) {
    const killer = t.death.killer != null ? T[t.death.killer] : null;
    const how = t.death.memoir;
    const who = from(t);
    const ally = allyIds.has(t.id) ? r.pick([' My ally.', ' We had shared food the night before.', ' I still wake up reaching for them.']) : '';
    if (killer && killer.id === victor.id) return r.pick([
      `I killed ${who}. ${cap(how)}. I would do it again, and I hate that.`,
      `${cap(who)} came at me, and I was faster. That is all it ever comes down to.`,
      `I killed ${who}: ${how}. I see ${p(t, 2)} face more than any of the others.`,
    ]) + ally;
    if (killer && partner && killer.id === partner.id) return `${partner.name} killed ${who} to protect us.` + ally;
    if (killer) return r.pick([
      `${cap(who)} was ${how} by ${name(killer)}.`,
      `${name(killer)} killed ${who}. ${cap(p(t, 0))} was ${how}.`,
      `${cap(who)} died at ${name(killer)}'s hands, ${how}.`,
      `I heard about ${who} only later: ${how}, by ${name(killer)}.`,
    ]) + ally;
    return r.pick([
      `${cap(who)} was ${how}.`,
      `The arena itself killed ${who}: ${how}.`,
      `${cap(who)} was ${how}. No tribute did it. The Gamemakers did.`,
    ]) + ally;
  }

  function momentSentence(raw) {
    const text = raw.replace(/ \(unnamed\)/g, '');
    const vn = victor.name.replace(/ \(unnamed\)$/, '');
    const mine = text.includes(vn);
    // First person: "I" when the victor leads the sentence, "me" everywhere else.
    const t = text.startsWith(vn) ? 'I' + text.slice(vn.length).split(vn).join('me') : text.split(vn).join('me');
    if (/defied/.test(text)) return mine ? 'I defied the Capitol in that arena. I knew someone was watching. I did it anyway.' : `${text.replace(' defied the Capitol', '')} defied the Capitol on camera. I remember thinking: they are dead now. They just don't know it.`;
    if (/Snow chose/.test(text)) return mine ? 'Then the attacks stopped. I didn\'t understand why. I do now.' : `${text.replace('President Snow chose to let ', '').replace(' live, for now', '')} survived everything they threw. Snow let it go. Snow never lets anything go.`;
    if (/Feast/.test(text)) return r.pick(['Then came the Feast, the Gamemakers\' invitation to die at the Cornucopia.', 'The Feast was announced, and every tribute knew it was a trap, and most of us went anyway.']);
    if (/betrayed/.test(text)) return mine && text.startsWith(vn) ? `${t}. I tell myself there was no other way.` : `${t.replace(/\(the Career Pack split\)/, '').trim()}. ${/Career/.test(text) ? 'The Career Pack ate itself, as it always does.' : 'That is what the arena does to people.'}`;
    if (/Alliance/i.test(text)) return mine ? `${t.replace(/^Alliance( formed)?: /, 'I joined forces with ').replace(/\b(I|me), /, '').replace(/, (I|me)\b/, '').replace(/ and (I|me)$/, '')}.` : '';
    if (/rule change/i.test(text)) return 'The rule change came: two from one district could win. I let myself hope.';
    if (/revoked/.test(text)) return 'Then they took it back. Of course they did.';
    if (/destroyed/.test(text)) return mine ? 'I blew up the Careers\' supplies. For a day, they were as hungry as the rest of us.' : `${t}. For one day the Careers were as hungry as the rest of us.`;
    return t + '.';
  }

  T.filter(t => t.bodyDouble && !g.victors.includes(t.id)).forEach(t => paras.push(r.pick([
    `${t.bodyDouble.original.replace(/ \(unnamed\)$/, '')} never even reached the arena. A chariot crash in the City Circle killed ${t.gender === 'Male' ? 'him' : t.gender === 'Female' ? 'her' : 'them'} before the Games began, and the Capitol sent someone else out under the same name. I never learned the real name of the one who took that place.`,
    `The one we called ${t.bodyDouble.original.replace(/ \(unnamed\)$/, '')} in the arena wasn't. The real one died when the chariots crashed at the parade. The Capitol doesn't let a little thing like death spoil a schedule.`,
  ])));
  const kills = victor.kills.length;
  paras.push(r.pick([
    `${partner ? `${partner.name} and I` : 'I'} walked out of that arena with ${kills} ${kills === 1 ? 'life' : 'lives'} on my hands. The Capitol gave me a crown for it.`,
    `When the trumpets sounded, I didn't feel like a victor. I felt like the last one left, which is not the same thing.`,
  ]) + ' ' + r.pick([
    'Now I live in the Victors\' Village, in a house too big for one person, and every year I watch the reaping again.',
    'I go back to District ' + victor.district + ' a hero. The families of the dead are lining the streets. I can\'t look at them.',
    'Every night I see the faces in the sky. I know all of their names. I wrote them all down here, so you would too.',
  ]));
  return paras.filter(Boolean).map(x => x.replace(/ \(unnamed\)/g, ''));
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// What President Snow does to victors who embarrassed him, and to the districts of
// defiant tributes who died.
export function buildRetribution(g) {
  const r = makeRng(g.seed + 13);
  const T = g.tributes;
  const out = [];
  g.victors.map(id => T[id]).forEach(v => {
    const d = v.district;
    const defiant = v.defiance > 0 || g.defiance;
    if (!defiant) {
      out.push({ who: v.id, title: `${v.name}: The Capitol's Property`, lines: [
        r.pick([`${v.name} returned to District ${d} as a hero and was given a house in the Victors' Village.`, `District ${d} received parcels of grain and oil for a year in ${v.name}'s name.`]),
        r.pick(['Every year from now on, the Capitol will require them to mentor two children to their deaths.', 'They will be paraded on the Victory Tour, smiling on cue, reading speeches written in the Capitol.']),
        v.stats.charisma >= 8 ? 'They were beautiful, and popular, and so President Snow began to "sell" them to Capitol patrons. Refusal was not an option; their family\'s safety depended on it.' : r.pick(['The nightmares never stopped. Most victors turn to something: white liquor, morphling, silence.', 'They learned to sleep with a knife under the pillow. Victors always do.']),
      ] });
      return;
    }
    const family = r.shuffle(['mother', 'younger brother', 'younger sister', 'sweetheart', 'father', 'best friend']).slice(0, r.int(2, 3));
    out.push({ who: v.id, title: `${v.name}: What Snow Took`, lines: [
      `President Snow let ${v.name} live. That was never mercy.`,
      `Within two weeks of the victory, ${v.name}'s ${family.slice(0, -1).join(', ')}${family.length > 1 ? ' and ' : ''}${family[family.length - 1]} were dead. ${r.pick(['A gas leak, the Capitol said.', 'An accident in the mines, the broadcast said.', 'Peacekeepers called it a fever.'])} Nobody in District ${d} believed it.`,
      r.pick([
        `On the Victory Tour, the Capitol\'s cameras filmed ${v.name} standing in front of ${p(v, 2)} family\'s graves. The footage was played in every district, as a lesson.`,
        `Snow sent a single white rose to ${v.name}'s empty house in the Victors' Village. The smell of it lingered for days.`,
      ]),
      r.pick([
        `${v.name} mentored District ${d}'s tributes every year after that, and every year watched them die. That was the real sentence.`,
        `District ${d}'s food rations were cut in half "in honour of" its victor. Everyone knew why.`,
        `Peacekeepers whipped three people in District ${d}'s square for whistling a tune ${v.name} had hummed in the arena.`,
      ]),
      g.settings.gameNumber < 75 ? 'Years later, when the Quarter Quell came, the victors were reaped again. Snow had a long memory.' : 'The Capitol always wins. Or it believes it does.',
    ] });
  });
  T.filter(t => !t.alive && t.defiance > 0).forEach(t => {
    out.push({ who: t.id, title: `District ${t.district} remembers ${t.name.replace(/ \(unnamed\)$/, '')}`, lines: [
      r.pick([
        `Peacekeepers burned the ${DISTRICTS[t.district]?.industry?.toLowerCase() || 'district'} stores in District ${t.district} the week after ${t.name}'s death.`,
        `${t.name}'s family was moved to the worst housing in District ${t.district}. Their name was not spoken on the broadcast again.`,
        `In District ${t.district}, people still press three fingers to their lips when they pass ${t.name}'s old house. Peacekeepers arrest anyone they catch.`,
      ]),
    ] });
  });
  return out;
}

export function capitolBroadcast(g) {
  const r = makeRng(g.seed + 21);
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const names = vs.map(v => v.name).join(' and ');
  const n = ordinal(g.settings.gameNumber);
  return [
    r.pick([
      vs.length ? `Citizens of Panem: the ${n} Hunger Games are complete. ${names} of District ${vs[0].district} ${vs.length > 1 ? 'have' : 'has'} been crowned. Once again the Capitol has kept its promise of peace.` : `Citizens of Panem: the ${n} Hunger Games are complete. The arena has spoken. Once again the Capitol has kept its promise of peace.`,
      `The ${n} Hunger Games have ended in triumph for Panem. We congratulate ${names || 'the arena'}, whose victory belongs to all of us, and above all to the Capitol that made it possible.`,
    ]),
    r.pick([
      'The Games are our reminder: the Dark Days must never return. The districts rose once. They will not rise again.',
      'Every tribute who fell served Panem. Every district that sent them is safer for it.',
    ]),
    r.pick([
      `President Snow extends his warmest congratulations. He looks forward to meeting the victor personally.`,
      `The Head Gamemaker would like to thank the people of the Capitol for another season of unforgettable entertainment.`,
    ]),
    g.defiance ? 'The Capitol notes, with great generosity, the unusual conclusion of this year\'s Games. There will be no further comment.' : '',
    'Panem today. Panem tomorrow. Panem forever.',
  ].filter(Boolean);
}
