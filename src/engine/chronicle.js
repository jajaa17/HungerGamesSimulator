// The Chronicle: an alternate timeline where the rebellion never came. Katniss Everdeen
// won the 75th Games alone, and the Games go on. Each browser keeps its own saved
// story from the 76th Games to the 100th (the Fourth Quarter Quell), then it resets.
import { createGame, runNextPhase, ordinal } from './simulation.js';
import { runPrequel } from './prequel.js';
import { randomName, randomPortrait } from '../data/names.js';
import { ARCHETYPE_LIST, CAREER_DISTRICTS } from '../data/districts.js';
import { PRESETS } from '../data/presets.js';
import { buildWar } from './war.js';

const KEY = 'hg-chronicle-v1';
export const FIRST_YEAR = 76;
export const LAST_YEAR = 100;
export const ARENA_KEYS = ['10th', '50th', '74th', '75th', 'future'];

export const QUELL_TWISTS = [
  { id: 'triple', title: 'Three tributes from every district', text: 'To mark a century of peace, each district shall send three tributes instead of two.', perDistrict: 3 },
  { id: 'double', title: 'Double the tributes', text: 'As in the Second Quarter Quell, each district shall send twice the usual number of tributes.', perDistrict: 4 },
  { id: 'legacy', title: 'Children of victors', text: 'As a reminder that no one is beyond the reach of the Capitol, the tributes shall be reaped from the children and kin of past victors.', perDistrict: 2, flavor: 'legacy' },
  { id: 'gauntlet', title: 'The Arena of Arenas', text: 'The arena shall be built from the deadliest arenas in the history of the Games.', perDistrict: 2, allArenas: true },
  { id: 'single', title: 'One child from each district', text: 'As a reminder that a single child is all it takes to keep the peace, each district shall send just one tribute.', perDistrict: 1 },
  { id: 'vote', title: 'Chosen by their neighbours', text: 'Each district shall vote to choose which of its children will represent it.', perDistrict: 2, flavor: 'vote' },
];

const SEED_HISTORY = [
  { year: 74, title: 'The 74th Hunger Games', victors: [{ name: 'Katniss Everdeen', district: 12 }, { name: 'Peeta Mellark', district: 12 }], note: 'The girl on fire and her nightlock berries.' },
  { year: 75, title: 'The Third Quarter Quell', victors: [{ name: 'Katniss Everdeen', district: 12 }], note: 'In this timeline the force field held, the rebellion never came, and Katniss walked out alone.' },
];

const SUCCESSORS = ['Aurelia Vane', 'Tiberius Crane', 'Octavia Heavensbee', 'Gaius Flickerman', 'Livia Ravinstill', 'Septimus Dolor', 'Cassia Templesmith', 'Marcellus Gaul'];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// startYear 76: the canon past (Katniss won the 75th alone) is fixed.
// startYear 50: replay the 50th to the 75th yourself, then carry on into the 76th.
export function newChronicle(startYear = FIRST_YEAR) {
  return {
    version: 1, startYear, year: startYear, history: startYear >= FIRST_YEAR ? [...SEED_HISTORY] : [], quell: null, started: new Date().toISOString(),
    forceRebellionAt: null,
    president: 'Coriolanus Snow',
    snowDiesAfter: rand(80, 97),               // Snow never lives to see the 100th Games
    successor: SUCCESSORS[rand(0, SUCCESSORS.length - 1)],
    // Like a multiverse: only some timelines ever get their Mockingjay.
    rebellionFrom: Math.random() < 0.08 ? rand(startYear + 2, 99) : null, // rare unless forced
    events: startYear >= FIRST_YEAR ? [{ ...D13_EVENT }] : [],
    district13From: startYear >= FIRST_YEAR ? FIRST_YEAR : null,
    // How close the districts are to rising, 0 to 100. Crushed after the failed 75th; quieter in the 50s.
    unrest: startYear >= FIRST_YEAR ? 30 : 18,
  };
}

// In this timeline the rebellion of the 75th never caught. The Capitol turned on the district
// that was meant to be dead, and from the 76th Games on, District 13 is reaped like the rest.
const D13_EVENT = { year: 75, kind: 'd13', text: 'The uprising that should have followed the Quarter Quell never caught fire. The Capitol turned on District 13, the district that was supposed to be dead. Its hidden bunkers were found and cracked open, and its people were marched up into the light and into Panem. From the 76th Games on, District 13 sends two tributes to the reaping like everyone else.' };
export const districtsFor = (c, year = c.year) => (c.district13From && year >= c.district13From ? 13 : 12);

export const presidentSurname = c => (c?.president || 'Coriolanus Snow').split(' ').slice(-1)[0];

export function loadChronicle() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    if (c?.version === 1) {
      if (c.district13From === undefined) { // saved before District 13 existed
        const past75 = c.history.some(h => h.year === 75) && !c.ended;
        c.district13From = past75 ? Math.max(FIRST_YEAR, c.year) : null;
        if (past75) c.events = [...(c.events || []), { ...D13_EVENT }];
      }
      if (c.unrest === undefined) c.unrest = 25;
      return c;
    }
  } catch { /* ignore */ }
  return newChronicle();
}
export function saveChronicle(c) { localStorage.setItem(KEY, JSON.stringify(c)); }
export function resetChronicle(startYear = FIRST_YEAR) { const c = newChronicle(startYear); saveChronicle(c); return c; }

export function quellFor(c) {
  if (c.year !== LAST_YEAR) return null;
  if (!c.quell) { c.quell = QUELL_TWISTS[Math.floor(Math.random() * QUELL_TWISTS.length)].id; saveChronicle(c); }
  return QUELL_TWISTS.find(q => q.id === c.quell);
}

// Living victors by district become this year's mentors.
export function mentorsFrom(c) {
  const m = (c.startYear || FIRST_YEAR) >= FIRST_YEAR ? { 2: ['Lyme', 'Enobaria'], 4: ['Annie Cresta'], 12: ['Haymitch Abernathy'] } : {};
  c.history.forEach(h => h.victors.forEach(v => { (m[v.district] ||= []); if (!m[v.district].includes(v.name)) m[v.district].push(v.name); }));
  return m;
}

export function yearSettings(c) {
  const quell = quellFor(c);
  const preset = PRESETS[`${c.year}th`];
  if (preset) {
    // A Games the books describe: its canon cast and arena, ready to be rewritten.
    return {
      title: preset.title, gameNumber: c.year, arena: preset.arena, hazardSets: [preset.arena], perDistrict: c.year === 50 ? 4 : 2,
      quell: null, mentors: { ...preset.mentors, ...mentorsFrom(c) }, escort: preset.escort, victorsReaped: preset.victorsReaped,
      president: c.president, preset, presetId: preset.id, roster: applyVeterans(c, questRoster(c, preset)),
    };
  }
  // New Games get new arenas and new mutts, sometimes mixed with a classic from the archives.
  const arena = 'future';
  const classic = ['10th', '50th', '74th', '75th'][(c.year * 7) % 4];
  return {
    title: c.year === LAST_YEAR ? `The ${ordinal(c.year)} Hunger Games: The Fourth Quarter Quell` : `The ${ordinal(c.year)} Hunger Games`,
    gameNumber: c.year, arena,
    hazardSets: quell?.allArenas ? ARENA_KEYS : c.year % 3 === 0 ? ['future', classic] : ['future'],
    perDistrict: quell?.perDistrict || 2,
    quell,
    mentors: mentorsFrom(c),
    president: c.president,
    roster: applyVeterans(c, randomRoster(quell?.perDistrict || 2, districtsFor(c))),
    districts: districtsFor(c),
    escort: 'Effie Trinket',
  };
}

export function randomRoster(perDistrict = 2, districts = 12) {
  const taken = new Set(); const pics = new Set(); const out = [];
  for (let d = 1; d <= districts; d++) {
    for (let i = 0; i < perDistrict; i++) {
      const gender = perDistrict === 1 ? (Math.random() < 0.5 ? 'Male' : 'Female') : i % 2 === 0 ? 'Male' : 'Female';
      const name = randomName(gender, d, taken); taken.add(name);
      const portrait = randomPortrait(gender, pics); pics.add(portrait);
      const career = CAREER_DISTRICTS.includes(d);
      out.push({ name, district: d, gender, portrait, career, archetype: career ? 'Fighter' : ARCHETYPE_LIST[Math.floor(Math.random() * ARCHETYPE_LIST.length)], signature: null, stats: {} });
    }
  }
  return out;
}

// Every victor so far, newest first, without repeats.
export function pastVictors(c) {
  const seen = new Set(); const out = [];
  [...c.history].reverse().forEach(h => h.victors.forEach(v => {
    const k = `${v.name}|${v.district}`; if (seen.has(k)) return; seen.add(k);
    out.push({ ...v, year: h.year });
  }));
  return out;
}

// Who becomes the Mockingjay. mockingjayMode: 'fate' (default, the engine decides),
// 'year' (that year's victors) or 'chosen' (victors the player named).
export function pickMockingjays(c, vs) {
  const strip = v => ({ name: v.name, district: v.district, portrait: v.portrait, gender: v.gender });
  const thisYear = vs.map(strip);
  const pool = pastVictors(c);
  if (c.mockingjayMode === 'year') return thisYear;
  if (c.mockingjayMode === 'chosen') {
    const chosen = (c.mockingjayPick || []).map(k => pool.find(v => `${v.name}|${v.district}` === k)).filter(Boolean).map(strip);
    if (chosen.length) return chosen;
  }
  // Fate: usually the newest victor(s), sometimes an older victor the Capitol thought it had broken.
  if (!pool.length || Math.random() < 0.5) return thisYear;
  const weighted = pool.flatMap(v => Array(v.defiant ? 3 : 1).fill(v));
  const first = weighted[Math.floor(Math.random() * weighted.length)];
  const out = [first];
  if (Math.random() < 0.35) {
    const rest = pool.filter(v => v !== first);
    if (rest.length) out.push(rest[Math.floor(Math.random() * rest.length)]);
  }
  return out.map(strip);
}

// Record a finished Games in the chronicle and advance the year.
export function recordYear(c, g, { skipped = false } = {}) {
  const vs = g.victors.map(id => g.tributes[id]);
  const killer = [...g.tributes].sort((a, b) => b.kills.length - a.kills.length)[0];
  c.history.push({
    year: g.settings.gameNumber, title: g.settings.title, skipped,
    victors: vs.map(v => ({ name: v.name, district: v.district, gender: v.gender, portrait: v.portrait, kills: v.kills.length, defiant: v.defiance > 0, ...veteranMarks(g, v) })),
    tributes: g.tributes.length,
    note: `${killer.name} led with ${killer.kills.length} kills. ${g.timeline.find(e => /Feast/.test(e.text)) ? 'A Feast was held. ' : ''}${vs.some(v => v.defiance > 0) ? 'The victor defied the Capitol, and paid for it.' : ''}`.trim(),
  });
  const year = g.settings.gameNumber;
  vs.forEach(v => veteranFrom(c, g, v, year));
  storyBeats(c, g, vs, year);
  // The rebellion: in a few timelines, a victor who defied the Capitol becomes the Mockingjay.
  // A broken promise or a Panem at boiling point can light it too.
  const sparks = vs.some(v => v.defiance > 0) || vs.length > 1 || vs.some(v => v.promises?.length) || (c.unrest ?? 0) >= 85;
  const forced = c.forceRebellionAt != null && year >= c.forceRebellionAt;
  if (forced || (c.rebellionFrom && year >= c.rebellionFrom && sparks) || ((c.unrest ?? 0) >= 100 && sparks)) {
    c.ended = 'rebellion';
    c.mockingjays = pickMockingjays(c, vs);
    c.events.push({ year, kind: 'rebellion', text: `${c.mockingjays.map(v => v.name).join(' and ')} became the Mockingjay. The districts rose, and this time they won.` });
    c.war = buildWar(c);
    saveChronicle(c);
    return c;
  }
  // President Snow's death, and his successor.
  if (c.president === 'Coriolanus Snow' && year >= c.snowDiesAfter) {
    const how = ['coughed blood into his roses one last time at a state dinner and never rose from the table', 'was found dead in his rose garden, his own poison finally faster than his antidotes', 'died in his sleep, surrounded by white roses, the most hated man in Panem'][rand(0, 2)];
    c.events.push({ year, kind: 'snow', text: `After the ${ordinal(year)} Games, President Coriolanus Snow ${how}. ${c.successor} was sworn in as President of Panem. The Games did not stop.` });
    c.president = c.successor;
  }
  // The failed rebellion: District 13 falls and joins the Games (started-at-50 timelines).
  if (year === 75 && !c.district13From) { c.events.push({ ...D13_EVENT }); c.district13From = 76; }
  if (c.year >= LAST_YEAR) c.complete = true;
  else { c.year += 1; c.quell = null; news(c, g, vs, year); }
  saveChronicle(c);
  return c;
}

const pickOne = a => a[Math.floor(Math.random() * a.length)];
const clampU = v => Math.max(0, Math.min(100, Math.round(v)));
const ROMAN = n => ordinal(n);

// What this year's Games did to Panem: promises, defiance, two victors, and how the districts feel.
function storyBeats(c, g, vs, year) {
  let d = Math.random() * 6 - 3; // the slow drift of a hungry country
  const tl = g.timeline.map(e => e.text).join('\n');
  const add = (kind, text) => c.events.push({ year, kind, text });
  vs.forEach(v => {
    if (v.defiance > 0) d += 8;
    // Haymitch's promise to Lenore Dove, or any victor who swore something to a dying ally.
    if (v.name === 'Haymitch Abernathy') {
      add('promise', `Haymitch came home to District 12 and to Lenore Dove. He made her a promise: no child of Panem would ever be reaped again. ${v.promises?.length ? `He had already made one promise in the arena, to ${v.promises[0]}. ` : ''}President Snow heard about it, as he heard about everything. In this timeline Haymitch does not stop at drinking. He starts counting allies.`);
      d += 18;
      c.promise = { by: v.name, year, to: 'Lenore Dove Baird' };
      // A promise like that bends the whole timeline toward rebellion.
      c.rebellionFrom = Math.min(c.rebellionFrom ?? 99, Math.min(99, year + 12 + Math.floor(Math.random() * 19)));
    } else if (v.promises?.length) {
      add('promise', `${v.name} kept the promise made to ${v.promises.join(' and ')} in the arena. On the Victory Tour, in District ${g.tributes.find(t => t.name === v.promises[0])?.district ?? v.district}, ${v.name} looked into the cameras and swore that no one else would be reaped from there. Nobody in the Capitol laughed.`);
      d += 7;
      if (!c.promise) c.promise = { by: v.name, year, to: v.promises[0] };
      if (c.rebellionFrom == null && (c.unrest ?? 0) >= 45 && Math.random() < 0.02) c.rebellionFrom = Math.min(99, year + 3 + Math.floor(Math.random() * 10));
    }
  });
  if (/forced the Gamemakers to crown two victors|Nightlock gambit/.test(tl)) { d += 10; add('unrest', `Two tributes refused to kill each other and the Capitol blinked. Mockingjay pins started appearing in the markets of ${pickOne(['District 8', 'District 11', 'District 3', 'District 7'])}.`); }
  else if (vs.length > 1) d += 4;
  if (vs.every(v => v.career)) d -= 4; // a Career win is the Capitol's favourite story
  if (vs.some(v => v.district === 13)) { d += 6; add('unrest', `A victor from District 13. The Capitol had meant the district to be a lesson; instead its people had a hero.`); }
  const saves = (tl.match(/ saved /g) || []).length;
  if (saves) d += Math.min(4, saves * 2);
  if ((g.preArenaDeaths || []).length) d += 2;
  if (c.president !== 'Coriolanus Snow') d += 1; // nobody fears the new president quite as much
  const before = c.unrest ?? 25;
  c.unrest = clampU(before + d);
  if (before < 70 && c.unrest >= 70) add('unrest', `Panem is close to the edge. Whippings in the squares, curfews, Peacekeepers doubled in ${pickOne(['District 11', 'District 8', 'District 12', 'District 4'])}. ${pickOne(['Somebody painted a mockingjay on the Justice Building.', 'Three fingers, raised in silence, during the anthem.'])}`);
  // The Capitol answers: crackdowns usually push a boiling country back down.
  if (c.unrest >= 80 && Math.random() < 0.65) {
    c.unrest = clampU(c.unrest - rand(20, 35));
    add('unrest', `The Capitol cracked down. ${pickOne(['Public executions in three district squares.', 'Rations were cut in every district that had cheered too loudly.', 'Peacekeepers burned the Hob and the markets like it, district by district.', 'Every family who had lost a tribute was put under curfew.'])} For now, Panem went quiet again.`);
  }
  // A country at boiling point sometimes finds its own date for the uprising.
  if (c.unrest >= 75 && c.rebellionFrom == null && Math.random() < 0.04) c.rebellionFrom = Math.min(99, year + 1 + Math.floor(Math.random() * 4));
}

// Between the Games: the Victory Tour, victors' fates, Gamemakers and the districts.
function news(c, g, vs, year) {
  const u = c.unrest ?? 25;
  const v = vs[0];
  const past = c.history.flatMap(h => h.victors.map(x => ({ ...x, year: h.year }))).filter(x => x.year < year);
  const items = [];
  items.push(u >= 60
    ? `The ${ROMAN(year)} Victory Tour. In District ${pickOne([3, 7, 8, 11].filter(x => x !== v.district))} the crowd stayed silent for ${v.name}. Then an old man whistled four notes, and the Peacekeepers dragged him onto the stage.`
    : pickOne([`${v.name}'s Victory Tour went exactly to the Capitol's script: speeches, banquets, a smile in every district that had lost a child to ${vs.length > 1 ? 'them' : v.name.split(' ')[0]}.`,
      `On the ${ROMAN(year)} Victory Tour, ${v.name} read the cards the Capitol wrote. The families of the dead tributes stood on a platform to the side and did not clap.`]));
  if (past.length && Math.random() < 0.6) {
    const o = pickOne(past);
    items.push(pickOne([
      `${o.name}, victor of the ${ROMAN(o.year)} Games, stopped appearing in the Capitol. The official story was illness. District ${o.district} knows better.`,
      `${o.name} (${o.year}) was seen at every Capitol party this year. ${u >= 50 ? 'Some say the victors are carrying messages between districts.' : 'The Capitol calls it gratitude. The victors call it something else.'}`,
      `${o.name} came back to mentor District ${o.district} again. Another year of buying coffins for children.`,
      `The morphling finally took ${o.name}, victor of the ${ROMAN(o.year)}. District ${o.district} buried their victor next to the tributes they couldn't save.`,
    ]));
  }
  if (Math.random() < 0.35) items.push(`${pickOne(['A new Head Gamemaker', year >= 74 ? 'Seneca Crane\'s old deputy' : 'A Gamemaker who had worked under the old regime', 'A young Gamemaker from a famous Capitol family'])} was appointed for the ${ROMAN(year + 1)} Games${u >= 60 ? ', with orders to keep the districts afraid' : ', promising an arena "nobody will ever forget"'}.`);
  if (u >= 45 && Math.random() < 0.6) items.push(pickOne([
    `A strike in District ${pickOne([6, 8, 9, 10])} was put down in a day. ${Math.round(u / 5)} workers were hanged in the square.`,
    `Fences around District 12 are electrified now. All day, every day.`,
    `The Capitol raised the tesserae ration in the districts that stayed quiet. The others got more Peacekeepers.`,
  ]));
  else if (u < 30 && Math.random() < 0.5) items.push(pickOne(['The Capitol celebrated a record year for betting on the Games.', 'A quiet year. In the districts, people kept their heads down and their children close.']));
  items.slice(0, 2).forEach(text => c.events.push({ year, kind: 'news', text }));
}

// Skip a year: random cast, simulated instantly.
export function skipYear(c) {
  const s = yearSettings(c);
  const g = createGame(s.roster, { ...s, bonds: structuredClone(s.preset?.bonds || []), ruleChange: !!s.preset?.ruleChange });
  runPrequel(g, s);
  let guard = 0;
  while (!g.finished && guard++ < 400) runNextPhase(g);
  return recordYear(c, g, { skipped: true });
}

// For the 75th (victors reaped), your own Chronicle victors take the place of canon ones.
function questRoster(c, preset) {
  const roster = preset.tributes.map(t => ({ ...t, stats: { ...t.stats } }));
  if (c.year !== 75 || (c.startYear || FIRST_YEAR) >= FIRST_YEAR) return roster;
  const used = new Set();
  c.history.forEach(h => h.victors.forEach(v => {
    if (used.has(v.name)) return;
    const slot = roster.find(t => t.district === v.district && t.gender === v.gender && !t.fromChronicle)
      || roster.find(t => t.district === v.district && !t.fromChronicle);
    if (!slot) return;
    used.add(v.name);
    Object.assign(slot, { name: v.name, gender: v.gender, portrait: v.portrait || '', fromChronicle: true, signature: null, stats: {}, archetype: slot.archetype });
  }));
  return roster;
}

// ---------------- Veterans: victors carry their Games with them ----------------
// Traits (earned) and scars (kept) from a victor's Games. When the same character is
// reaped again later in the Chronicle (a Quell of victors, or your own cast), they come
// back changed: small stat shifts, a harder start for the haunted, and the scars on show.
const TRAIT_BONUS = { 'Killer instinct': { combat: 1 }, Hardened: { survival: 1 }, Ghost: { stealth: 1 }, Loyal: { charisma: 1 }, Cunning: { intellect: 1 }, Defiant: {}, Survivor: { survival: 1 } };
const SCAR_BONUS = { 'a limp': { stealth: -1 }, 'burn scars': { charisma: -1 }, 'a scar across the face': {}, 'a missing finger': { combat: -1 }, nightmares: {}, grief: {} };
export function veteranMarks(g, v) {
  const traits = [], scars = [];
  const tl = g.timeline.map(e => e.text).join('\n');
  if ((v.kills || []).length >= 4) traits.push('Killer instinct');
  else if (!(v.kills || []).length) traits.push('Ghost');
  if ((g.day || 0) >= 10) traits.push('Hardened');
  if (tl.includes(`${v.name} saved `)) traits.push('Loyal');
  if (v.stats?.intellect >= 8) traits.push('Cunning');
  if (v.defiance > 0) traits.push('Defiant');
  if ((v.health ?? 100) < 50) scars.push(['a limp', 'burn scars', 'a scar across the face', 'a missing finger'][((g.seed || 0) + (v.id || 0)) % 4]);
  if ((v.sanity ?? 100) < 40) scars.push('nightmares');
  if ((g.phases || []).some(p => p.events.some(e => e.goodbye && e.ids?.[1] === v.id))) scars.push('grief');
  if (!traits.length && !scars.length) traits.push('Survivor');
  return { traits: traits.slice(0, 3), scars: scars.slice(0, 2) };
}
function veteranFrom(c, g, v, year) {
  const m = veteranMarks(g, v);
  const key = `${v.name}|${v.district}`;
  const old = (c.veterans ||= {})[key] || { traits: [], scars: [], games: [] };
  c.veterans[key] = { traits: [...new Set([...old.traits, ...m.traits])].slice(-4), scars: [...new Set([...old.scars, ...m.scars])].slice(-3), games: [...old.games, year] };
}
// Apply a Chronicle's veterans to a roster (by name and district).
export function applyVeterans(c, roster) {
  return roster.map(r => {
    const vet = c?.veterans?.[`${r.name}|${r.district}`];
    if (!vet) return r;
    const statBonus = {};
    [...vet.traits.map(x => TRAIT_BONUS[x] || {}), ...vet.scars.map(x => SCAR_BONUS[x] || {})].forEach(b => Object.entries(b).forEach(([k, n]) => { statBonus[k] = (statBonus[k] || 0) + n; }));
    return { ...r, traits: vet.traits, scars: vet.scars, statBonus, startSanity: vet.scars.includes('nightmares') ? 75 : vet.scars.includes('grief') ? 85 : 100, veteranOf: vet.games };
  });
}
