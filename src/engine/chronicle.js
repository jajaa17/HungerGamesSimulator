// The Chronicle: an alternate timeline where the rebellion never came. Katniss Everdeen
// won the 75th Games alone, and the Games go on. Each browser keeps its own saved
// story from the 76th Games to the 100th (the Fourth Quarter Quell), then it resets.
import { createGame, runNextPhase, ordinal } from './simulation.js';
import { runPrequel } from './prequel.js';
import { randomName, randomPortrait } from '../data/names.js';
import { ARCHETYPE_LIST, CAREER_DISTRICTS } from '../data/districts.js';
import { PRESETS } from '../data/presets.js';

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
    rebellionFrom: Math.random() < 0.35 ? rand(startYear + 2, 99) : null,
    events: startYear >= FIRST_YEAR ? [{ ...D13_EVENT }] : [],
    district13From: startYear >= FIRST_YEAR ? FIRST_YEAR : null,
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
      president: c.president, preset, presetId: preset.id, roster: questRoster(c, preset),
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
    roster: randomRoster(quell?.perDistrict || 2, districtsFor(c)),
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
    victors: vs.map(v => ({ name: v.name, district: v.district, gender: v.gender, portrait: v.portrait, kills: v.kills.length, defiant: v.defiance > 0 })),
    tributes: g.tributes.length,
    note: `${killer.name} led with ${killer.kills.length} kills. ${g.timeline.find(e => /Feast/.test(e.text)) ? 'A Feast was held. ' : ''}${vs.some(v => v.defiance > 0) ? 'The victor defied the Capitol, and paid for it.' : ''}`.trim(),
  });
  const year = g.settings.gameNumber;
  // The rebellion: in a few timelines, a victor who defied the Capitol becomes the Mockingjay.
  const sparks = vs.some(v => v.defiance > 0) || vs.length > 1;
  const forced = c.forceRebellionAt != null && year >= c.forceRebellionAt;
  if (forced || (c.rebellionFrom && year >= c.rebellionFrom && sparks)) {
    c.ended = 'rebellion';
    c.mockingjays = pickMockingjays(c, vs);
    c.events.push({ year, kind: 'rebellion', text: `${c.mockingjays.map(v => v.name).join(' and ')} became the Mockingjay. The districts rose, and this time they won.` });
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
  else { c.year += 1; c.quell = null; }
  saveChronicle(c);
  return c;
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
