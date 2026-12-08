// The simulation engine. It holds every tribute's state (health, hunger, thirst, morale,
// weapon, supplies, alliances) and turns each phase into a list of narrated events.
// Nothing here touches the DOM, so the engine can be tested in Node.
import { makeRng } from './random.js';
import { fill } from './text.js';
import { WEAPONS, LOOT_WEAPONS, SUPPLIES } from './weapons.js';
import { HAZARDS, ARENAS } from './hazards.js';
import { MISHAPS } from './mishaps.js';
import { BRAINROT_CAST, BRAINROT_MOMENTS } from './brainrot.js';
import { arcBetween, arcsOf, arcGoodbye, arcRescueBonus, arcNight } from './arcs.js';
import { ARCHETYPES, DISTRICTS, CAREER_DISTRICTS } from '../data/districts.js';
import { initControl, applyOrders, presidentReview } from './control.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const INTENSITY = { off: 0, low: 0.2, standard: 0.38, brutal: 0.62 };
// Book accuracy: in the 74th and 75th most deaths after the bloodbath are tribute against
// tribute (the arena takes roughly a third); the 50th arena was poison from end to end.
// Careers roam and take risks; in the 50th the arena itself picked their huge pack apart.
const careerRisk = g => g.settings.arena === '50th' ? 0.6 : 0.35;
const BRAINROT = g => g.settings.arena === 'brainrot';
// Mishaps that fit this arena: the brainrot ones only in the brainrot arena, where they are favoured.
const arenaMishaps = (g, pool) => {
  const own = pool.filter(m => m.arena && m.arena === g.settings.arena);
  const rest = pool.filter(m => !m.arena);
  return own.length && g.rng.chance(0.6) ? own : rest.length ? rest : own;
};
const ARENA_LETHALITY = g => ({ '50th': 2.2, '75th': 1.2, '10th': 0.8 }[g.settings.arena] ?? 1);

export function createGame(roster, options = {}, seed = Math.floor(Math.random() * 1e9)) {
  const rng = makeRng(seed);
  const arena = options.arena || '74th';
  const settings = {
    title: options.title || 'The Hunger Games',
    gameNumber: options.gameNumber || 74,
    arena,
    hazardSets: options.hazardSets?.length ? options.hazardSets : [arena],
    intensity: options.intensity || 'standard',
    ruleChange: !!options.ruleChange,
    sponsors: options.sponsors !== false,
    // Optional: up to two tributes the story bends toward. Empty = left to the odds.
    fatedVictors: (options.fatedVictors || (options.fatedVictor != null ? [options.fatedVictor] : [])).slice(0, 2),
    president: options.president || 'Coriolanus Snow',
    mainCharacters: options.mainCharacters || [],
    favoredDistricts: options.favoredDistricts || [],
    headGamemaker: options.headGamemaker || '',
    victorCount: options.victorCount === 2 ? 2 : 1,
    plotArmour: !!options.plotArmour,
    director: !!options.director,
    daily: options.daily || '', // the Daily Reaping's date: same seed for everyone
  };
  const tributes = roster.map((r, i) => {
    const base = ARCHETYPES[r.archetype]?.stats || ARCHETYPES.Forager.stats;
    const stats = { ...base, ...(r.stats || {}) };
    if (r.career) { // Careers trained for this their whole lives.
      stats.combat = clamp(Math.max(stats.combat, 6) + 1, 1, 10);
      stats.survival = clamp(stats.survival + 1, 1, 10);
    }
    Object.entries(r.statBonus || {}).forEach(([k, v]) => { if (stats[k] != null) stats[k] += v; }); // a veteran's traits and scars
    Object.keys(stats).forEach(k => { stats[k] = clamp(Math.round(stats[k]), 1, 10); });
    return {
      id: i, name: r.name || `Tribute ${i + 1}`, district: Number(r.district) || 1,
      gender: r.gender || 'Nonbinary', career: !!r.career, archetype: r.archetype || 'Forager',
      signature: r.signature || null, portrait: r.portrait || '', stats,
      health: 100, hunger: 0, thirst: 0, sanity: r.startSanity ?? 100, traits: r.traits || [], scars: r.scars || [],
      weapon: null, weaponName: '', food: 0, water: 0, medicine: 0, gear: [],
      alliance: null, kills: [], alive: true, status: [], sponsorPoints: r.career ? 2 : 0,
      lastHurtBy: null, death: null, trainingScore: 0, defiance: r.traits?.includes('Defiant') ? 1 : 0, snowAttacks: 0, spared: false, defianceActs: [],
    };
  });
  const game = {
    seed, rng, settings, tributes, alliances: [], bonds: options.bonds || [],
    day: 0, stage: 'prequel', phases: [], timeline: [], ceremonies: [],
    pendingFallen: [], finished: false, victors: [], eventId: 0,
    careerCamp: false, traps: [], feast: { announced: false, done: false },
    rule: { announced: false, revoked: false }, quietPhases: 0, deathOrder: 0,
    hazardLog: [],
  };
  initControl(game, options.controlRole || 'observer', { gamemaker: settings.headGamemaker || 'the Head Gamemaker' });
  chooseDestinedPair(game);
  return game;
}

// Two-Victor Games where the player didn't pick both: the story secretly picks a pair that
// makes sense. District partners (like Katniss and Peeta), or allies from different districts
// (two Careers, or a pair who bonded in training). They are kept alive and pulled together.
function chooseDestinedPair(g) {
  const { settings: st, tributes: T, rng: r } = g;
  if (st.victorCount !== 2 || st.fatedVictors.length >= 2 || T.length < 2) return;
  const mains = st.plotArmour ? (st.mainCharacters || []).map(id => T[id]).filter(t => t && !st.fatedVictors.includes(t.id)) : [];
  if (mains.length >= 2 && !st.fatedVictors.length) { // plot armour: the story's heroes are the pair
    const [a, b] = mains;
    g.destined = [a.id, b.id];
    if (!(a.career && b.career)) g.bonds.push({ ids: [...g.destined], chance: 1, after: 1 });
    return;
  }
  const first = st.fatedVictors.length ? T[st.fatedVictors[0]] : mains[0] || null;
  const bondPairs = g.bonds.map(b => (b.ids ? b.ids : (b.names || []).map(n => T.find(t => t.name === n)?.id)).filter(id => id != null))
    .filter(ids => ids.length >= 2 && (!first || ids.includes(first.id)));
  let pair;
  const roll = r.int(1, 100);
  if (roll <= 55) { // district partners
    const pool = first ? [first] : T;
    const a = first || r.pick(pool.filter(t => T.some(o => o !== t && o.district === t.district)));
    const mates = a ? T.filter(o => o !== a && o.district === a.district) : [];
    if (a && mates.length) pair = [a, r.pick(mates)];
  } else if (roll <= 75 && bondPairs.length) { // a pair who bonded before the Games
    const ids = r.shuffle([...r.pick(bondPairs)]);
    const a = first || T[ids[0]];
    pair = [a, T[ids.find(id => id !== a.id)]];
  } else { // allies from different districts: two Careers, or two outsiders
    const a = first || r.pick(T);
    const others = T.filter(o => o.district !== a.district && (a.career ? o.career : !o.career));
    pair = [a, r.pick(others.length ? others : T.filter(o => o !== a))];
  }
  if (!pair || !pair[1]) pair = [first || T[0], T.find(o => o !== (first || T[0]))];
  g.destined = pair.map(t => t.id);
  if (!pair.every(t => t.career)) g.bonds.push({ ids: [...g.destined], chance: 1, after: 1 });
}

// ---------- helpers ----------
const alive = g => g.tributes.filter(t => t.alive);
const byId = (g, id) => g.tributes[id];
const alliesOf = (g, t) => (t.alliance == null ? [] :
  (g.alliances.find(a => a.id === t.alliance)?.members || []).filter(id => id !== t.id).map(id => byId(g, id)).filter(x => x.alive));
const isAlly = (a, b) => a.alliance != null && a.alliance === b.alliance;
// How many tributes the Games end with: one Victor, or two when the player asked for two.
const floorOf = g => (g.settings.victorCount === 2 ? 2 : 1);
// Fated: the player's fated victors, the secret Two Victors pair, Control Room protection, plot armour.
// In overtime (everyone left is protected and there are too many of them) only the first
// fated victors up to the victor count stay protected, so the Games can always end.
// Two fated victors are both crowned even in a one-victor Games, so they count as the cap.
const victorCap = g => Math.max(floorOf(g), Math.min(2, g.settings.fatedVictors.length));
const hardFated = (g, t) => g.overtime
  ? g.settings.fatedVictors.slice(0, victorCap(g)).includes(t.id)
  : g.settings.fatedVictors.includes(t.id) || !!g.destined?.includes(t.id) || !!g.control?.protectedNow?.has(t.id);
const fated = (g, t) => hardFated(g, t) || armoured(g, t);
// Plot armour: main characters can't die while anyone unprotected is left. Then they face the
// fated victors, and each other.
const armoured = (g, t) => !g.overtime && !!g.settings.plotArmour && g.settings.mainCharacters.includes(t.id)
  && g.tributes.some(o => o.alive && !g.settings.mainCharacters.includes(o.id) && !hardFated(g, o));
const hasStatus = (t, s) => t.status.includes(s);
const addStatus = (t, s) => { if (!t.status.includes(s)) t.status.push(s); };
const dropStatus = (t, s) => { t.status = t.status.filter(x => x !== s); };
const loc = g => g.rng.fresh('loc', ARENAS[g.settings.arena]?.locations || ARENAS['74th'].locations);

function giveWeapon(t, key) {
  if (!key || !WEAPONS[key]) return;
  const cur = t.weapon ? WEAPONS[t.weapon].power + (t.weapon === t.signature ? 2 : 0) : -1;
  const next = WEAPONS[key].power + (key === t.signature ? 2 : 0);
  if (next >= cur) { t.weapon = key; t.weaponName = WEAPONS[key].name; }
}
const wPow = t => (t.weapon ? WEAPONS[t.weapon].power + (t.weapon === t.signature ? 2 : 0) : 0);

export function presidentize(g, text) {
  const name = g.settings.president;
  if (!name || name === 'Coriolanus Snow') return text;
  const sur = name.split(' ').slice(-1)[0];
  return text.replace(/a man who smelled of roses and blood/g, 'a President who had learned everything from Snow')
    .replace(/President Snow/g, `President ${sur}`).replace(/\bSnow\b/g, sur);
}

function event(g, phase, type, text, extra = {}) {
  const ev = { id: ++g.eventId, type, text, deaths: [], ids: [], ...extra };
  phase.events.push(ev);
  return ev;
}

function leaveAlliance(g, t) {
  const a = g.alliances.find(x => x.id === t.alliance);
  if (a) a.members = a.members.filter(id => id !== t.id);
  t.alliance = null;
}

function kill(g, phase, ev, victim, { killer = null, cause, memoir }) {
  if (!victim.alive) return false;
  if (alive(g).length <= floorOf(g)) return false; // the Games always end with a Victor
  if (fated(g, victim)) { victim.health = Math.max(victim.health, 8); return false; }
  victim.alive = false; victim.health = 0;
  victim.death = {
    day: Math.max(1, g.day), phase: phase.kind, phaseLabel: phase.label, killer: killer?.id ?? null,
    cause, memoir: memoir || cause, order: ++g.deathOrder, placement: alive(g).length + 1,
  };
  if (killer) { killer.kills.push(victim.id); killer.sponsorPoints += 2; }
  ev.deaths.push(victim.id);
  phase.deaths.push(victim.id);
  const lastLine = BRAINROT(g) && BRAINROT_CAST[victim.name]?.last;
  if (lastLine && ev.text && g.rng.chance(0.5)) ev.text += ' ' + fill(g.rng.pick(lastLine), { A: victim, loc: loc(g) }, g.rng);
  g.pendingFallen.push(victim.id);
  // grief and fear ripple through allies
  const mourners = alliesOf(g, victim).filter(a => a.id !== killer?.id);
  alliesOf(g, victim).forEach(a => { a.sanity = clamp(a.sanity - 20, 0, 100); if (!a.career) a.mourning = victim.id; });
  lastMoments(g, phase, victim, mourners, killer);
  arcAftershock(g, phase, ev, victim, killer, mourners);
  leaveAlliance(g, victim);
  return true;
}

// When an ally is there at the end: last words, a song, a promise. Canon pairs get their own.
const CANON_GOODBYES = {
  'Rue|Katniss Everdeen': '{B} sang to {A} until {A.he} was gone, then covered {A.him} in flowers and pressed three fingers to {B.his} lips for the cameras. District 11 sent bread.',
  'Maysilee Donner|Haymitch Abernathy': '{B} held {A}\'s hand while the birds\' damage did its work. "Promise you\'ll get home," {A} whispered. {B} promised. The cannon fired.',
  'Mags|Finnick Odair': '{A} kissed {B} on the cheek and walked into the fog so {B.he} could carry the others out.',
};
function lastMoments(g, phase, victim, mourners, killer) {
  const r = g.rng;
  const arcMate = mourners.find(m => { const a = arcBetween(g, victim, m); return a && a.kind !== 'feud'; });
  const b = mourners.find(m => CANON_GOODBYES[`${victim.name}|${m.name}`]) || arcMate || (mourners.length && r.chance(0.45) ? r.pick(mourners) : null);
  if (!b) return;
  const canon = CANON_GOODBYES[`${victim.name}|${b.name}`] || (b === arcMate ? arcGoodbye(g, victim, b) : null);
  const ctx = { A: victim, B: b, d: victim.district };
  const text = canon || r.fresh('goodbye', [
    '{B} reached {A} in time to hold {A.his} hand. "Win," {A} said. "Win for me." {B} promised.',
    '{B} sang the only song from home {B.he} could remember while {A} slipped away.',
    '{A} pressed {A.his} district token into {B}\'s palm and asked {B.him} to give it to {A.his} family. {B} promised {A.he} would.',
    '{B} closed {A}\'s eyes and sat with {A.him} until the hovercraft came, and did not care who saw.',
    '"Don\'t let them make you into one of them," {A} told {B}. Then {A.he} was gone.',
  ]);
  event(g, phase, 'alliance', fill(text, ctx, r), { ids: [victim.id, b.id], goodbye: true });
  if (/promise/i.test(text)) { b.promises = [...(b.promises || []), victim.name]; }
  g.timeline.push({ day: g.day, text: `${b.name} was with ${victim.name} at the end${/promise/i.test(text) ? ' and made a promise' : ''}` });
}

// A story arc's echo when one of the pair dies: a feud settled, a lover who hears the cannon far away.
function arcAftershock(g, phase, ev, victim, killer, mourners) {
  const r = g.rng;
  arcsOf(g, victim).forEach(arc => {
    const o = arc.ids.map(id => g.tributes[id]).find(t => t && t.id !== victim.id);
    if (!o || !o.alive) return;
    if (arc.kind === 'feud') {
      if (killer?.id === o.id) ev.text += ' ' + fill(r.pick(['The feud that started back in District {A.d} was over.', '{B} stood over {A} for a long time. It didn\'t feel the way {B.he} had always imagined.']), { A: victim, B: o }, r);
      else if (r.chance(0.5)) event(g, phase, 'survival', fill(r.pick(['When {A}\'s face lit up the sky, {B} felt something {B.he} hadn\'t expected: nothing like relief.', '{B} had wanted {A} dead for years. Now {A.he} was, and {B} couldn\'t stop shaking.']), { A: victim, B: o }, r), { ids: [o.id, victim.id], arc: 'feud' });
      return;
    }
    if (mourners.some(m => m.id === o.id) || killer?.id === o.id) return;
    o.sanity = clamp(o.sanity - (arc.kind === 'lovers' ? 30 : 22), 0, 100);
    o.mourning = victim.id;
    const lines = {
      lovers: ['Somewhere across the arena, {B} heard the cannon and knew, before the sky said so, that it was {A}. {B.His} scream carried for miles.', 'When {A}\'s face appeared in the sky, {B} stopped walking. {B.He} sat down in the dirt and did not get up for an hour.'],
      protector: arc.canon ? ['Haymitch saw her face in the sky. "Sweetheart," he said, to no one. He had promised.'] : ['{B} had promised to keep {A} alive. When the cannon fired, {B} put {B.his} fist through the bark of a tree.'],
      siblings: ['{B} saw {A}\'s face in the sky and folded in half, as if the cannon had hit {B.him} too.'],
      crush: ['{B} watched {A}\'s face fade from the sky and never told anyone what {B.he} was feeling.'],
    }[arc.kind];
    if (lines) event(g, phase, 'alliance', fill(r.pick(lines), { A: victim, B: o }, r), { ids: [o.id, victim.id], arc: arc.kind });
    if ((arc.kind === 'lovers' || arc.kind === 'siblings') && killer?.alive && killer.id !== o.id) (g.rivals ||= []).push([o.id, killer.id]); // revenge
    g.timeline.push({ day: g.day, text: `${o.name} lost ${victim.name}` });
  });
}

// An ally steps in at the last second: pulls them clear, kills the attacker, or takes the blow.
const CANON_RESCUES = {
  'Haymitch Abernathy|Maysilee Donner': '{C} put a poisoned dart into {A}\'s neck before {A.he} could finish {B}. "You owe me," {C} said, and kept walking.',
  'Katniss Everdeen|Rue': '{C} pointed silently at the tracker jacker nest above {B}\'s head. {B} understood, and the nest came down on {A} instead.',
  'Peeta Mellark|Katniss Everdeen': '{C} put an arrow through {A}\'s hand before {A.he} could finish {B}.',
  'Katniss Everdeen|Peeta Mellark': '{C} threw {C.self} between them and took the blade meant for {B}, and kept fighting.',
};
function tryRescue(g, phase, ev, a, b) {
  const r = g.rng;
  const helpers = alliesOf(g, b).filter(c => c.id !== a.id && c.health > 25);
  if (!helpers.length) return null;
  const canonC = helpers.find(c => CANON_RESCUES[`${b.name}|${c.name}`]);
  const close = c => c.district === b.district || (g.bonds || []).some(x => x.ids?.includes(b.id) && x.ids?.includes(c.id));
  const heart = c => arcRescueBonus(g, b, c) > 0;
  const c = canonC || helpers.find(heart) || helpers.find(close) || r.pick(helpers);
  // The Career pack doesn't risk itself for anyone. Love makes people braver.
  const chance = canonC ? 0.75 : Math.max(0, ((b.career && c.career) ? 0.04 : close(c) ? 0.4 : 0.22) + arcRescueBonus(g, b, c));
  if (!r.chance(chance)) return null;
  const ctx = { A: a, B: b, C: c };
  const add = s => { ev.text += ' ' + fill(s, ctx, r); };
  ev.ids = [...new Set([...(ev.ids || []), c.id])];
  g.timeline.push({ day: g.day, text: `${c.name} saved ${b.name}` });
  b.savedBy = [...(b.savedBy || []), c.id];
  const canon = CANON_RESCUES[`${b.name}|${c.name}`];
  const roll = r.next();
  if (canon || roll < 0.55) {
    add(canon || r.fresh('rescue', ['{C} came out of nowhere and slammed into {A}, and {B} scrambled free.', '{C} hurled a rock that caught {A} in the temple. {B} got away.', 'Just as {A} raised {A.his} weapon, {C} dragged {B} out of reach and they ran.']));
    hurt(a, r.int(10, 25), c);
    return 'rescued';
  }
  if (roll < 0.8 && c.stats.combat + (c.weapon ? 2 : 0) >= a.stats.combat - 1 && !fated(g, a)) {
    add(r.pick(['{C} reached them first. {A} never saw {C.him} coming.', '{C} didn\'t hesitate: {A} went down before {A.he} could touch {B}.']));
    kill(g, phase, ev, a, { killer: c, cause: `killed by ${c.name}`, memoir: 'killed protecting their ally' });
    return 'rescued';
  }
  if (roll < 0.9 || fated(g, c) || alive(g).length <= floorOf(g)) { add(r.pick(['{C} pulled {B} clear at the last second, and they ran.', '{C} shoved {B} down a slope and leapt after {B.him}. {A} lost them in the trees.'])); hurt(c, r.int(5, 15), a); return 'rescued'; }
  add(r.pick(['{C} threw {C.self} in front of {B} and took the blow meant for {B.him}.', '{C} shouted {A}\'s name, drew {A.him} away from {B}, and did not outrun {A.him}.']));
  kill(g, phase, ev, c, { killer: a, cause: `killed by ${a.name}`, memoir: 'killed saving their ally' });
  c.death.sacrifice = b.id;
  return 'rescued';
}

function hurt(t, amount, by = null) {
  t.health = clamp(t.health - amount, 0, 100);
  if (by) t.lastHurtBy = by.id;
  if (amount >= 20) addStatus(t, 'wounded');
}

// ---------- combat ----------
// Returns the outcome; narration is appended to ev.
const FIGHT_BEATS = [
  '{A} and {B} circled each other, neither willing to strike first.',
  '{B} feinted left; {A} didn\'t fall for it.',
  'Steel rang against steel. {A} was pushed back a step, then two.',
  '{A} slipped on wet ground and rolled clear just as {B} struck where {A.his} head had been.',
  'For a moment they were close enough to hear each other breathe.',
  '{B} landed a blow that split {A}\'s lip. {A} spat blood and grinned.',
  '{A} threw a fistful of dirt into {B}\'s eyes.',
  'They crashed through the undergrowth, grappling, each trying to get on top.',
  '{A} thought of home for half a second. It nearly cost {A.him} everything.',
  'The cameras swung to follow. Somewhere in the Capitol, a crowd held its breath.',
];

// Main characters get their fights told in full, beat by beat.
function duel(g, phase, ev, a, b, opts = {}) {
  const mains = g.settings.mainCharacters;
  if (mains.length && (mains.includes(a.id) || mains.includes(b.id)) && !opts.noSpotlight) {
    const r = g.rng;
    const before = ev.text;
    const beats = r.shuffle(FIGHT_BEATS).slice(0, r.int(2, 4)).map(x => fill(x, { A: a, B: b }, r));
    const out = duelCore(g, phase, ev, a, b, opts);
    const outcome = ev.text.slice(before.length).trim();
    ev.text = [before, beats.join(' '), outcome].filter(Boolean).join(' ');
    ev.spotlight = { a: a.id, b: b.id, intro: before, beats, outcome, result: out };
    return out;
  }
  return duelCore(g, phase, ev, a, b, opts);
}

function duelCore(g, phase, ev, a, b, opts = {}) {
  const r = g.rng;
  const helpers = (opts.helpers || []).filter(h => h.alive);
  const endgame = alive(g).length <= 4;
  const swing = endgame ? 10 : 7;
  const pa = a.stats.combat * (a.career && endgame ? 0.75 : 1) + wPow(a) + a.health / 30 + r.int(0, swing) + helpers.length * 0.4
    + (opts.ambush ? 3 : 0) + (a.sanity < 20 ? 1 : 0) + (opts.bloodbath && a.career ? 2 : 0) + (fated(g, a) ? 4 : 0);
  const pb = b.stats.combat + wPow(b) + b.health / 30 + r.int(0, swing) + b.stats.stealth / (endgame ? 2 : 4) + (!b.career && (b.stats.intellect >= 8 || b.stats.survival >= 8) ? 1.5 : 0)
    + (endgame && !b.career ? (b.stats.stealth + b.stats.intellect + b.stats.survival) / 6 : 0)
    + alliesOf(g, b).filter(x => opts.defenders?.includes(x)).length * 1.5 + (fated(g, b) ? 4 : 0);
  let diff = pa - pb;
  if (fated(g, b) && diff > -1) diff = -2; // fate: the chosen one always slips away
  if (fated(g, a) && diff < -4) diff = -3;
  const aw = WEAPONS[a.weapon || 'none'];
  const bw = WEAPONS[b.weapon || 'none'];
  const ctx = { A: a, B: b, loc: phase.loc };
  const add = s => { ev.text += (ev.text ? ' ' : '') + fill(s, ctx, r); };
  if (!opts.silentOpen) add(r.fresh('atk-' + (a.weapon || 'none'), aw.attack));
  if (helpers.length) add(helpers.length === 1 ? fill('{C} closed in from the side.', { C: helpers[0] }, r) : 'The rest of the pack fanned out to cut off any escape.');
  const lethalLine = (diff > 2 || (diff > 0 && b.health < 35)) && alive(g).length > floorOf(g);
  if (lethalLine && !opts.bloodbath && tryRescue(g, phase, ev, a, b)) return 'escape';
  if (lethalLine) {
    add(r.fresh('kill-' + (a.weapon || 'none'), aw.kill));
    kill(g, phase, ev, b, { killer: a, cause: `killed by ${a.name}`, memoir: r.pick(aw.memoir) });
    a.sanity = clamp(a.sanity - (a.career ? 3 : 12), 0, 100);
    if (b.weapon && r.chance(0.5)) giveWeapon(a, b.weapon);
    a.food += Math.min(b.food, 2);
    return 'kill';
  }
  if (diff > -1) {
    add(r.fresh('wound-' + (a.weapon || 'none'), aw.wound));
    hurt(b, r.int(22, 42), a);
    if (b.health <= 0) {
      add(fill('{B} collapsed and did not get up.', ctx, r));
      kill(g, phase, ev, b, { killer: a, cause: `killed by ${a.name}`, memoir: r.pick(aw.memoir) });
      return 'kill';
    }
    add(fill(r.pick(['{B} [crashed|limped|crawled] into the [undergrowth|dark|smoke] and escaped.', '{B} got away, but {B.he} was leaving a trail of blood.', '{A} let {B} go; the wound would do the work.']), ctx, r));
    return 'wound';
  }
  if (diff > -5) {
    add(fill(r.pick(['{B} saw it coming and dodged, vanishing into the [trees|rocks|tall grass].', '{B} twisted away at the last second and ran.', 'The attack missed, and {B} was gone before {A} could try again.']), ctx, r));
    if (r.chance(0.35)) hurt(a, r.int(5, 15), b);
    return 'escape';
  }
  // Upset: the target turns the fight around.
  add(fill(r.pick(['But {B} was ready.', 'It was a mistake: {B} had been waiting for exactly this.', '{B} did not run.']), ctx, r));
  if (diff < -7 || a.health < 35) {
    add(fill(r.fresh('kill-' + (b.weapon || 'none'), bw.kill), { A: b, B: a, loc: phase.loc }, r));
    kill(g, phase, ev, a, { killer: b, cause: `killed by ${b.name}`, memoir: r.pick(bw.memoir) });
    b.sponsorPoints += 3; // underdog drama sells
    return 'reversed';
  }
  add(fill(r.fresh('wound-' + (b.weapon || 'none'), bw.wound), { A: b, B: a }, r));
  hurt(a, r.int(20, 35), b);
  return 'repelled';
}

// ---------- phase flow ----------
export function nextStageLabel(g) {
  if (g.finished) return 'Finished';
  if (g.stage === 'prequel') return 'The Bloodbath';
  if (g.stage === 'bloodbath' || g.stage === 'night') return `Day ${g.stage === 'bloodbath' ? 1 : g.day + 1}`;
  return `Night ${g.day}`;
}

// Sponsor coins: the player sends a parachute; it lands at the start of the next phase.
export function sendGift(g, target, kind) { (g.playerGifts ||= []).push({ target, kind }); }

export function runNextPhase(g) {
  if (g.finished) return null;
  let phase;
  if (g.stage === 'prequel') { g.day = 1; phase = newPhase(g, 'bloodbath', 'The Bloodbath'); runBloodbath(g, phase); g.stage = 'bloodbath'; }
  else if (g.stage === 'bloodbath') { phase = newPhase(g, 'day', 'Day 1'); runDayNight(g, phase, false); g.stage = 'day'; }
  else if (g.stage === 'day') { phase = newPhase(g, 'night', `Night ${g.day}`); runDayNight(g, phase, true); g.stage = 'night'; }
  else { g.day += 1; phase = newPhase(g, 'day', `Day ${g.day}`); runDayNight(g, phase, false); g.stage = 'day'; }
  checkEnd(g, phase);
  // End of a day/night cycle (or the end of the Games): the fallen appear in the sky.
  // A night with no cannons gets no ceremony: just the seal and the anthem, and the sky goes dark.
  if (phase.kind === 'night' || g.finished) {
    if (g.pendingFallen.length) {
      phase.ceremony = { day: g.day, fallen: [...g.pendingFallen] };
      g.ceremonies.push(phase.ceremony);
    } else if (!g.finished) {
      event(g, phase, 'survival', g.rng.pick([
        'No cannons today. The anthem played, the seal of Panem lit the sky, and then it went dark.',
        'The anthem rang out over the arena, but no faces followed it. Nobody had died today.',
        'Only the seal of Panem appeared in the sky tonight. Every tribute who was alive this morning was still alive.',
      ]), { quietSky: true });
    }
    g.pendingFallen = [];
  }
  g.quietPhases = phase.deaths.length ? 0 : g.quietPhases + 1;
  presidentReview(g, phase, (ph, type, text, extra) => event(g, ph, type, text, extra));
  return phase;
}

function newPhase(g, kind, label) {
  const p = { kind, label, day: g.day, events: [], deaths: [], loc: loc(g), aliveAtStart: alive(g).map(t => t.id) };
  g.phases.push(p);
  return p;
}

function checkEnd(g, phase) {
  const left = alive(g);
  // Nobody left is allowed to die, and there are more of them than victors: protection gives way.
  if (!g.overtime && left.length > victorCap(g) && left.every(t => fated(g, t))) {
    g.overtime = true;
    g.timeline.push({ day: g.day, text: 'Every tribute left was protected. The Gamemakers let the arena decide.' });
  }
  if (floorOf(g) === 1 && g.settings.ruleChange && g.rule.announced && !g.finished && left.length === 2 && left[0].district === left[1].district && isAlly(left[0], left[1])) {
    finishRuleChange(g, phase, left);
    return;
  }
  if (left.length === 2 && (floorOf(g) === 2 || (g.settings.fatedVictors.length === 2 && left.every(t => fated(g, t))))) {
    const [a, b] = left;
    if (!isAlly(a, b)) event(g, phase, 'alliance', fill('Only {A} and {B} were left. They faced each other across the clearing, and neither raised a weapon.', { A: a, B: b }, g.rng), { ids: [a.id, b.id] });
    event(g, phase, 'gamemaker', fill('For a long moment the arena was silent. Then the trumpets: "Ladies and gentlemen, in an unprecedented decision, the Gamemakers present the victors of the {n} Hunger Games: {A} and {B}!" Somewhere in the Capitol, the President was not smiling.', { A: a, B: b, n: ordinal(g.settings.gameNumber) }, g.rng), { ids: [a.id, b.id] });
    g.timeline.push({ day: g.day, text: `Two victors crowned: ${a.name} and ${b.name}` });
    g.victors = [a.id, b.id]; g.finished = true; g.defiance = true;
    return;
  }
  // Two allies left and only one may win: some of them refuse to play (the 74th's berries).
  if (left.length === 2 && floorOf(g) === 1 && !g.standoffTried && isAlly(left[0], left[1]) && g.settings.fatedVictors.filter(id => left.some(t => t.id === id)).length !== 1) {
    g.standoffTried = true;
    const bond = left[0].district === left[1].district || (g.bonds || []).some(x => x.ids?.includes(left[0].id) && x.ids?.includes(left[1].id));
    const love = ['lovers', 'siblings', 'crush'].includes(arcBetween(g, left[0], left[1])?.kind);
    if (g.rng.chance(love ? 0.75 : bond ? 0.45 : 0.2)) {
      const [a, b] = left;
      event(g, phase, 'defiance', fill(g.rng.pick([
        'Only {A} and {B} were left. They would not fight. {A} held out a handful of poisonous berries and {B} took half. "On three." The trumpets cut them off: "Stop! Ladies and gentlemen, I present the victors of the {n} Hunger Games!"',
        '{A} and {B} stood back to back and dropped their weapons in front of every camera in the arena. The Gamemakers waited a full day for one of them to break. Neither did. In the end the trumpets sounded for both.',
      ]), { A: a, B: b, n: ordinal(g.settings.gameNumber) }, g.rng), { ids: [a.id, b.id] });
      [a, b].forEach(t => { t.defiance += 2; t.defianceActs.push('forced the Gamemakers to crown two victors'); });
      g.timeline.push({ day: g.day, text: `${a.name} and ${b.name} refused to kill each other and forced the Gamemakers to crown two victors` });
      g.victors = [a.id, b.id]; g.finished = true; g.defiance = true;
      return;
    }
  }
  if (left.length <= 1) {
    g.finished = true;
    g.victors = left.map(t => t.id);
    const ev = event(g, phase, 'gamemaker', left.length ? fill('Trumpets blared across the arena. "Ladies and gentlemen, I am pleased to present the victor of the {n} Hunger Games... {A}, District {A.d}!"', { A: left[0], n: ordinal(g.settings.gameNumber) }, g.rng) : 'No one is left alive.');
    ev.ids = left.map(t => t.id);
    g.timeline.push({ day: g.day, text: `Victor crowned: ${left[0]?.name}` });
  }
}

function finishRuleChange(g, phase, [a, b]) {
  const r = g.rng;
  const ctx = { A: a, B: b };
  event(g, phase, 'gamemaker', fill('Claudius Templesmith\'s voice boomed: "The earlier revision has been revoked. Only one winner may be crowned." {A} and {B} stared at each other across the clearing.', ctx, r), { ids: [a.id, b.id] });
  g.timeline.push({ day: g.day, text: 'The Gamemakers revoked the rule change' });
  if (r.chance(0.7)) {
    event(g, phase, 'gamemaker', fill('{A} pulled out a handful of nightlock berries and poured half into {B}\'s palm. "Together," {A.he} whispered. "On three." The berries touched their lips. "Stop! Stop!" the announcer screamed. "Ladies and gentlemen, I present the victors of the {n} Hunger Games!"', { ...ctx, n: ordinal(g.settings.gameNumber) }, r), { ids: [a.id, b.id] });
    g.timeline.push({ day: g.day, text: 'Nightlock gambit: two victors crowned. The Capitol will not forget it.' });
    g.victors = [a.id, b.id];
    g.defiance = true;
  } else {
    // A fated victor is never the one who dies here.
    const [k, v] = fated(g, b) && !fated(g, a) ? [b, a] : [a, b];
    const kctx = { A: k, B: v };
    const ev = event(g, phase, 'combat', '');
    ev.text = fill('Neither could do it, until {A} decided it had to be {B.him}. ', kctx, r);
    if (kill(g, phase, ev, v, { killer: k, cause: `killed by ${k.name}`, memoir: 'killed by their own district partner after the rule was revoked' })) {
      ev.text += fill('{A} didn\'t look away. The cannon fired, and the trumpets followed.', kctx, r);
      g.victors = [k.id];
    } else {
      ev.text += fill('{A.He} lowered the knife. {A.He} couldn\'t. In the end, the Gamemakers crowned them both rather than broadcast nothing.', kctx, r);
      g.victors = [a.id, b.id]; g.defiance = true;
    }
  }
  g.finished = true;
}

export const ordinal = n => {
  const s = ['th', 'st', 'nd', 'rd']; const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

// ---------- Bloodbath ----------
function runBloodbath(g, phase) {
  const r = g.rng;
  if (g.settings.headGamemaker) event(g, phase, 'gamemaker', `In the Gamemakers' control room, Head Gamemaker ${g.settings.headGamemaker} raised a glass to the screens.`);
  event(g, phase, 'gamemaker', r.pick([
    'The plates rose into the light. Sixty seconds. The Cornucopia gleamed at the centre, spilling weapons and packs across the grass. The gong sounded.',
    'Sixty seconds on the metal plates. Then the gong, and the Games began.',
  ]));
  // Very rarely a tribute steps off the plate before the gong, and the mines do the rest.
  const jumpers = alive(g).filter(t => !t.career && !fated(g, t) && !(g.settings.mainCharacters || []).includes(t.id) && t.name !== 'Katniss Everdeen');
  if (jumpers.length && alive(g).length > floorOf(g) + 2 && (g.forcePlateMine || r.chance(0.035))) {
    const t = r.weighted(jumpers.map(x => [x, 1 + (100 - x.sanity) / 25 + (x.bodyDouble ? 2 : 0)]));
    const at = r.int(12, 48); // seconds left on the clock
    const ev = event(g, phase, 'bloodbath', fill(r.pick([
      'With {s} seconds still on the clock, {A} stepped off {A.his} plate. Nobody ever knew if it was panic or a choice. The land mines answered before {A.he} took a second step.',
      '{A} had been staring at the Cornucopia too hard. At {s} seconds {A.he} leaned, slipped, and set one foot on the grass. The mine took {A.him} and threw earth over the tributes on either side.',
      '{A} heard the count reach {s} and simply could not stand there any longer. The explosion rocked the whole circle of plates. Everyone else stayed very, very still.',
    ]), { A: t, s: at }, r), { ids: [t.id], bb: 'mine' });
    if (kill(g, phase, ev, t, { cause: 'stepped off the launch plate before the gong and hit a land mine', memoir: 'stepped off the plate too early' })) {
      phase.plateMine = { id: t.id, at };
      g.timeline.push({ day: 1, text: `${t.name} stepped off the plate early and was killed by a land mine` });
    } else phase.events = phase.events.filter(e => e !== ev);
  }
  const field = r.shuffle(alive(g));
  const runners = [], edge = [], fleers = [];
  field.forEach(t => {
    const rush = t.career ? 0.92 : 0.15 + t.stats.combat * 0.05 + (t.archetype === 'Fighter' ? 0.15 : 0);
    if (r.chance(rush)) runners.push(t);
    else if (r.chance(0.5)) edge.push(t);
    else fleers.push(t);
  });
  // For the animated Cornucopia: who ran in, who hovered at the edge, who fled and where.
  phase.cornucopia = { roles: {}, dest: {} };
  runners.forEach(t => { phase.cornucopia.roles[t.id] = 'run'; });
  edge.forEach(t => { phase.cornucopia.roles[t.id] = 'edge'; });
  fleers.forEach(t => { phase.cornucopia.roles[t.id] = 'flee'; });
  // Weapons grabbed in the scramble
  runners.forEach(t => {
    const key = t.signature && r.chance(0.6) ? t.signature : r.pick(LOOT_WEAPONS);
    giveWeapon(t, key);
    t.food += r.int(1, 3); t.water += r.int(1, 2);
    if (r.chance(0.3)) t.medicine += 1;
  });
  // Fights at the horn
  const fights = Math.max(1, Math.round(runners.length * 0.85 + edge.length * 0.25));
  for (let i = 0; i < fights; i++) {
    const pool = runners.filter(t => t.alive);
    if (pool.length < 1 || alive(g).length <= floorOf(g)) break;
    const attacker = r.weighted(pool.map(t => [t, t.stats.combat + (t.career ? 4 : 0)]));
    const targets = [...pool, ...edge.filter(t => t.alive && r.chance(0.6))]
      .filter(t => t.id !== attacker.id && !(attacker.career && t.career));
    if (!targets.length) continue;
    const target = r.pick(targets);
    const ev = event(g, phase, 'bloodbath', '', { ids: [attacker.id, target.id], bb: 'fight' });
    ev.text = fill(r.fresh('bb-open', [
      '{A} reached the horn first.', 'In the chaos around the Cornucopia, {A} spotted {B}.', '{A} snatched up {A.aw} from the pile and turned.',
      '{B} grabbed for a pack, and {A} saw the opening.', 'Steps from the mouth of the Cornucopia, {A} and {B} collided.',
    ]), { A: attacker, B: target }, r);
    duel(g, phase, ev, attacker, target, { bloodbath: true, silentOpen: r.chance(0.5) });
  }
  // Ranged picks on fleeing tributes
  const throwers = runners.filter(t => t.alive && t.weapon && WEAPONS[t.weapon].ranged);
  fleers.concat(edge).filter(t => t.alive).forEach(t => {
    if (throwers.length && r.chance(0.12)) {
      const a = r.pick(throwers);
      if (!a.alive || alive(g).length <= floorOf(g)) return;
      const ev = event(g, phase, 'bloodbath', fill('{B} was nearly at the treeline when {A} turned.', { A: a, B: t }, r), { ids: [a.id, t.id], bb: 'shot' });
      duel(g, phase, ev, a, t, { bloodbath: true, silentOpen: true });
    }
  });
  edge.filter(t => t.alive).forEach(t => {
    const got = r.pick(['food', 'water', 'gear', 'medicine']);
    if (got === 'food') t.food += 2; if (got === 'water') t.water += 2; if (got === 'medicine') t.medicine += 1;
    const item = r.pick(SUPPLIES[got]);
    if (got === 'gear') t.gear.push(item);
    const place = loc(g);
    phase.cornucopia.dest[t.id] = place;
    let line = r.fresh('bb-edge', [
      '{A} snatched {item} from the edge of the field and sprinted for cover.',
      '{A} fought another tribute for a backpack, got it, and ran. Inside: {item}.',
      '{A} grabbed {item} and disappeared into {loc}.',
      '{A} hesitated a moment too long, then scooped up {item} and ran.',
    ]);
    if (r.chance(0.25)) { const wk = r.pick(LOOT_WEAPONS); giveWeapon(t, wk); line += ' {A.He} also came away with {A.aw}.'; }
    event(g, phase, 'bloodbath', fill(line, { A: t, item, loc: place }, r), { ids: [t.id], bb: 'grab' });
  });
  const fled = fleers.filter(t => t.alive);
  if (fled.length) {
    fled.forEach(t => { phase.cornucopia.dest[t.id] = loc(g); });
    const ev = event(g, phase, 'survival', '', { ids: fled.map(t => t.id), bb: 'flee' });
    // Where each of them went, so the scene can show the scatter.
    const where = fled.map(t => `@{${t.id}} for ${phase.cornucopia.dest[t.id]}`);
    ev.text = fled.length === 1
      ? fill(r.pick(['{A} ignored the Cornucopia entirely and ran for {loc}.', '{A} ran the moment the gong sounded, with nothing but the clothes on {A.his} back, straight for {loc}.']), { A: fled[0], loc: phase.cornucopia.dest[fled[0].id] }, r)
      : `${fled.map(t => `@{${t.id}}`).join(', ')} ran from the Cornucopia empty-handed rather than face the Careers: ${where.join(', ')}.`;
  }
  // Career pack
  const careers = alive(g).filter(t => t.career);
  if (careers.length >= 2) {
    const a = { id: g.alliances.length, name: 'The Career Pack', career: true, members: careers.map(t => t.id) };
    g.alliances.push(a); careers.forEach(t => { t.alliance = a.id; });
    g.careerCamp = true;
    event(g, phase, 'alliance', `When the dust settled, ${careers.map(t => `@{${t.id}}`).join(', ')} stood together at the Cornucopia. The Career Pack had claimed the supplies, and the arena.`, { ids: careers.map(t => t.id), bb: 'pack' });
    g.timeline.push({ day: 1, text: `The Career Pack formed (${careers.length} tributes)` });
  }
  formBonds(g, phase);
  if (phase.deaths.length) {
    event(g, phase, 'gamemaker', `The cannons began once the bloodbath was over. ${phase.deaths.length} shot${phase.deaths.length > 1 ? 's' : ''}. ${phase.deaths.length} dead.`);
    g.timeline.push({ day: 1, text: `Bloodbath: ${phase.deaths.length} tributes died at the Cornucopia` });
  }
}

function formBonds(g, phase) {
  const r = g.rng;
  g.bonds.forEach(b => {
    if (b.formed || (b.after || 1) > g.day) return;
    const members = (b.ids ? b.ids.map(id => byId(g, id)) : b.names.map(n => g.tributes.find(t => t.name === n))).filter(t => t && t.alive);
    if (members.length < 2 || !r.chance(b.chance)) return;
    b.formed = true;
    const careerBond = members.every(t => t.career);
    if (careerBond) return; // the Career Pack already covers it
    members.forEach(t => narrateLeave(g, phase, t));
    const a = { id: g.alliances.length, name: `${members[0].name.split(' ')[0]}'s alliance`, members: members.map(t => t.id) };
    g.alliances.push(a); members.forEach(t => { t.alliance = a.id; });
    event(g, phase, 'alliance', fill(r.pick([
      '{list} found each other in {loc} and agreed to stick together, for now.',
      'A quiet signal, a nod: {list} became allies.',
    ]), { list: members.map(t => `@{${t.id}}`).join(', '), loc: loc(g) }, r), { ids: members.map(t => t.id) });
    g.timeline.push({ day: g.day, text: `Alliance formed: ${members.map(t => t.name).join(', ')}` });
  });
}

// ---------- Day / Night ----------
function runDayNight(g, phase, night) {
  const r = g.rng;
  const start = alive(g);
  // 1. Needs and attrition
  start.forEach(t => {
    t.hunger = clamp(t.hunger + (night ? 6 : 11) - (t.stats.survival >= 8 ? 2 : 0), 0, 100);
    t.thirst = clamp(t.thirst + (night ? 8 : 15) + (g.settings.arena === '50th' ? 4 : 0), 0, 100);
    if (t.food > 0 && t.hunger > 35) { t.food -= 1; t.hunger = clamp(t.hunger - 35, 0, 100); }
    if (t.water > 0 && t.thirst > 35) { t.water -= 1; t.thirst = clamp(t.thirst - 45, 0, 100); }
    if (t.hunger > 75) t.health -= 6;
    if (t.thirst > 80) t.health -= 12;
    if (hasStatus(t, 'wounded')) { t.health -= hasStatus(t, 'infected') ? 10 : 4; if (r.chance(0.15)) addStatus(t, 'infected'); }
    t.sanity = clamp(t.sanity - (t.hunger > 60 ? 4 : 1) - (t.alliance == null ? 2 : 0), 0, 100);
    t.health = clamp(t.health, fated(g, t) ? 10 : 0, 100);
  });

  // 2. Announcements: Feast, rule change
  const total = g.tributes.length;
  if (!g.feast.announced && g.day >= 3 && !night && (start.length <= total * 0.55 || g.day >= 5) && start.length > 3) {
    g.feast.announced = true; g.feast.day = g.day + 1;
    event(g, phase, 'feast', 'Trumpets. A voice from the sky: "Tomorrow at dawn there will be a feast at the Cornucopia. Each of you needs something desperately, and we plan to be generous hosts."');
    g.timeline.push({ day: g.day, text: 'The Gamemakers announced a Feast' });
  }
  if (g.settings.ruleChange && !g.rule.announced && (start.length <= Math.ceil(total / 2) || g.rule.ordered) && !night) {
    g.rule.announced = true;
    event(g, phase, 'gamemaker', 'Claudius Templesmith\'s voice: "Attention tributes. A rule change: two tributes from the same district may be declared winners, if they are the last two alive."');
    g.timeline.push({ day: g.day, text: 'Rule change: two victors from one district allowed' });
    const pairs = {};
    start.forEach(t => { (pairs[t.district] ||= []).push(t); });
    Object.values(pairs).forEach(list => {
      if (list.length === 2 && !isAlly(list[0], list[1]) && !(list[0].career && list[1].career)) {
        list.forEach(t => narrateLeave(g, phase, t));
        const a = { id: g.alliances.length, name: `District ${list[0].district}`, members: list.map(t => t.id) };
        g.alliances.push(a); list.forEach(t => { t.alliance = a.id; });
        event(g, phase, 'alliance', fill('{A} heard it and immediately went looking for {B}.', { A: list[0], B: list[1] }, r), { ids: list.map(t => t.id) });
      }
    });
  }
  formBonds(g, phase);

  const processed = new Set();

  // 2a. Director's cut: the player marked tributes to die in this phase.
  (g.doomed || []).splice(0).forEach(id => {
    const t = byId(g, id);
    if (!t?.alive || alive(g).length <= floorOf(g)) return;
    if (g.settings.fatedVictors.includes(t.id)) return;
    processed.add(t.id);
    doomDeath(g, phase, t, processed);
  });

  // 2a'. Parachutes the player paid for with sponsor coins.
  (g.playerGifts || []).splice(0).forEach(({ target, kind }) => {
    const t = byId(g, target);
    if (!t?.alive) return;
    let gift;
    if (kind === 'medicine') { t.health = clamp(t.health + 45, 0, 100); dropStatus(t, 'infected'); dropStatus(t, 'wounded'); gift = 'Capitol medicine that closed the wound overnight'; }
    else if (kind === 'water') { t.water += 3; t.thirst = 0; gift = 'two bottles of clean water'; }
    else if (kind === 'weapon') { const key = t.signature || r.pick(['knives', 'spear', 'sickle', 'bow']); giveWeapon(t, key); gift = `${/knives$/.test(WEAPONS[key].name) ? 'a set of ' : /^[aeiou]/.test(WEAPONS[key].name) ? 'an ' : 'a '}${WEAPONS[key].name}`; }
    else { t.food += 3; t.hunger = clamp(t.hunger - 45, 0, 100); gift = 'a parcel of bread, cheese and dried fruit'; }
    t.sanity = clamp(t.sanity + 8, 0, 100);
    event(g, phase, 'sponsor', fill(r.pick([
      'A silver parachute with your sponsor\'s seal drifted down to {A}. Inside: {gift}.',
      'Your gift reached {A}: {gift}, and a note that said "We\'re watching. Keep going."',
    ]), { A: t, gift }, r), { ids: [t.id], playerGift: true });
  });

  // 2b. Orders from the Control Room (player as Gamemaker or President)
  applyOrders(g, phase, {
    processed, isAlly,
    event: (ph, type, text, extra) => event(g, ph, type, text, extra),
    kill: (ph, ev, t, o) => kill(g, ph, ev, t, o),
    hurt, alive: () => alive(g), byId: id => byId(g, id),
    duel: (ph, ev, a, b) => duel(g, ph, ev, a, b, { silentOpen: false }),
    runHazardById: (h, target) => runHazard(g, phase, night, processed, h, target),
  });

  // 3. Feast
  if (g.feast.announced && !g.feast.done && g.day >= g.feast.day && !night) {
    g.feast.done = true; runFeast(g, phase, processed);
  }

  // 4a. President Snow answers defiance
  alive(g).filter(t => t.defiance > 0 && !t.spared && !processed.has(t.id)).forEach(t => snowsWrath(g, phase, t, night, processed));

  // 4. Gamemaker hazard (more likely when the audience is bored)
  let p = INTENSITY[g.settings.intensity] ?? 0.35;
  if (g.hazardBlackout > 0) { g.hazardBlackout -= 1; p = 0; }
  if (p > 0) p += Math.min(0.35, g.quietPhases * 0.15);
  if (r.chance(p) && alive(g).length > 2) runHazard(g, phase, night, processed);

  // 5. Pack fractures and betrayals
  checkBetrayals(g, phase, processed);

  // 6. Traps catch someone
  g.traps = g.traps.filter(tr => {
    const owner = byId(g, tr.owner);
    if (!r.chance(0.25)) return true;
    const victims = alive(g).filter(t => t.id !== tr.owner && !isAlly(t, owner) && !processed.has(t.id));
    if (!victims.length) return true;
    const v = r.pick(victims);
    processed.add(v.id);
    const ev = event(g, phase, 'combat', '', { ids: [owner.id, v.id] });
    const lethal = !fated(g, v) && r.chance(0.45 + (owner.stats.intellect - v.stats.intellect) * 0.05);
    if (lethal) {
      ev.text = fill(r.pick(['{B} stepped into the snare {A} had set days ago. The trap did exactly what it was built to do.', 'A deadfall built by {A} came down on {B}.', '{B} triggered {A}\'s trap: a sharpened stake swung out of the brush.']), { A: owner, B: v }, r);
      kill(g, phase, ev, v, { killer: owner.alive ? owner : owner, cause: `caught in ${owner.name}'s trap`, memoir: 'caught in a trap' });
    } else {
      ev.text = fill('{B} sprang one of {A}\'s traps but tore free, badly hurt.', { A: owner, B: v }, r);
      hurt(v, r.int(15, 35), owner);
    }
    return false;
  });

  // 7. Individual and pack actions
  const quiet = [];
  g.huntBudget = Math.max(1, Math.round(alive(g).length / (night ? 7 : 5)));
  r.shuffle(alive(g)).forEach(t => {
    if (!t.alive || processed.has(t.id) || g.finished || alive(g).length <= floorOf(g)) return;
    act(g, phase, t, night, processed, quiet);
  });

  // 8. Sponsors
  if (g.settings.sponsors) alive(g).forEach(t => sponsorCheck(g, phase, t));

  // 8b. A story arc gets a quiet moment at night
  if (night && !g.finished) { const v = arcNight(g); if (v) event(g, phase, 'alliance', v.text, { ids: v.ids, arc: v.tag }); }

  // 9. Wounds, starvation and dehydration claim the weak
  alive(g).forEach(t => {
    if (t.health > 0) return;
    const killer = t.lastHurtBy != null ? byId(g, t.lastHurtBy) : null;
    const cause = t.thirst > 80 ? 'dehydration' : t.hunger > 75 ? 'starvation' : 'infected wounds';
    const ev = event(g, phase, 'survival', fill(r.pick({
      dehydration: ['{A}\'s lips cracked, {A.his} tongue swelled, and {A.he} lay down in {loc} and did not get up.', 'Dehydration finished what the arena started. {A} died with an empty canteen in {A.his} hand.'],
      starvation: ['{A} had not eaten in days. {A.He} fell asleep in {loc} and never woke.', 'Starvation took {A} quietly.'],
      'infected wounds': ['{A}\'s wounds had turned black with infection. {A.He} died shivering in {loc}.', 'The wound never closed. {A} bled out slowly, alone.'],
    }[cause]), { A: t, loc: loc(g) }, r), { ids: [t.id] });
    if (!kill(g, phase, ev, t, { killer: cause === 'infected wounds' && killer?.alive ? killer : null, cause, memoir: cause === 'infected wounds' ? 'died of infected wounds' : `died of ${cause}` })) {
      t.health = 5; ev.text += ' Somehow, impossibly, the cannon did not fire.';
    }
  });

  // 10. Quiet tributes in one line
  if (quiet.length) {
    const ids = quiet.filter(id => byId(g, id).alive);
    if (ids.length) event(g, phase, 'survival', r.pick([
      `Elsewhere, ${listTokens(ids)} kept their heads down and made it through the ${night ? 'night' : 'day'}.`,
      `${listTokens(ids)} stayed hidden, conserved their strength, and waited.`,
      `The cameras barely found ${listTokens(ids)} this ${night ? 'night' : 'day'}. That is how you stay alive.`,
    ]), { ids });
  }
}

const listTokens = ids => ids.length === 1 ? `@{${ids[0]}}` : `${ids.slice(0, -1).map(id => `@{${id}}`).join(', ')} and @{${ids[ids.length - 1]}}`;

function runFeast(g, phase, processed) {
  const r = g.rng;
  event(g, phase, 'feast', 'Dawn. A table rose from the ground beside the Cornucopia, piled with backpacks marked with district numbers.');
  g.timeline.push({ day: g.day, text: 'The Feast at the Cornucopia' });
  const goers = alive(g).filter(t => t.career || t.health < 60 || t.hunger > 55 || t.thirst > 55 || r.chance(0.2));
  if (!goers.length) { event(g, phase, 'feast', 'No one came. The Gamemakers would not forgive that.'); return; }
  r.shuffle(goers).forEach(t => {
    if (!t.alive || processed.has(t.id) || alive(g).length <= floorOf(g)) return;
    processed.add(t.id);
    const enemies = goers.filter(o => o.alive && o.id !== t.id && !isAlly(o, t) && !processed.has(o.id));
    if (enemies.length && r.chance(0.55)) {
      const o = r.pick(enemies); processed.add(o.id);
      const ev = event(g, phase, 'feast', fill(r.pick(['{A} broke from cover and ran for the table, and {B} was already there.', '{B} grabbed a pack. {A} grabbed {B}.']), { A: t, B: o }, r), { ids: [t.id, o.id] });
      duel(g, phase, ev, t, o, { silentOpen: true });
    }
    if (t.alive) {
      t.medicine += 1; t.food += 2; t.water += 2; t.health = clamp(t.health + 25, 0, 100); dropStatus(t, 'infected');
      event(g, phase, 'feast', fill(r.pick(['{A} snatched the pack marked {A.d} and escaped. Inside was exactly what {A.he} needed.', '{A} made it to the table and back, clutching {A.his} district\'s pack.']), { A: t }, r), { ids: [t.id] });
    }
  });
}

// A death the player wrote in. It still has to make sense: another tribute finds them,
// or the arena does.
function doomDeath(g, phase, t, processed) {
  const r = g.rng;
  const killers = alive(g).filter(o => o.id !== t.id && !isAlly(o, t));
  if (killers.length && r.chance(0.55)) {
    const k = r.weighted(killers.map(o => [o, (o.career ? 3 : 1) + o.stats.combat / 3]));
    processed.add(k.id);
    const w = WEAPONS[k.weapon || 'none'];
    const ctx = { A: k, B: t, loc: loc(g) };
    const ev = event(g, phase, 'combat', fill(r.pick(['{A} found {B} alone at {loc}.', '{B} never heard {A} coming.', '{B} had nowhere left to run, and {A} knew it.']), ctx, r), { ids: [k.id, t.id] });
    ev.text += ' ' + fill(r.fresh('kill-' + (k.weapon || 'none'), w.kill), ctx, r);
    kill(g, phase, ev, t, { killer: k, cause: `killed by ${k.name}`, memoir: r.pick(w.memoir) });
    return ev;
  }
  const m = r.pick(arenaMishaps(g, MISHAPS));
  const ev = event(g, phase, 'hazard', fill(r.pick(m.death), { A: t, loc: loc(g), d: DISTRICTS[t.district]?.industry?.toLowerCase() }, r), { ids: [t.id] });
  kill(g, phase, ev, t, { cause: m.cause, memoir: m.memoir });
  return ev;
}

// The arena kills too: poison, falls, rivers, fever, cold.
function doMishap(g, phase, t, night, ctx) {
  const r = g.rng;
  const pool = arenaMishaps(g, MISHAPS.filter(m => (!m.when || m.when(t)) && (!m.night || night)));
  const m = r.fresh('mishap', pool);
  const saves = m.save.reduce((n, k) => n + t.stats[k], 0) / m.save.length;
  const deathP = fated(g, t) ? 0 : clamp(m.lethality - (saves - 5) * 0.05 - (t.health - 60) / 250, 0.04, 0.8);
  const roll = r.next();
  const ev = event(g, phase, roll < deathP ? 'hazard' : 'survival', '', { ids: [t.id] });
  if (roll < deathP && alive(g).length > floorOf(g)) {
    ev.text = fill(r.pick(m.death), ctx, r);
    kill(g, phase, ev, t, { cause: m.cause, memoir: m.memoir });
  } else if (roll < deathP + 0.3) {
    ev.text = fill(r.pick(m.hurt), ctx, r);
    hurt(t, r.int(12, 28));
    if (t.health <= 0) t.health = 5;
  } else ev.text = fill(r.pick(m.safe), ctx, r);
  return ev;
}

// A lone tribute runs into one of this arena's muttations or creatures.
function doMutt(g, phase, t, night, processed) {
  const r = g.rng;
  const pool = HAZARDS.filter(h => g.settings.hazardSets.includes(h.games) && h.death && h.lone !== false && /mutt|wolf|bird|monkey|squirrel|snake|jacker|insect|hornet|crow|eel|moth|jabber/i.test(h.id + ' ' + h.name));
  if (!pool.length) return doMishap(g, phase, t, night, { A: t, loc: loc(g), d: DISTRICTS[t.district]?.industry?.toLowerCase() });
  const h = r.pick(pool);
  const saves = h.save.reduce((n, k) => n + t.stats[k], 0) / Math.max(1, h.save.length);
  const deathP = fated(g, t) ? 0 : clamp(h.lethality * 0.8 - (saves - 5) * 0.06 - (t.health - 60) / 300, 0.05, 0.75);
  const roll = r.next();
  const ev = event(g, phase, 'hazard', '', { ids: [t.id], hazard: h.name });
  const allies = alliesOf(g, t);
  if (roll < deathP && alive(g).length > floorOf(g)) {
    ev.text = fill(`Alone at {loc}, {A} ran into ${h.name.toLowerCase()}. `, { A: t, loc: loc(g) }, r) + fill(r.pick(h.death), { A: t }, r);
    if (allies.length && r.chance(0.3)) ev.text += ' ' + fill('{B} heard the screaming and got there too late.', { A: t, B: r.pick(allies) }, r);
    kill(g, phase, ev, t, { cause: h.name, memoir: h.memoir });
  } else if (roll < deathP + 0.35) {
    ev.text = fill(r.pick(h.injury), { A: t }, r);
    hurt(t, r.int(15, 30));
    if (t.health <= 0) t.health = 5;
  } else ev.text = fill(r.pick(h.escape), { A: t }, r);
  processed.add(t.id);
  return ev;
}

function runHazard(g, phase, night, processed, forced = null, target = null) {
  const r = g.rng;
  if (forced) return resolveHazard(g, phase, processed, forced, target, true);
  const pool = HAZARDS.filter(h => g.settings.hazardSets.includes(h.games) && (!h.time || h.time === (night ? 'night' : 'day') || h.time === 'any'))
    .filter(h => !g.hazardLog.slice(-2).includes(h.id));
  if (!pool.length) return;
  const h = r.pick(pool);
  return resolveHazard(g, phase, processed, h, null, false);
}

function resolveHazard(g, phase, processed, h, target, ordered) {
  const r = g.rng;
  g.hazardLog.push(h.id);
  const ev = event(g, phase, 'hazard', r.pick(h.intro), { hazard: h.name });
  if (!ordered) g.timeline.push({ day: g.day, text: `${phase.label}: ${h.name}` });
  if (h.special === 'scramble') { runScramble(g, phase, processed); return; }
  const victims = target ? [target, ...alive(g).filter(t => t.id !== target.id && !processed.has(t.id) && r.chance(h.reach / 3))]
    : alive(g).filter(t => !processed.has(t.id) && r.chance(h.reach));
  if (h.effect) alive(g).forEach(t => {
    if (h.reach < 1 && !victims.includes(t)) return;
    if (h.effect.hunger) t.hunger = clamp(t.hunger + h.effect.hunger, 0, 100);
    if (h.effect.thirst) t.thirst = clamp(t.thirst + h.effect.thirst, 0, 100);
    if (h.effect.sanity) t.sanity = clamp(t.sanity + h.effect.sanity, 0, 100);
  });
  if (!h.death) return;
  if (!victims.length) { ev.text += ' Every tribute in range scrambled clear, this time.'; return; }
  victims.forEach(t => {
    if (!t.alive || alive(g).length <= floorOf(g)) return;
    processed.add(t.id);
    const saves = h.save.reduce((n, k) => n + t.stats[k], 0) / Math.max(1, h.save.length);
    const deathP = fated(g, t) ? 0 : clamp(h.lethality - (saves - 5) * 0.06 - (t.health - 60) / 300, 0.05, 0.9);
    const allies = alliesOf(g, t);
    const roll = r.next();
    const sub = event(g, phase, 'hazard', '', { ids: [t.id] });
    if (roll < deathP) {
      sub.text = fill(r.pick(h.death), { A: t }, r);
      if (allies.length && r.chance(0.3)) sub.text += ' ' + fill('{B} reached for {A.him} a heartbeat too late.', { A: t, B: r.pick(allies) }, r);
      kill(g, phase, sub, t, { cause: h.name, memoir: h.memoir });
    } else if (roll < deathP + 0.35) {
      sub.text = fill(r.pick(h.injury), { A: t }, r);
      hurt(t, r.int(15, 35));
      if (h.id === 'trackerjackers' || h.id === 'jabberjays') t.sanity = clamp(t.sanity - 20, 0, 100);
    } else {
      sub.text = fill(r.pick(h.escape), { A: t }, r);
      if (allies.length && r.chance(0.4)) sub.text += ' ' + fill('{B} was right beside {A.him} the whole way.', { A: t, B: r.pick(allies) }, r);
    }
  });
}

function runScramble(g, phase, processed) {
  const r = g.rng;
  const goers = alive(g).filter(t => !processed.has(t.id) && (t.hunger > 30 || t.thirst > 30 || t.career));
  r.shuffle(goers).slice(0, 6).forEach(t => {
    if (!t.alive || processed.has(t.id)) return;
    processed.add(t.id);
    const foes = goers.filter(o => o.alive && o.id !== t.id && !isAlly(o, t) && !processed.has(o.id));
    if (foes.length && r.chance(0.5)) {
      const o = r.pick(foes); processed.add(o.id);
      const ev = event(g, phase, 'combat', fill('{A} and {B} reached the same drone drop at the same moment.', { A: t, B: o }, r), { ids: [t.id, o.id] });
      duel(g, phase, ev, t, o, { silentOpen: true });
    }
    if (t.alive) { t.food += 1; t.water += 1; t.hunger = clamp(t.hunger - 20, 0, 100); }
  });
}

function checkBetrayals(g, phase, processed) {
  const r = g.rng;
  const left = alive(g);
  g.alliances.forEach(a => {
    const members = a.members.map(id => byId(g, id)).filter(t => t.alive && !processed.has(t.id));
    if (members.length < 2) return;
    const outsiders = left.filter(t => t.alliance !== a.id).length;
    let p = 0;
    if (a.career) p = outsiders <= 2 ? 0.75 : outsiders <= 5 ? 0.4 : outsiders <= 9 ? 0.12 : 0.03;
    // A huge pack (the 50th's sixteen Careers) can't hold together for long.
    if (a.career && members.length > 5) p += Math.min(0.3, 0.05 * (members.length - 5));
    else p = outsiders <= 1 ? 0.6 : outsiders <= 3 ? 0.12 : 0.02;
    const desperate = members.some(t => t.hunger > 70 && t.sanity < 40);
    if (desperate) p += 0.15;
    if (!r.chance(p)) return;
    const traitor = r.weighted(members.map(t => [t, (100 - t.sanity) + t.stats.combat * 5 + (t.career ? 10 : 0)]));
    const victim = r.pick(members.filter(t => t.id !== traitor.id));
    processed.add(traitor.id); processed.add(victim.id);
    a.members = a.members.filter(id => id !== traitor.id);
    traitor.alliance = null;
    const ev = event(g, phase, 'combat', fill(r.pick(a.career ? [
      'The Career Pack finally turned on itself. {A} waited until {B} looked away.',
      'There were too few outsiders left to hunt. {A} decided {B} was next.',
      'An argument over the supply pile became a knife fight: {A} against {B}.',
    ] : [
      '{A} had shared a fire with {B} for days. Tonight that didn\'t matter.',
      'Hunger made {A} cruel. {A.He} turned on {B} while {B.he} slept.',
      'Only a few tributes were left, and {A} knew an ally was just a tribute you hadn\'t killed yet.',
    ]), { A: traitor, B: victim }, r), { ids: [traitor.id, victim.id] });
    duel(g, phase, ev, traitor, victim, { ambush: true, silentOpen: true });
    if (victim.alive) leaveAlliance(g, victim);
    g.timeline.push({ day: g.day, text: `${traitor.name} betrayed ${victim.name}${a.career ? ' (the Career Pack split)' : ''}` });
    if (a.career && a.members.filter(id => byId(g, id).alive).length < 2) g.careerCamp = false;
  });
}

function sponsorCheck(g, phase, t) {
  const r = g.rng;
  if (g.control?.blocked?.has(t.id)) return;
  const need = t.health < 45 ? 'medicine' : t.thirst > 60 ? 'water' : t.hunger > 60 ? 'food' : (!t.weapon || (t.signature && t.weapon !== t.signature)) ? 'weapon' : 'food';
  let p = 0.015 + t.sponsorPoints * 0.012 + t.stats.charisma * 0.006 + (t.health < 45 ? 0.05 : 0) + t.kills.length * 0.02;
  if (g.day <= 1) p *= 0.4; // gifts get expensive as the Games go on, but no one pays on day one
  if (!r.chance(Math.min(p, 0.35))) return;
  t.sponsorPoints = Math.max(0, t.sponsorPoints - 3);
  const ctx = { A: t };
  let gift;
  if (need === 'medicine') { t.health = clamp(t.health + 40, 0, 100); dropStatus(t, 'infected'); dropStatus(t, 'wounded'); gift = r.pick(['a tiny pot of medicine that numbed the pain instantly', 'burn ointment that worked like magic', 'a syringe of Capitol antibiotics']); }
  else if (need === 'water') { t.water += 2; t.thirst = 0; gift = t.district === 4 || g.settings.arena === '75th' ? 'a metal spile for tapping trees' : 'a bottle of clean water'; }
  else if (need === 'food') { t.food += 3; t.hunger = clamp(t.hunger - 40, 0, 100); gift = t.district === 12 || g.settings.arena === '75th' ? `a loaf of District ${r.pick([4, 11, 12])} bread, still warm` : r.pick(['a pot of hot lamb stew', 'crackers and goat cheese', 'a bag of dried fruit']); }
  else { const key = t.signature || r.pick(['knives', 'spear', 'sickle']); giveWeapon(t, key); gift = `${/knives$/.test(WEAPONS[key].name) ? 'a set of ' : /^[aeiou]/.test(WEAPONS[key].name) ? 'an ' : 'a '}${WEAPONS[key].name}${key === 'trident' ? ', the most expensive gift in the history of the Games' : ''}`; }
  event(g, phase, 'sponsor', fill(r.fresh('sponsor', [
    'A silver parachute drifted down to {A}. Inside: {gift}.',
    'A soft chime, and a parachute landed at {A}\'s feet. {gift}. Someone in the Capitol was watching.',
    '{A} looked up at the sky and whispered thank you. The parachute held {gift}.',
    'A mentor\'s message in a parachute for {A}: {gift}, and a note that said only "keep going".',
  ]), { ...ctx, gift }, r), { ids: [t.id] });
}

// ---------- individual actions ----------
function act(g, phase, t, night, processed, quiet) {
  const r = g.rng;
  processed.add(t.id);
  // The Capitol's body double: the Gamemakers are listening, and sometimes steering.
  if (t.bodyDouble && r.chance(0.15)) {
    event(g, phase, 'gamemaker', fill(r.fresh('double', [
      '{A} stopped mid-step and tilted {A.his} head, as if a voice inside {A.his} ear had said something.',
      '{A} walked straight toward the other tributes, exactly where the Gamemakers wanted the cameras to go.',
      '{A} hummed a song from District {d} that the real {A} used to sing. Nobody had taught it to {A.him}.',
      'For a moment {A}\'s chest light blinked under {A.his} jacket. Then it was gone.',
    ]), { A: t, d: t.district }, r), { ids: [t.id] });
    return;
  }
  const allies = alliesOf(g, t).filter(a => !processed.has(a.id));
  const others = alive(g).filter(o => o.id !== t.id && !isAlly(o, t));
  const left = alive(g).length;
  const ctx = { A: t, loc: loc(g), d: DISTRICTS[t.district]?.industry?.toLowerCase() };

  // Weights
  const aggression = (t.career ? 2.2 : 0.6) + t.stats.combat * 0.25 + (t.sanity < 25 ? 1.5 : 0) + (left <= 4 ? 2 : 0) + (night ? -0.8 : 0) + (t.weapon ? 0.6 : -0.6) + (t.health < 40 ? -2 : 0);
  const options = [
    ['hunt', others.length && g.huntBudget > 0 ? Math.max(0.1, aggression) : 0],
    ['food', t.hunger > 40 ? 1 + t.hunger / 25 : 0.3],
    ['water', t.thirst > 40 ? 1 + t.thirst / 20 : 0.2],
    ['heal', t.health < 65 ? (t.medicine > 0 ? 4 : t.archetype === 'Medic' ? 2.5 : 0.6) : 0],
    ['trap', ['Trapper', 'Strategist'].includes(t.archetype) || t.weapon === 'wire' ? 1.6 : 0.15],
    ['raid', !t.career && g.careerCamp && (t.stats.stealth + t.stats.intellect) >= 14 ? 0.8 : 0],
    ['ally', !t.career && t.alliance == null && left > 4 ? 0.3 + t.stats.charisma * 0.08 : 0],
    ['camera', t.stats.charisma >= 7 && !night ? 0.6 : 0.1],
    ['mind', t.sanity < 45 ? 1.4 : 0.25],
    ['defy', t.defianceActs.length < 2 ? 0.06 + (t.sanity < 50 ? 0.1 : 0) + (t.mourning ? 0.9 : 0) + (left <= 3 ? 0.25 : 0) + (g.settings.arena === '50th' && left <= 3 ? 0.4 : 0) : 0],
    ['sabotage', !t.sabotaged && (t.stats.intellect >= 8 || t.defiance > 0 || t.weapon === 'wire') ? 0.1 + (left <= 6 ? 0.25 : 0) + (t.defiance > 0 ? 0.1 : 0) : 0],
    ['mishap', left > 2 ? ARENA_LETHALITY(g) * (0.5 + (t.career ? careerRisk(g) : 0)) + (t.health < 50 ? 0.25 : 0) + (t.hunger > 60 || t.thirst > 60 ? 0.3 : 0) : 0],
    ['mutt', left > 2 && g.settings.intensity !== 'off' ? ARENA_LETHALITY(g) * (0.25 + (t.career ? careerRisk(g) - 0.05 : 0)) : 0],
    ['moment', (left > 2 ? 0.9 : 0.3) * (BRAINROT(g) ? 1.8 : 1)],
    ['quiet', night ? 3 : 1.6],
  ];
  const choice = r.weighted(options);

  switch (choice) {
    case 'hunt': g.huntBudget -= 1; return doHunt(g, phase, t, allies, others, night, processed);
    case 'food': return doFood(g, phase, t, allies, ctx);
    case 'water': return doWater(g, phase, t, ctx);
    case 'heal': {
      if (t.medicine > 0) { t.medicine -= 1; t.health = clamp(t.health + 35, 0, 100); dropStatus(t, 'infected'); dropStatus(t, 'wounded');
        return event(g, phase, 'survival', fill(r.fresh('heal', ['{A} cleaned {A.his} wounds and smeared on the last of {A.his} medicine.', '{A} bit down on a stick and stitched {A.his} own wound shut.', '{A} wrapped {A.his} injuries in fresh bandages and finally slept.']), ctx, r), { ids: [t.id] }); }
      t.health = clamp(t.health + (t.archetype === 'Medic' ? 20 : 8), 0, 100);
      if (t.archetype === 'Medic') dropStatus(t, 'infected');
      return event(g, phase, 'survival', fill(r.fresh('heal2', ['{A} chewed leaves into a poultice and packed {A.his} wound the way {A.his} mother had taught {A.him}.', '{A} found a plant that drew the poison out of {A.his} wound.', '{A} lay still in the shade, letting {A.his} body heal, and prayed it was enough.']), ctx, r), { ids: [t.id] });
    }
    case 'trap':
      g.traps.push({ owner: t.id });
      return event(g, phase, 'survival', fill(r.fresh('trap', ['{A} spent the {time} building a snare along a game trail near {loc}.', '{A} dug a pit lined with sharpened sticks and covered it with leaves.', '{A} rigged a deadfall above the path to the water and smiled to {A.self}.', '{A} strung a tripwire between two trees, then strung another.']), { ...ctx, time: night ? 'night' : 'day' }, r), { ids: [t.id] });
    case 'raid': return doRaid(g, phase, t, ctx);
    case 'defy': return doDefy(g, phase, t, ctx);
    case 'sabotage': return doSabotage(g, phase, t, ctx, processed);
    case 'mishap': return doMishap(g, phase, t, night, ctx);
    case 'mutt': return doMutt(g, phase, t, night, processed);
    case 'moment': { const m = doMoment(g, phase, t, night, allies, others, ctx, processed); if (m) return m; break; }
    case 'ally': {
      const cands = alive(g).filter(o => o.id !== t.id && !o.career && o.alliance == null && !processed.has(o.id));
      if (!cands.length || !r.chance(0.6)) break;
      const o = r.pick(cands); processed.add(o.id);
      const a = { id: g.alliances.length, name: `${t.name.split(' ')[0]} & ${o.name.split(' ')[0]}`, members: [t.id, o.id] };
      g.alliances.push(a); t.alliance = a.id; o.alliance = a.id;
      t.sanity = clamp(t.sanity + 15, 0, 100); o.sanity = clamp(o.sanity + 15, 0, 100);
      g.timeline.push({ day: g.day, text: `Alliance: ${t.name} and ${o.name}` });
      return event(g, phase, 'alliance', fill(r.fresh('ally', ['{A} and {B} startled each other at {loc}. Instead of fighting, they shared what they had. An alliance, for now.', '{A} pulled {B} out of a ravine. After that, they stayed together.', '{A} offered {B} a strip of meat. {B} took it, and took {A}\'s hand.']), { A: t, B: o, loc: ctx.loc }, r), { ids: [t.id, o.id] });
    }
    case 'camera':
      t.sponsorPoints += 2;
      return event(g, phase, 'survival', fill(r.fresh('cam', ['{A} looked straight into a hidden camera and smiled, as if this were all a game {A.he} was winning.', '{A} sang softly as {A.he} worked, knowing the Capitol was listening.', '{A} told a story about home to no one at all, for the cameras.', '{A} made a show of strength, splitting a log in one blow. Sponsors love a show.']), ctx, r), { ids: [t.id] });
    case 'mind': {
      if (t.sanity < 25 && r.chance(0.3)) {
        t.health -= 10;
        return event(g, phase, 'survival', fill(r.fresh('break', ['{A} screamed at the sky until {A.his} voice was gone.', '{A} began talking to tributes who were already dead.', '{A} wandered into the open, laughing, no longer hiding.', '{A} carved tally marks into {A.his} own arm: one for every cannon.']), ctx, r), { ids: [t.id] });
      }
      t.sanity = clamp(t.sanity + 8, 0, 100);
      return event(g, phase, 'survival', fill(r.fresh('mind', ['{A} counted the faces in the sky and tried not to imagine {A.his} own among them.', '{A} thought about home, about {d}, about anything but this.', '{A} clutched {A.his} district token and whispered the names of everyone {A.he} loved.', '{A} cried quietly, then wiped {A.his} face, because the cameras were always watching.']), ctx, r), { ids: [t.id] });
    }
    default: break;
  }
  // quiet: usually grouped, sometimes a vivid line
  if (r.chance(alive(g).length > 16 ? 0.2 : 0.45)) {
    const lines = night ? [
      '{A} slept wedged in the fork of a tree, belt strapped around the branch.',
      allies.length ? '{A} took first watch while {B} slept, listening to every snapped twig.' : '{A} lay awake, listening for footsteps.',
      '{A} lit a tiny fire to fight the cold, then stamped it out, afraid of what the smoke would bring.',
      '{A} watched the anthem play and counted who was left.',
      '{A} buried {A.self} in leaves against the cold and listened to the arena breathe.',
      'The temperature dropped hard after midnight. {A} shivered until dawn.',
      '{A} dreamed of the reaping and woke with {A.his} name in {A.his} mouth.',
      '{A} counted stars until {A.he} lost track, then started again.',
    ] : [
      '{A} scouted {loc} and found it empty, for now.',
      allies.length ? '{A} and {B} moved camp, covering their tracks.' : '{A} kept moving, never sleeping in the same place twice.',
      t.weapon ? '{A} practised with {A.his} {A.w} until {A.his} arms ached.' : '{A} fashioned a crude spear from a branch and a sharp stone.',
      '{A} climbed high to map the arena from above.',
      '{A} spent the day perfectly still in the undergrowth, letting the arena forget {A.him}.',
      '{A} found tracks near {loc}, someone bigger, and went the other way.',
      'The heat was brutal. {A} rationed every sip and moved only in the shade.',
      '{A} heard a cannon in the distance and wondered who it was for.',
    ];
    let line = r.fresh('quiet-' + (night ? 'n' : 'd'), lines);
    // Night fires draw the Careers in (it happened to the girl from 8).
    if (night && line.includes('tiny fire') && r.chance(0.35)) {
      const hunters = alive(g).filter(o => o.career && !isAlly(o, t) && !processed.has(o.id));
      if (hunters.length) {
        const h = r.pick(hunters); processed.add(h.id);
        const ev = event(g, phase, 'combat', fill('{A} lit a small fire to fight the cold. The smoke drew {B} straight to {A.him}.', { A: t, B: h }, r), { ids: [t.id, h.id] });
        duel(g, phase, ev, h, t, { ambush: true, silentOpen: true, helpers: alliesOf(g, h).filter(x => !processed.has(x.id)).slice(0, 2) });
        return;
      }
    }
    return event(g, phase, 'survival', fill(line, { ...ctx, B: allies[0] }, r), { ids: [t.id] });
  }
  quiet.push(t.id);
}

function doHunt(g, phase, t, allies, others, night, processed) {
  const r = g.rng;
  const pack = t.career ? allies.filter(a => r.chance(0.5)).slice(0, 2) : allies.filter(a => r.chance(0.3)).slice(0, 1);
  pack.forEach(a => processed.add(a.id));
  // Hunters prefer the weak and the famous
  const rival = o => (g.rivals || []).some(([x, y]) => (x === t.id && y === o.id) || (y === t.id && x === o.id));
  const target = r.weighted(others.map(o => [o, 1 + (100 - o.health) / 30 + (processed.has(o.id) ? -0.5 : 0) + (o.kills.length ? 1 : 0) + (rival(o) ? 5 : 0)]));
  if (!target) return;
  const huntersLabel = pack.length ? listTokens([t.id, ...pack.map(a => a.id)]) : `@{${t.id}}`;
  // Stealthy tributes may slip away
  const evade = 0.18 + target.stats.stealth * 0.06 + (pack.length >= 2 ? 0.1 : 0) - (t.weapon && WEAPONS[t.weapon].ranged ? 0.08 : 0) - (night ? 0 : 0.05) - (target.health < 40 ? 0.1 : 0);
  if (r.chance(evade)) {
    processed.add(target.id);
    return event(g, phase, 'combat', fill(r.fresh('evade', [
      '{hs} tracked {B} through {loc}, but {B} heard them coming and vanished.',
      '{B} watched from a treetop as {hs} passed right underneath.',
      '{hs} found {B}\'s camp still warm, but {B} was long gone.',
      '{B} doubled back through a stream and {hs} lost the trail.',
    ]), { B: target, hs: huntersLabel, loc: loc(g) }, r), { ids: [t.id, target.id, ...pack.map(p => p.id)] });
  }
  processed.add(target.id);
  const defenders = alliesOf(g, target).filter(a => !processed.has(a.id) && r.chance(0.5));
  defenders.forEach(d => processed.add(d.id));
  const ev = event(g, phase, 'combat', '', { ids: [t.id, target.id, ...pack.map(p => p.id), ...defenders.map(d => d.id)] });
  ev.text = fill(r.fresh('hunt-open', pack.length ? [
    '{hs} hunted as a pack through {loc}, and they found {B}.',
    '{hs} spread out in a line through {loc}. {B} was flushed out of hiding.',
  ] : night ? [
    'In the dark, {hs} crept up on {B}\'s camp.',
    '{hs} followed the glow of {B}\'s breath in the cold night air.',
  ] : [
    '{hs} picked up {B}\'s trail near {loc}.',
    '{hs} spotted {B} drinking at {loc}.',
    '{B} turned a corner in {loc} and walked straight into {hs}.',
  ]), { hs: huntersLabel, B: target, loc: loc(g) }, r);
  const out = duel(g, phase, ev, t, target, { helpers: pack, defenders, ambush: night && r.chance(0.5), silentOpen: r.chance(0.4) });
  if (defenders.length && (out === 'wound' || out === 'escape') && t.alive) {
    const d = defenders[0];
    ev.text += ' ' + fill('{B} came out of nowhere to defend {C}.', { B: d, C: target }, r);
    const sub = event(g, phase, 'combat', '', { ids: [d.id, t.id] });
    duel(g, phase, sub, d, t, {});
  } else if (out === 'kill' && defenders.length) {
    defenders.forEach(d => { d.sanity = clamp(d.sanity - 25, 0, 100); });
    ev.text += ' ' + fill('{B} watched it happen and could do nothing.', { B: defenders[0] }, r);
  }
}

// Small, non-lethal moments that make every Games feel different: mercy, theft, discoveries,
// memories of home, Capitol gossip, arguments, lessons between allies.
const HOME_MEMORY = {
  1: 'polishing stones in the jeweller\'s shop', 2: 'the quarry at sunrise', 3: 'the hum of the factories at night', 4: 'the smell of the sea and salt on the nets',
  5: 'the roar of the dam', 6: 'the trains shaking the windows', 7: 'pine sap on {A.his} hands', 8: 'the clatter of the looms', 9: 'wheat fields after harvest',
  10: 'the warm breath of the cattle in winter', 11: 'climbing the orchard trees at harvest', 12: 'coal dust and the whistle at the end of a shift', 13: 'the bunker lights that never went out',
};
function doMoment(g, phase, t, night, allies, others, ctx, processed) {
  const r = g.rng;
  const o = r.pick(others.filter(x => !processed.has(x.id)));
  const ally = allies[0];
  const opts = [
    ['mercy', o && !t.career && !o.career ? 1 : o && t.sanity > 60 ? 0.25 : 0],
    ['steal', o && night && t.stats.stealth >= 6 && (o.food > 0 || o.medicine > 0 || o.weapon) ? 1 : 0],
    ['find', 1],
    ['memory', 0.9],
    ['gossip', !night ? 0.8 : 0],
    ['lesson', ally ? 0.9 : 0],
    ['quarrel', ally ? 0.6 : 0],
    ['scare', 0.7],
    ['body', g.phases.some(p => p.deaths.length) && !night ? 0.5 : 0],
    ['mockingjay', g.settings.arena === '74th' || g.settings.arena === '50th' ? 0.4 : BRAINROT(g) ? 0 : 0.15],
    ['brainrot', BRAINROT(g) ? (BRAINROT_CAST[t.name] ? 3.5 : 1.5) : 0],
  ];
  const kind = r.weighted(opts);
  const c = { ...ctx, B: o || ally, C: ally, home: fill(HOME_MEMORY[t.district] || 'home', { A: t }, r) };
  const ev = (type, text, ids, extra) => event(g, phase, type, fill(text, c, r), { ids, ...extra });
  switch (kind) {
    case 'mercy': {
      processed.add(o.id);
      t.sponsorPoints += 1; o.sanity = clamp(o.sanity + 10, 0, 100);
      g.timeline.push({ day: g.day, text: `${t.name} spared ${o.name}` });
      return ev('alliance', r.fresh('m-mercy', [
        '{A} had {B} pinned and helpless, and let {B.him} go. "Not today," {A.he} said. Neither of them understood why.',
        '{A} and {B} came face to face at the water. Both were too tired to fight. They drank on opposite banks and walked away.',
        '{B} was crying in a hollow when {A} found {B.him}. {A} left a strip of dried meat beside {B.him} and kept walking.',
        '{A} could have killed {B} in {B.his} sleep. {A.He} pulled the blanket back over {B.him} instead.',
      ]), [t.id, o.id], { mercy: true });
    }
    case 'steal': {
      processed.add(o.id);
      const what = o.medicine > 0 ? 'medicine' : o.food > 0 ? 'food' : 'weapon';
      if (what === 'medicine') { o.medicine -= 1; t.medicine += 1; }
      else if (what === 'food') { o.food -= 1; t.food += 1; t.hunger = clamp(t.hunger - 20, 0, 100); }
      else { const w = o.weapon; if (!t.weapon) giveWeapon(t, w); o.weapon = null; o.weaponName = ''; }
      return ev('survival', r.fresh('m-steal', [
        '{A} crept into {B}\'s camp while {B.he} slept and slipped away with {B.his} ' + (what === 'weapon' ? 'weapon' : what) + '. {B} would wake up to an unpleasant surprise.',
        'In the dark, {A} lifted {B}\'s pack, took the ' + what + ', and put the pack back exactly where it had been.',
      ]), [t.id, o.id]);
    }
    case 'find': {
      const f = r.pick(['cave', 'spring', 'nest', 'cache', 'fruit']);
      if (f === 'cave') { t.sanity = clamp(t.sanity + 10, 0, 100); t.health = clamp(t.health + 8, 0, 100); }
      if (f === 'spring') { t.thirst = 0; t.water += 1; }
      if (f === 'nest' || f === 'fruit') { t.hunger = clamp(t.hunger - 35, 0, 100); }
      if (f === 'cache') { if (r.chance(0.5)) t.medicine += 1; else t.food += 2; }
      return ev('survival', r.fresh('m-find-' + f, {
        cave: ['{A} found a dry cave behind a curtain of vines near {loc}. For one night {A.he} slept without one eye open.', '{A} squeezed into a crack in the rocks too narrow for anyone bigger. The safest bed in the arena.'],
        spring: ['{A} followed the sound of trickling water to a hidden spring. {A.He} drank until {A.his} stomach hurt.', 'A patch of greener moss gave it away: water, under the stones. {A} filled every container {A.he} had.'],
        nest: ['{A} raided a nest of speckled eggs and ate them raw, shells and all.', '{A} caught a fat groosling with {A.his} bare hands. The first real meal in days.'],
        cache: ['Wedged under a fallen log, {A} found a small pack nobody had claimed: someone from the bloodbath had dropped it running.', '{A} found a Gamemaker supply cache hidden in a hollow tree, as if someone up there wanted {A.him} to live a little longer.'],
        fruit: ['{A} found a tree heavy with fruit {A.he} actually recognised from home, and ate until {A.he} was sick.', '{A} dug up roots that tasted like the ones in District {A.d}. {A.He} almost cried.'],
      }[f]), [t.id]);
    }
    case 'memory':
      t.sanity = clamp(t.sanity + 6, 0, 100);
      return ev('survival', r.fresh('m-memory', [
        'For a moment, {A} could smell {home}. Then the wind changed and it was gone.',
        '{A} closed {A.his} eyes and thought about {home}. It helped, a little.',
        'Something about {loc} reminded {A} of {home}. {A.He} sat there longer than was safe.',
      ]), [t.id]);
    case 'gossip': {
      t.sponsorPoints += 1;
      const n = r.int(2, 30);
      return ev('gamemaker', r.fresh('m-gossip', [
        'In the Capitol, the odds on {A} shortened to {n} to 1. Somebody important had just placed a very large bet.',
        'Capitol fashion houses were selling copies of {A}\'s interview outfit. Nobody in the arena knew.',
        'A Capitol talk show spent twenty minutes arguing about whether {A} had a secret plan. {A} was, at that moment, eating bark.',
        'Caesar Flickerman told Panem that {A} was "the one to watch." The sponsors\' phones lit up.',
      ]).replace('{n}', String(n)), [t.id]);
    }
    case 'lesson': {
      const skill = r.pick(['survival', 'stealth', 'combat']);
      ally.stats[skill] = clamp(ally.stats[skill] + 1, 1, 10);
      return ev('alliance', r.fresh('m-lesson', {
        survival: ['{A} showed {C} which plants were safe to eat and which would kill {C.him} by morning.', '{A} taught {C} to find water by following the insects.'],
        stealth: ['{A} taught {C} to walk on the outside edges of {C.his} feet, silent on dry leaves.', '{A} showed {C} how to hide in plain sight under a layer of mud and leaves.'],
        combat: ['{A} spent the afternoon teaching {C} where to aim a knife so it counts.', '{A} drilled {C} with sticks until {C.he} could block a real blow.'],
      }[skill]), [t.id, ally.id]);
    }
    case 'quarrel':
      t.sanity = clamp(t.sanity - 6, 0, 100); ally.sanity = clamp(ally.sanity - 6, 0, 100);
      return ev('alliance', r.fresh('m-quarrel', [
        '{A} and {C} argued in whispers about whether to move camp. Neither changed their mind. Neither slept.',
        '{C} ate more than {C.his} share, and {A} noticed. Nothing was said. Everything was remembered.',
        '{A} caught {C} looking at {A.his} weapon a little too long.',
      ]), [t.id, ally.id]);
    case 'brainrot': {
      const own = BRAINROT_CAST[t.name]?.moments;
      const lines = own && r.chance(0.75) ? own : BRAINROT_MOMENTS;
      const text = r.fresh('br-' + (lines === own ? t.name : 'any'), lines);
      if (/\{B\}/.test(text) && !c.B) return ev('survival', r.fresh('br-any', BRAINROT_MOMENTS.filter(x => !/\{[BC]\}/.test(x))), [t.id]);
      if (/\{C\}/.test(text) && !c.C) return ev('survival', r.fresh('br-any', BRAINROT_MOMENTS.filter(x => !/\{[BC]\}/.test(x))), [t.id]);
      t.sponsorPoints += 1;
      const ids = [t.id, ...(/\{B\}/.test(text) ? [c.B.id] : []), ...(/\{C\}/.test(text) ? [c.C.id] : [])];
      return ev('survival', text, [...new Set(ids)]);
    }
    case 'scare':
      hurt(t, r.int(3, 10));
      t.sanity = clamp(t.sanity - 5, 0, 100);
      return ev('survival', r.fresh('m-scare-' + (night ? 'n' : 'd'), night ? [
        'Something huge moved past {A}\'s hiding place in the dark. In the morning there were no tracks at all.',
        '{A} woke to find {A.his} fire scattered and {A.his} boots moved. Nothing else was missing.',
        'A voice called {A}\'s name from the trees. It sounded exactly like someone from home.',
      ] : [
        '{A} slipped on wet rock near {loc} and slid twenty feet, tearing {A.his} hands open.',
        'A snake struck at {A} from the grass and missed by an inch. {A}\'s heart didn\'t slow down for an hour.',
        'The ground near {loc} collapsed under {A}. {A.He} scrambled out of the sinkhole with a twisted ankle.',
      ]), [t.id]);
    case 'body': {
      const dead = g.tributes.filter(x => !x.alive && x.death?.day >= 1);
      const d = r.pick(dead);
      if (!d) return null;
      if (!t.weapon && r.chance(0.4)) giveWeapon(t, r.pick(LOOT_WEAPONS));
      return event(g, phase, 'survival', fill(r.fresh('m-body', [
        '{A} found the place where {B} had died. {A.He} took what was left and didn\'t look at the ground.',
        '{A} came across {B}\'s abandoned camp, still warm. The hovercraft had already taken {B}.',
        '{A} found {B}\'s token in the grass, a small thing from home. {A.He} put it in {A.his} pocket without knowing why.',
      ]), { A: t, B: d }, r), { ids: [t.id, d.id] });
    }
    case 'mockingjay':
      t.sanity = clamp(t.sanity + 5, 0, 100);
      return ev('survival', r.fresh('m-mj', [
        '{A} whistled four notes. Across the arena, the mockingjays carried the tune from tree to tree.',
        'A mockingjay landed near {A} and sang back the song {A.he} had been humming. {A.He} laughed for the first time in days.',
      ]), [t.id]);
    default: return null;
  }
}

function doFood(g, phase, t, allies, ctx) {
  const r = g.rng;
  const arena = g.settings.arena;
  // 50th arena: almost everything is poison unless you are careful
  if (arena === '50th' && r.chance(0.35 - t.stats.intellect * 0.03)) {
    const ev = event(g, phase, 'survival', fill(r.pick(['{A} ate a handful of beautiful berries from a bush near {loc}.', '{A} roasted a plump, rainbow-feathered bird.']), ctx, r), { ids: [t.id] });
    if (!fated(g, t) && r.chance(0.5)) { ev.text += ' ' + fill('It was poison. {A} died before the sun moved an inch.', ctx, r); kill(g, phase, ev, t, { cause: 'poisoned food', memoir: 'poisoned by the arena\'s food' }); }
    else { ev.text += ' ' + fill('{A.He} vomited it up in time, but {A.he} was weaker for it.', ctx, r); hurt(t, 20); }
    return ev;
  }
  if (!fated(g, t) && r.chance(0.08) && arena === '74th' && t.stats.intellect < 6) {
    const ev = event(g, phase, 'survival', fill('{A} found a cluster of dark berries and ate them hungrily. Nightlock. {A.He} was dead before {A.he} could swallow the second handful.', ctx, r), { ids: [t.id] });
    kill(g, phase, ev, t, { cause: 'nightlock berries', memoir: 'poisoned by nightlock berries' });
    return ev;
  }
  const skilled = t.weapon === 'bow' || t.weapon === 'slingshot' || t.weapon === 'knives' || t.weapon === 'spear' ? 'hunt' : t.weapon === 'trident' ? 'fish' : t.stats.survival >= 7 ? 'forage' : 'scrounge';
  const success = r.chance(0.35 + t.stats.survival * 0.06);
  const lines = {
    hunt: ['{A} shot a groosling with {A.his} {A.w} and cooked it over a smokeless fire.', '{A} brought down a rabbit with {A.his} {A.w}.', '{A} speared a squirrel from twenty feet with {A.his} {A.w}.'],
    fish: ['{A} speared fish after fish in the shallows with {A.his} trident.', '{A} wove a net from vines and pulled up a dozen shellfish.'],
    forage: ['{A} dug up roots near the water and found a nest of bird eggs.', '{A} gathered edible plants, the ones {A.he} recognised from home.', '{A} found a patch of wild greens and a handful of safe berries.'],
    scrounge: ['{A} chewed pine bark and a few ants. It was not enough.', '{A} found a handful of nuts and made them last.'],
  }[skilled];
  if (!success) {
    t.hunger = clamp(t.hunger + 5, 0, 100);
    return event(g, phase, 'survival', fill(r.fresh('food-fail', ['{A} searched {loc} for food all {time} and came back with nothing.', '{A}\'s snares were empty again. {A.His} stomach cramped.', '{A} watched a rabbit escape and felt like crying.']), { ...ctx, time: 'day' }, r), { ids: [t.id] });
  }
  t.hunger = clamp(t.hunger - 45, 0, 100); t.food += r.chance(0.4) ? 1 : 0;
  const ev = event(g, phase, 'survival', fill(r.fresh('food-' + skilled, lines), ctx, r), { ids: [t.id] });
  const hungryAlly = allies.find(a => a.hunger > 40);
  if (hungryAlly) {
    hungryAlly.hunger = clamp(hungryAlly.hunger - 30, 0, 100); hungryAlly.sanity = clamp(hungryAlly.sanity + 10, 0, 100);
    ev.text += ' ' + fill(r.pick(['{A.He} shared it with {B}, who ate like {B.he} hadn\'t in days.', '{A.He} saved the best part for {B}.']), { A: t, B: hungryAlly }, r);
    ev.ids.push(hungryAlly.id);
  }
  return ev;
}

function doWater(g, phase, t, ctx) {
  const r = g.rng;
  const arena = g.settings.arena;
  if (arena === '50th') {
    if (r.chance(0.5 + t.stats.intellect * 0.04)) { t.thirst = 0; t.water += 1; return event(g, phase, 'survival', fill(r.fresh('w50', ['{A} refused the sparkling stream and drank only rainwater collected in leaves.', '{A} caught rain in a plastic sheet and filled every container {A.he} had.']), ctx, r), { ids: [t.id] }); }
    const ev = event(g, phase, 'survival', fill('{A} couldn\'t bear the thirst and drank from the beautiful stream.', ctx, r), { ids: [t.id] });
    if (!fated(g, t) && r.chance(0.6)) { ev.text += ' ' + fill('{A.He} was dead within minutes.', ctx, r); kill(g, phase, ev, t, { cause: 'poisoned water', memoir: 'poisoned by the arena\'s beautiful water' }); }
    else { ev.text += ' ' + fill('It burned all the way down. {A.He} survived, barely.', ctx, r); hurt(t, 30); }
    return ev;
  }
  if (arena === '75th') {
    const ok = r.chance(0.35 + t.stats.intellect * 0.05 + (t.district === 4 || t.district === 3 ? 0.15 : 0));
    if (ok) { t.thirst = 0; t.water += 1; return event(g, phase, 'survival', fill(r.fresh('w75', ['{A} drove a spile into a tree trunk and fresh water ran out.', '{A} worked out that the trees held fresh water and drank until {A.his} stomach ached.']), ctx, r), { ids: [t.id] }); }
    t.thirst = clamp(t.thirst + 10, 0, 100);
    return event(g, phase, 'survival', fill('{A} stared at the salt water lagoon, so thirsty {A.his} vision swam. There was nothing to drink.', ctx, r), { ids: [t.id] });
  }
  if (r.chance(0.45 + t.stats.survival * 0.05)) { t.thirst = 0; t.water += 1; return event(g, phase, 'survival', fill(r.fresh('water', ['{A} followed the slope of the land down to a muddy pond and drank, iodine and all.', '{A} found a trickle of a stream at {loc} and filled {A.his} bottle.', '{A} heard frogs, followed the sound, and found water at last.']), ctx, r), { ids: [t.id] }); }
  t.thirst = clamp(t.thirst + 8, 0, 100);
  return event(g, phase, 'survival', fill(r.fresh('water-fail', ['{A} searched for water until {A.his} lips split. Nothing.', '{A}\'s bottle was empty, and the land around {loc} was bone dry.']), ctx, r), { ids: [t.id] });
}

function doRaid(g, phase, t, ctx) {
  const r = g.rng;
  const careers = alive(g).filter(o => o.career);
  if (r.chance(0.3) && (t.weapon === 'bow' || t.stats.intellect >= 8)) {
    g.careerCamp = false;
    careers.forEach(c => { c.food = Math.max(0, c.food - 3); c.water = Math.max(0, c.water - 2); c.hunger += 20; });
    g.timeline.push({ day: g.day, text: `${t.name} destroyed the Careers' supplies` });
    return event(g, phase, 'combat', fill(r.pick(['{A} studied the Careers\' supply pyramid for an hour, worked out the mines around it, and set them off. The whole pile went up in a fireball.', '{A} cut the netting around the Careers\' supplies, and everything tumbled into the lake.']), ctx, r), { ids: [t.id] });
  }
  if (r.chance(0.35 - t.stats.stealth * 0.025)) {
    const c = r.pick(careers);
    if (c) {
      const ev = event(g, phase, 'combat', fill('{A} crept into the Careers\' camp to steal supplies and {B} caught {A.him}.', { A: t, B: c }, r), { ids: [t.id, c.id] });
      duel(g, phase, ev, c, t, { silentOpen: true });
      return ev;
    }
  }
  t.food += 2; t.water += 1;
  return event(g, phase, 'survival', fill(r.fresh('steal', ['{A} darted into the Careers\' camp, took just enough to go unnoticed, and slipped away.', '{A} danced through the mines around the supply pile and stole a sleeve of crackers.']), ctx, r), { ids: [t.id] });
}

export const isAlive = t => t.alive;
export { alive as aliveTributes };

// Leaving an alliance is always narrated, so no one silently changes sides.
function narrateLeave(g, phase, t) {
  const old = alliesOf(g, t);
  if (!old.length) { leaveAlliance(g, t); return; }
  const r = g.rng;
  const a = g.alliances.find(x => x.id === t.alliance);
  leaveAlliance(g, t);
  event(g, phase, 'alliance', fill(r.pick([
    '{A} slipped away from {B} before dawn, without a word.',
    '{A} told {B} it was time to split up. {B} didn\'t argue, but {B.he} didn\'t turn {B.his} back either.',
    '{A} walked out on {grp}. Everyone knew what that meant: next time they met, they would be enemies.',
  ]), { A: t, B: old[0], grp: a?.career ? 'the Career Pack' : listTokens(old.map(o => o.id)) }, r), { ids: [t.id, ...old.map(o => o.id)] });
  g.timeline.push({ day: g.day, text: `${t.name} left ${a?.career ? 'the Career Pack' : 'their alliance'}` });
}

// ---------- Defiance & President Snow ----------
function doDefy(g, phase, t, ctx) {
  const r = g.rng;
  const fallen = t.mourning != null ? byId(g, t.mourning) : null;
  const left = alive(g).length;
  let text;
  if (fallen && !fallen.alive && !t.defianceActs.includes('honour')) {
    t.defianceActs.push('honour');
    text = fill(r.pick([
      '{A} found {B}\'s body before the hovercraft came. {A.He} covered {B.him} in wildflowers, then turned to the nearest camera and pressed three fingers to {A.his} lips and raised them to the sky.',
      '{A} refused to let the hovercraft take {B} like garbage. {A.He} sang over {B.him}, loud enough for all of Panem to hear, and saluted District {B.d}.',
    ]), { A: t, B: fallen }, r);
    t.mourning = null;
  } else if (g.settings.arena === '50th' && left <= 3 && !t.defianceActs.includes('forcefield')) {
    t.defianceActs.push('forcefield');
    text = fill('{A} walked to the edge of the arena and tossed a stone over the cliff. It flew back. {A} smiled: {A.he} had found the force field, and the Capitol\'s secret. The Gamemakers would not forget that smile.', ctx, r);
  } else {
    const act = r.fresh('defy', ['salute', 'speech', 'refuse', 'mock']);
    t.defianceActs.push(act);
    text = fill({
      salute: '{A} looked straight into a camera and gave District {A.d}\'s three-finger salute. In every district, people saw it.',
      speech: '{A} shouted at the sky: "I\'m not your piece! You hear me, Snow? I\'m not your piece!"',
      refuse: '{A} had a clear shot at a sleeping tribute and lowered {A.his} weapon. "Not for them," {A.he} said, loud enough for the cameras.',
      mock: '{A} carved the words "PANEM TODAY, PANEM TOMORROW, PANEM NEVER" into a tree trunk for the cameras to find.',
    }[act], ctx, r);
  }
  t.defiance += 1; t.sponsorPoints += 3;
  g.timeline.push({ day: g.day, text: `${t.name} defied the Capitol` });
  return event(g, phase, 'defiance', text, { ids: [t.id] });
}

const SNOW_LINES = [
  'In the Capitol, President Snow set down his teacup and said one word to the Head Gamemaker: "{A}."',
  'Somewhere in the Capitol, a man who smelled of roses and blood made a phone call about {A}.',
  'The Gamemakers received new orders. They concerned only {A}.',
];

function snowsWrath(g, phase, t, night, processed) {
  const r = g.rng;
  if (!r.chance(t.snowAttacks === 0 ? 0.75 : 0.45)) return;
  processed.add(t.id);
  t.snowAttacks += 1;
  const ctx = { A: t, loc: loc(g) };
  const ev = event(g, phase, 'defiance', fill(r.pick(SNOW_LINES), ctx, r), { ids: [t.id] });
  const attack = r.fresh('snow-attack', [
    { text: 'Fireballs began falling on {loc}, every one of them aimed at {A}.', death: 'A fireball found {A} at last.', memoir: 'hunted down by Gamemaker fireballs on the President\'s orders' },
    { text: 'The ground under {A} split open as the Gamemakers rearranged the arena around {A.him}.', death: '{A} fell into the chasm.', memoir: 'swallowed by an arena the Gamemakers reshaped to kill them' },
    { text: 'A pack of mutts was released with one scent to follow: {A}\'s.', death: 'The mutts reached {A}.', memoir: 'run down by mutts set on their scent' },
    { text: 'Every Career in the arena was nudged, by fire and by a parachute of night-vision glasses, toward {A}.', death: 'The trap closed on {A}.', memoir: 'cornered by a Gamemaker trap built just for them' },
    { text: 'A storm of {hazard} came for {A} and nobody else.', death: '{A} was not fast enough.', memoir: 'killed by a storm the Gamemakers aimed at them' },
  ]);
  ev.text += ' ' + fill(attack.text, { ...ctx, hazard: r.pick(['hail like stones', 'poison gas', 'burning ash', 'lightning']) }, r);
  const survival = 0.35 + t.stats.survival * 0.04 + t.stats.intellect * 0.03 + (t.snowAttacks > 1 ? 0.1 : 0);
  if (!fated(g, t) && !r.chance(survival)) {
    ev.text += ' ' + fill(attack.death, ctx, r);
    kill(g, phase, ev, t, { cause: 'killed on President Snow\'s orders', memoir: attack.memoir });
    g.timeline.push({ day: g.day, text: `The Capitol silenced ${t.name}` });
    return;
  }
  hurt(t, r.int(15, 35));
  t.health = Math.max(t.health, 5);
  ev.text += ' ' + fill(r.pick([
    '{A} survived it, barely: burned, bleeding and still standing.',
    'Somehow {A} crawled out of it alive.',
    '{A} outran it. The cameras caught {A.his} face: furious, not afraid.',
  ]), ctx, r);
  // After a while Snow decides a broken victor is worth more than a dead martyr.
  if (t.snowAttacks >= 2 || r.chance(0.3)) {
    t.spared = true;
    event(g, phase, 'defiance', fill(r.pick([
      'In his study, President Snow watched {A} stagger to {A.his} feet again, and smiled. "Let them live," he said. "There are other ways to hurt someone."',
      'The attacks on {A} stopped as suddenly as they began. A martyr is dangerous. A broken victor is useful. President Snow had decided which {A} would be.',
    ]), ctx, r), { ids: [t.id] });
    g.timeline.push({ day: g.day, text: `President Snow chose to let ${t.name} live, for now` });
  }
}

// ---------- Sabotage: turning the arena against the Capitol ----------
function doSabotage(g, phase, t, ctx, processed) {
  const r = g.rng;
  t.sabotaged = true;
  const enemies = alive(g).filter(o => o.id !== t.id && !isAlly(o, t) && !processed.has(o.id));
  const options = ['forcefield', 'cameras', 'water', 'mutts'];
  if (t.weapon === 'wire' || g.settings.arena === '75th' || t.stats.intellect >= 9) options.push('lightning');
  const kind = r.pick(options);
  let ev;
  switch (kind) {
    case 'forcefield': {
      // Haymitch's trick: the edge of the arena throws back whatever hits it.
      const foe = enemies.length ? r.weighted(enemies.map(o => [o, 1 + o.kills.length + (o.career ? 2 : 0)])) : null;
      ev = event(g, phase, 'defiance', fill('{A} threw a rock over the cliff at the edge of the arena and watched it fly straight back. A force field. The Gamemakers had built the arena\'s edge as a wall, and {A} had just found it.', ctx, r), { ids: [t.id] });
      if (foe) {
        processed.add(foe.id);
        ev.ids.push(foe.id);
        ev.text += ' ' + fill('When {B} came for {A.him} with a thrown weapon, {A} stepped aside at the edge. The weapon hit the force field, flew back, and buried itself in {B}.', { A: t, B: foe }, r);
        kill(g, phase, ev, foe, { killer: t, cause: `killed by ${t.name} using the force field`, memoir: 'killed by their own weapon, thrown back by the force field' });
      }
      break;
    }
    case 'lightning': {
      ev = event(g, phase, 'defiance', fill('{A} strung wire from the lightning tree down to the water, then waited for the strike. When it came, the current ran straight into the force field. For one blinding second the sky over the arena cracked open, and every screen in the Capitol went white.', ctx, r), { ids: [t.id] });
      g.hazardBlackout = 3; // the Gamemakers lose control for a while
      t.defiance += 1;
      break;
    }
    case 'cameras':
      ev = event(g, phase, 'defiance', fill('{A} found a hidden camera in a tree, then another, and another. {A.He} smashed every one {A.he} could reach. For hours, the Capitol could not see {A.him}.', ctx, r), { ids: [t.id] });
      t.stats.stealth = Math.min(10, t.stats.stealth + 2);
      break;
    case 'water': {
      const careers = alive(g).filter(o => o.career && o.id !== t.id && !isAlly(o, t));
      ev = event(g, phase, 'defiance', fill('{A} worked out which pond the Gamemakers had poisoned and quietly diverted it into the stream the Careers drank from.', ctx, r), { ids: [t.id] });
      const victim = careers.length ? r.pick(careers) : null;
      if (victim && r.chance(0.5)) {
        processed.add(victim.id); ev.ids.push(victim.id);
        ev.text += ' ' + fill('{B} drank first.', { B: victim }, r);
        kill(g, phase, ev, victim, { killer: t, cause: `poisoned by ${t.name}`, memoir: 'poisoned by water turned against the Careers' });
      } else careers.forEach(o => { o.health = Math.max(5, o.health - 15); });
      break;
    }
    default: {
      ev = event(g, phase, 'defiance', fill('{A} studied the mutts from a treetop for hours, then laid a trail of blood that led them straight into the Careers\' camp.', ctx, r), { ids: [t.id] });
      const camp = alive(g).filter(o => o.career && !processed.has(o.id) && o.id !== t.id);
      camp.slice(0, 2).forEach(o => {
        processed.add(o.id); ev.ids.push(o.id);
        if (r.chance(0.4)) { ev.text += ' ' + fill('The mutts caught {B} asleep.', { B: o }, r); kill(g, phase, ev, o, { killer: t, cause: `mutts lured by ${t.name}`, memoir: 'torn apart by mutts lured into the Careers\' camp' }); }
        else hurt(o, 25);
      });
    }
  }
  t.defiance += 1; t.sponsorPoints += 3;
  g.timeline.push({ day: g.day, text: `${t.name} sabotaged the arena (${{ forcefield: 'the force field', lightning: 'the lightning tree', cameras: 'the cameras', water: 'the poisoned water', mutts: 'the mutts' }[kind]})` });
  return ev;
}
