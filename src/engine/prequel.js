// Before the arena: Reaping, Chariot parade, Training Center, private sessions and
// interviews. Everything here feeds the arena: bonds become alliances, rivalries become
// targets, scores and interviews earn sponsors, defiance draws President Snow's eye.
import { fill } from './text.js';
import { assignArcs, arcsOf } from './arcs.js';
import { DISTRICTS } from '../data/districts.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tok = t => `@{${t.id}}`;

export function runPrequel(g, meta = {}, opts = { interactive: false }) {
  const r = g.rng;
  let T = g.tributes;
  let byDistrict = {};
  T.forEach(t => { (byDistrict[t.district] ||= []).push(t); });
  let districts = Object.keys(byDistrict).map(Number).sort((a, b) => a - b);
  // After a death before the Games, later stages only see the living.
  const prune = () => {
    T = T.filter(t => t.alive);
    byDistrict = {};
    T.forEach(t => { (byDistrict[t.district] ||= []).push(t); });
    districts = Object.keys(byDistrict).map(Number).sort((a, b) => a - b);
  };
  // Rare deaths before the arena: a tribute who never reaches the launch room.
  const protectedSet = new Set([...(g.settings.fatedVictors || []), ...(g.destined || []), ...(g.settings.mainCharacters || [])]);
  const CANON = new Set(['Katniss Everdeen', 'Haymitch Abernathy', 'Peeta Mellark', 'Maysilee Donner', 'Rue']);
  const forced = opts.preDeath; // tests and the sandbox can ask for one: 'parade' | 'training' | 'illness'
  const preRoll = forced ? null : r.next();
  const preKind = forced || (preRoll < 0.03 ? 'parade' : preRoll < 0.06 ? 'training' : preRoll < 0.08 ? 'illness' : null);
  const prePool = () => T.filter(t => t.alive && !protectedSet.has(t.id) && !CANON.has(t.name) && !t.bodyDouble);
  const diesBeforeGames = (t, label, cause, memoir) => {
    t.alive = false; t.health = 0;
    t.death = { day: 0, phase: 'pre', phaseLabel: label, killer: null, cause, memoir, order: ++g.deathOrder, placement: g.tributes.filter(x => x.alive).length + 1 };
    g.timeline.push({ day: 0, text: `${t.name} died before the Games: ${cause}` });
    g.preArenaDeaths = [...(g.preArenaDeaths || []), t.id];
  };
  const find = name => T.find(t => t.name === name);
  const escort = meta.escort || r.pick(['the district escort', 'a Capitol escort in a towering wig']);
  g.rivals = g.rivals || [];
  const stages = [];
  const ev = (stage, text, ids = [], extra = {}) => stage.events.push({ text, ids, ...extra });

  // ---------------- The Reaping ----------------
  const reaping = { key: 'reaping', title: 'The Reaping', subtitle: meta.victorsReaped ? 'This year the tributes are reaped from the existing pool of victors.' : 'Happy Hunger Games! And may the odds be ever in your favour.', events: [] };
  const card = quellCard(g.settings.gameNumber, meta, r);
  if (card) {
    ev(reaping, `${card.title}. President Snow opened the yellowed envelope marked ${card.number} and read the card aloud: "${card.text}"${card.slogan ? ` By nightfall the Capitol's screens were all saying the same thing: ${card.slogan}` : ''}`, [], { tag: 'defiance', quell: card });
    g.quell = card;
  }
  districts.forEach(d => {
    const list = byDistrict[d];
    list.forEach(t => {
      const ctx = { A: t, esc: escort, d };
      let line;
      const katniss = t.name === 'Katniss Everdeen' && !meta.victorsReaped;
      if (katniss) line = '{esc} reached into the glass ball and read out "Primrose Everdeen." Before the Peacekeepers could reach the little girl, {A} pushed her behind {A.him}: "I volunteer! I volunteer as tribute!" District 12 did not clap. They pressed three fingers to their lips and held them out.';
      else if (t.name === 'Haymitch Abernathy' && !meta.victorsReaped) line = 'Woodbine Chance\'s name was drawn, and he ran. The Peacekeepers shot him in the square. A new name was read, the one that never should have been called: {A}.';
      else if (t.name === 'Peeta Mellark' && meta.victorsReaped) line = '{esc} read "Haymitch Abernathy." Before Haymitch could move, {A} stepped forward: "I volunteer as tribute."';
      else if (t.name === 'Mags' && meta.victorsReaped) line = 'Annie Cresta\'s name was called. She started to scream, and old {A} quietly stepped forward to take her place.';
      else if (meta.quell?.flavor === 'legacy') line = r.pick(['{A}, whose family had once produced a victor, heard {A.his} name read and understood: the Capitol had come to collect.', '{A} had grown up in the Victors\' Village. That was why {A.he} was standing on the stage now.']);
      else if (meta.quell?.flavor === 'vote') line = r.pick(['District {d} voted. {A}\'s name came back from the ballot box, and {A.his} neighbours could not meet {A.his} eyes.', 'The vote in District {d} was not close. {A} walked to the stage past the people who had chosen {A.him}.']);
      else if (d === 13) line = r.pick(['District 13 had not held a reaping in seventy-five years. When {esc} read out {A}, the square stayed silent. Nobody there had ever learned how to cry for a tribute.', '{A} was reaped in a square still scarred by Capitol bombs. Peacekeepers lined every bunker door.', 'The Capitol filmed District 13\'s reaping from every angle, as a lesson. {A} walked to the stage like a soldier.']);
      else if (meta.victorsReaped) line = r.pick(['{A} heard {A.his} name read for a second time in {A.his} life and simply walked to the stage.', '{A}, a victor who thought {A.he} was safe forever, was reaped again. {A.He} stared at the cameras, stone-faced.', 'The crowd in District {d} wept openly when {A}\'s name was read. They had believed their victor safe.']);
      else if (t.career && r.chance(0.8)) line = r.pick(['Before {esc} could finish reading the name, {A} shoved forward: "I volunteer!" District {d} roared. Volunteering is an honour here.', '{A} had trained since childhood for this moment. {A.He} volunteered with a grin.', 'Two hands shot up when the name was read. {A} got to the stage first.']);
      else if (r.chance(0.06)) line = 'The name read was {A.his} younger sibling\'s. {A} volunteered in a voice that barely carried.';
      else line = r.pick(['"{A}." A silence. Then {A} walked to the stage, trying not to shake.', '{A}\'s name was read. {A.His} family\'s scream carried across the square.', '{A} had {A.his} name in that ball {n} times. It only took once.', '{A} was reaped. Peacekeepers had to guide {A.him} up the steps.', '{A} stepped forward with {A.his} chin raised and {A.his} eyes dry.']);
      if (t.scars?.length || t.traits?.length) line += t.scars?.length
        ? r.pick([` The cameras found {A.his} ${t.scars[0]} at once; Panem remembered where {A.he} got ${t.scars[0] === 'nightmares' || t.scars[0] === 'grief' ? 'them' : 'it'}.`, ` {A.He} still carried the last Games with {A.him}: ${t.scars.join(' and ')}.`])
        : ` Panem remembered {A.him}: ${t.traits.join(', ').toLowerCase()}.`;
      ev(reaping, fill(line, { ...ctx, n: r.int(4, 40) }, r), [t.id], { district: d });
    });
  });
  stages.push(reaping);

  // ---------------- The Justice Building: goodbyes, and the stories this year will carry ----------------
  const goodbyes = assignArcs(g, meta);
  if (goodbyes.length) stages.push({ key: 'goodbyes', title: 'The Justice Building', subtitle: 'Ten minutes to say goodbye. Some of these stories will follow them into the arena.', events: goodbyes });

  // ---------------- The Chariot Parade ----------------
  const parade = { key: 'parade', title: 'The Tribute Parade', subtitle: 'The Capitol gets its first look at this year\'s tributes.', music: 'parade', events: [] };
  districts.forEach(d => {
    const list = byDistrict[d];
    const names = list.map(tok).join(' and ').replace(/ and (?=.* and )/g, ', ');
    let costume = r.pick(DISTRICTS[d]?.costume || ['in matching costumes']);
    let reaction;
    const fire = d === 12 && list.some(t => t.name === 'Katniss Everdeen');
    const appeal = list.reduce((n, t) => n + t.stats.charisma, 0) / list.length + r.int(-2, 3) + (g.settings.favoredDistricts?.includes(d) ? 3 : 0);
    if (fire) { costume = 'in black unitards and capes of synthetic flame: "the girl who was on fire"'; reaction = 'The Capitol went wild. Every camera stayed on District 12 until the chariots stopped.'; list.forEach(t => { t.sponsorPoints += 4; }); }
    else if (appeal >= 8) { reaction = r.pick(['The crowd screamed their names and threw roses.', 'Sponsors were already asking about them before the chariot stopped.']); list.forEach(t => { t.sponsorPoints += 2; }); }
    else if (appeal >= 5) reaction = r.pick(['Polite applause, a few cheers.', 'The crowd liked them well enough.', 'A ripple of interest from the stands.']);
    else reaction = r.pick(['The cameras barely lingered.', 'Somebody in the crowd laughed.', 'The applause died before they passed the halfway point.']);
    ev(parade, `District ${d}: ${names} rolled past ${costume}. ${reaction}`, list.map(t => t.id), { district: d, costume, fire });
  });
  // A chariot accident, like Louella McCoy's in the 50th: the tribute dies before the Games,
  // the broadcast cuts away, and the Capitol quietly sends a body double out under the same name.
  const protectedIds = new Set([...(g.settings.fatedVictors || []), ...(g.destined || []), ...(g.settings.mainCharacters || [])]);
  const louella = g.settings.gameNumber === 50 ? find('Louella McCoy') : null;
  const pool = T.filter(t => !t.career && !protectedIds.has(t.id) && t.name !== 'Katniss Everdeen' && t.name !== 'Haymitch Abernathy');
  const victim = louella && !protectedIds.has(louella.id) ? louella : (opts.accident ?? r.chance(0.1)) && pool.length ? r.pick(pool) : null;
  if (victim) {
    const others = districts.filter(x => x !== victim.district);
    const ctx = { A: victim, d: victim.district, o: others.length ? r.pick(others) : victim.district };
    ev(parade, fill(r.pick([
      'A firework burst too close to the District {d} chariot. The horses bolted, the chariot slammed into District {o}\'s, and {A} was thrown onto the stones of the City Circle. The broadcast cut to the anthem before anyone saw {A.him} land.',
      'Halfway around the City Circle the District {d} horses reared at a burst of fireworks. The chariot tipped. {A} hit the pavement and did not get up. The cameras were already pointing somewhere else.',
    ]), ctx, r), [victim.id], { tag: 'fatal', district: victim.district });
    ev(parade, fill(r.pick([
      'Three days later, someone stood in {A}\'s place in the Training Center: the same braids, the same scar, the same district token. The Capitol called {A.him} {A}. {A.He} did not seem to remember anything else, and now and then {A.he} tilted {A.his} head as if a voice was speaking in {A.his} ear.',
      'No announcement was ever made. When the tributes lined up again, {A} was among them, or someone who wore {A.his} face and answered to {A.his} name. The District {d} mentor took one look and went very pale.',
    ]), ctx, r), [victim.id], { tag: 'defiance', district: victim.district });
    victim.bodyDouble = { original: victim.name };
    victim.sanity = 55;
    victim.stats.intellect = clamp(victim.stats.intellect - 2, 1, 10);
    victim.stats.charisma = clamp(victim.stats.charisma - 2, 1, 10);
    g.timeline.push({ day: 0, text: `${victim.name} died in a chariot accident during the parade; the Capitol sent a body double in ${victim.name}'s place` });
  }
  if (preKind === 'parade' && prePool().length) {
    const t = r.pick(prePool());
    const ctx = { A: t, d: t.district };
    ev(parade, fill(r.pick([
      'The District {d} chariot took the last turn of the City Circle too fast. A wheel came off, the chariot rolled, and {A} was caught beneath it. This time there was no body double. District {d} would send one tribute into the arena.',
      'Something spooked the District {d} horses: a firework, a thrown bouquet, no one agreed afterwards. {A} was dragged behind the chariot for half the length of the Avenue. The cameras cut away too late.',
      'The costume team had wired {A}\'s headdress with real fireworks for effect. One of them misfired. The Capitol\'s commentators called it "a tragic artistic choice" and moved on to District {d}\'s horses.',
    ]), ctx, r), [t.id], { tag: 'fatal', district: t.district, preDeath: true });
    diesBeforeGames(t, 'Tribute Parade', 'killed in a chariot accident at the Tribute Parade', 'died in the chariot parade');
  }
  ev(parade, 'President Snow rose from the balcony of the City Circle and welcomed the tributes. "Happy Hunger Games." His eyes lingered on a few of them a moment too long.', []);
  stages.push(parade);
  prune();

  // ---------------- The Training Center ----------------
  const training = { key: 'training', title: 'The Training Center', subtitle: 'Three days of training, mentors and quiet alliances.', events: [] };
  // Mentors
  districts.forEach(d => {
    const list = byDistrict[d];
    const mentors = (meta.mentors?.[d] || []).filter(m => !find(m)?.alive || !T.some(t => t.name === m));
    const mentor = mentors.length ? r.pick(mentors) : null;
    const t = r.pick(list);
    const advice = r.pick([
      ['Stay alive. Find water.', 'survival'],
      ['Get to know the plants station. You\'d be surprised what kills you.', 'intellect'],
      ['Don\'t show them what you can do until the private session.', 'stealth'],
      ['Make them like you. Sponsors keep you alive.', 'charisma'],
      ['Learn one weapon properly. Just one.', 'combat'],
    ]);
    t.stats[advice[1]] = clamp(t.stats[advice[1]] + 1, 1, 10);
    const who = mentor ? `${mentor}` : (meta.victorsReaped ? 'a fellow victor' : r.pick([`District ${d}'s last living victor`, 'their mentor, half-drunk but sharp', 'a mentor who had buried every tribute for ten years']));
    const tail = (mentor === 'Haymitch Abernathy' ? ' Then he poured himself another drink.' : '')
      + (meta.borrowedMentors?.[d] && mentors.length ? ` (${meta.borrowedMentors[d]})` : '');
    ev(training, fill('{A} sat across from {who}, who gave one piece of advice: "{adv}"{tail}', { A: t, who, adv: advice[0], tail }, r), [t.id], { district: d });
  });
  // Bonding with district partners
  districts.forEach(d => {
    const list = byDistrict[d];
    if (list.length < 2) return;
    const [a, b] = r.shuffle(list);
    if (a.career && b.career) return; // Careers bond as a pack in the arena
    if (r.chance(0.45)) {
      ev(training, fill(r.pick(['{A} and {B} trained side by side, and by the third day they were finishing each other\'s knots.', 'On the roof of the Training Center, {A} and {B} talked about home until the wind got too cold.', '{A} told {B}: "Whatever happens in there, we find each other first."']), { A: a, B: b }, r), [a.id, b.id]);
      g.bonds.push({ names: [a.name, b.name], chance: 0.6, after: 1, ids: [a.id, b.id] });
    } else if (r.chance(0.3)) {
      ev(training, fill('{A} refused to train with {B}. "We can\'t both come home," {A.he} said, "so there\'s no point pretending."', { A: a, B: b }, r), [a.id, b.id]);
    }
  });
  // Skill stations for the underdogs
  T.filter(t => !t.career).forEach(t => {
    if (!r.chance(0.3)) return;
    const station = r.pick([
      ['camouflage', 'stealth', '{A} spent hours at the camouflage station painting {A.his} arms to look like tree bark.'],
      ['plants', 'intellect', '{A} memorised every edible plant and every poison at the plants station.'],
      ['knots', 'survival', '{A} learned to tie a snare that could hang a tribute by the ankle.'],
      ['fire', 'survival', '{A} practised lighting fires without smoke until {A.he} could do it in the dark.'],
      ['weapons', 'combat', '{A} found a weapon that felt right in {A.his} hands and did not put it down.'],
    ]);
    t.stats[station[1]] = clamp(t.stats[station[1]] + 1, 1, 10);
    if (station[0] === 'knots' && !['Trapper', 'Strategist'].includes(t.archetype) && r.chance(0.5)) t.archetype = 'Trapper';
    ev(training, fill(station[2], { A: t }, r), [t.id]);
  });
  // Careers show off and recruit
  const careers = T.filter(t => t.career);
  if (careers.length) {
    const show = r.pick(careers);
    ev(training, fill(r.pick(['{A} hurled spears at the dummies with terrifying precision, making sure everyone was watching.', '{A} snapped a training dummy\'s neck, then grinned at the other tributes.', 'At the sword station, {A} disarmed the trainer in three moves.']), { A: show }, r), [show.id]);
    const strong = T.filter(t => !t.career && t.stats.combat >= 7);
    if (strong.length && r.chance(0.5)) {
      const recruit = r.pick(strong);
      ev(training, fill('{A} approached {B} at lunch: "You\'d be useful to us." The Careers were recruiting.', { A: show, B: recruit }, r), [show.id, recruit.id]);
      recruit.career = true; recruit.recruited = true;
    }
  }
  // Rivalries
  const rivalCount = Math.max(1, Math.round(T.length / 10));
  for (let i = 0; i < rivalCount; i++) {
    const a = r.pick(T); const b = r.pick(T.filter(x => x.id !== a.id && x.district !== a.district));
    if (!b) continue;
    g.rivals.push([a.id, b.id]);
    ev(training, fill(r.pick(['{A} caught {B} watching {A.him} at the knife station. Neither looked away. A rivalry was born.', '{B} mocked {A} in front of the whole Training Center. {A} swore {B.he} would pay for it in the arena.', 'A shoving match between {A} and {B} had to be broken up by the trainers.']), { A: a, B: b }, r), [a.id, b.id], { tag: 'rivalry' });
  }
  // Talking with other victors / tributes
  if (meta.victorsReaped) {
    const pair = r.shuffle(T).slice(0, 2);
    ev(training, fill('{A} and {B}, old victors, traded stories about their own Games. The Capitol\'s cameras weren\'t in the room; for once they spoke freely about the President.', { A: pair[0], B: pair[1] }, r), pair.map(t => t.id));
    pair.forEach(t => { t.defiance += 0; t.sanity = clamp(t.sanity + 10, 0, 100); });
  }
  if ((preKind === 'training' || preKind === 'illness') && prePool().length) {
    const t = r.pick(prePool());
    const bully = preKind === 'training' ? r.pick(T.filter(x => x.alive && x.career && x.id !== t.id)) || null : null;
    const ctx = { A: t, B: bully || t, d: t.district };
    const text = preKind === 'training' && bully
      ? r.pick([
        'A sparring match at the hand-to-hand station went on too long. {B} didn\'t let go when the trainer shouted. By the time the Peacekeepers pulled {B.him} off, {A} wasn\'t breathing. The Gamemakers ruled it "a training accident" and gave {B} no punishment at all.',
        'Someone loosened the climbing net. {A} fell twenty feet onto the training floor in front of everyone. {B} was seen near the ropes that morning, and nobody ever proved a thing.',
      ])
      : r.pick([
        'The fever started on the train. The Capitol doctors could have cured it in an hour, but nobody sent for them in time. {A} died in the Training Center the night before the private sessions.',
        '{A} found something at the plants station and tasted it to prove a point. It was nightlock. The trainer had warned {A.him} twice.',
        '{A} hadn\'t eaten properly in years. The rich Capitol food was too much, too fast. {A.His} heart gave out in the Tribute Centre, three days before the Games.',
      ]);
    ev(training, fill(text, ctx, r), bully ? [t.id, bully.id] : [t.id], { tag: 'fatal', preDeath: true });
    diesBeforeGames(t, 'Training Center', bully ? `died in the Training Center after a "sparring accident" with ${bully.name}` : 'died in the Training Center before the Games', bully ? `killed in training by ${bully.name}` : 'died before the Games');
    if (bully) { g.rivals.push([bully.id, t.id]); bully.sponsorPoints = Math.max(0, bully.sponsorPoints - 1); }
    prune();
  }
  stages.push(training);

  // ---------------- Private sessions and scores ----------------
  const scores = { key: 'scores', title: 'Private Sessions & Training Scores', subtitle: 'Each tribute gets fifteen minutes alone with the Gamemakers. The scores go out on live television.', events: [] };
  T.forEach(t => {
    const s = t.stats;
    let score = Math.round((s.combat * 0.5 + s.survival * 0.2 + s.intellect * 0.2 + s.stealth * 0.1) + r.int(-2, 3) + (t.career ? 2 : 0));
    let note = '';
    if (t.name === 'Katniss Everdeen' && !meta.victorsReaped) { score = 11; note = 'The Gamemakers ignored {A}, so {A.he} shot the apple out of the roast pig\'s mouth. "Thank you for your consideration."'; t.defiance += 1; }
    else if (meta.victorsReaped && r.chance(0.08)) { score = 12; note = '{A} painted the name of a dead tribute on the training floor for the Gamemakers to see.'; t.defiance += 1; }
    else note = r.pick(score >= 9 ? ['{A} showed the Gamemakers exactly what years of training looks like.', '{A}\'s demonstration left the Gamemakers whispering.'] : score >= 6 ? ['{A} did solid, careful work.', '{A} showed a little of everything.'] : ['{A} froze for the first five minutes.', 'The Gamemakers were eating lunch through most of {A}\'s session.']);
    score = clamp(score, 1, 12);
    t.trainingScore = score;
    t.sponsorPoints += score >= 9 ? 3 : score >= 7 ? 1 : 0;
    ev(scores, fill(note, { A: t }, r), [t.id], { score });
  });
  // High scores make you a target
  const top = [...T].sort((a, b) => b.trainingScore - a.trainingScore);
  top.filter(t => !t.career && t.trainingScore >= 9).forEach(t => {
    const c = careers.length ? r.pick(careers) : null;
    if (c) { g.rivals.push([c.id, t.id]); ev(scores, fill('{B}\'s score made {A} furious. The Careers had a new name at the top of their list.', { A: c, B: t }, r), [c.id, t.id], { tag: 'rivalry' }); }
  });
  stages.push(scores);

  // ---------------- Interviews ----------------
  // Resolved one at a time on screen (the player can coach each tribute), or all at
  // once when the prequel is skipped or simulated.
  const interviews = { key: 'interviews', title: 'The Interviews with Caesar Flickerman', subtitle: 'Three minutes each in front of all of Panem. The crowd decides who gets sponsors.', events: [], interactive: true, order: T.map(t => t.id) };
  g.interviewMeta = meta;
  stages.push(interviews);
  if (!opts.interactive) finishInterviews(g, interviews);
  return stages;
}

// ---------------- Quarter Quells ----------------
// Every 25th Games the President opens a card written when the Games began.
const QUELL_WORDS = { 25: 'twenty-fifth', 50: 'fiftieth', 75: 'seventy-fifth', 100: 'hundredth' };
const QUELL_ORDINAL = { 25: 'First', 50: 'Second', 75: 'Third', 100: 'Fourth' };
export function quellCard(n, meta = {}, r) {
  if (!n || n % 25 !== 0) return null;
  const years = QUELL_WORDS[n] || `${n}th`;
  const title = `The ${QUELL_ORDINAL[n] || ordinalWord(n / 25)} Quarter Quell`;
  const number = String(n);
  if (n === 25) return { n, title, number, text: `On the ${years} anniversary, as a reminder to the rebels that their children are dying because of their choice to start the violence, every district shall hold an election and vote on the tributes who will represent it.` };
  if (n === 50) return { n, title, number, text: `On the ${years} anniversary, as a reminder that two rebels died for every Capitol citizen, every district shall be required to send twice as many tributes.`, slogan: '"Double the tributes. Double the glory."' };
  if (n === 75 && meta.victorsReaped !== false) return { n, title, number, text: `On the ${years} anniversary, as a reminder to the rebels that even the strongest among them cannot overcome the power of the Capitol, the male and female tributes will be reaped from their existing pool of victors.` };
  if (meta.quell) return { n, title, number, text: `On the ${years} anniversary, ${meta.quell.text.charAt(0).toLowerCase()}${meta.quell.text.slice(1)}`, twist: meta.quell.title };
  const twist = (r ? r.pick(NEW_QUELLS) : NEW_QUELLS[0]);
  return { n, title, number, text: `On the ${years} anniversary, ${twist.text}`, twist: twist.title };
}
const NEW_QUELLS = [
  { title: 'Children of victors', text: 'as a reminder that no one is beyond the reach of the Capitol, the tributes shall be reaped from the families of past victors.' },
  { title: 'Chosen by their neighbours', text: 'each district shall vote to choose which of its children will represent it.' },
  { title: 'The Arena of Arenas', text: 'the arena shall be built from the deadliest arenas in the history of the Games.' },
];
const ordinalWord = k => ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][k] || `${k}th`;

// ---------------- Interview engine ----------------
export const ANGLES = {
  auto: { label: 'Let the mentor decide' },
  charming: { label: 'Charming', fit: ['Charmer'], line: ['{A} had the audience laughing within thirty seconds. Caesar didn\'t want to let {A.him} go.', '{A} complimented Caesar\'s suit, the crowd\'s outfits, the Capitol itself, and somehow meant every word.'] },
  witty: { label: 'Witty', fit: ['Strategist', 'Charmer'], line: ['{A} traded jokes with Caesar like an old friend.', '{A} answered every question with a sharper one. Caesar loved it.'] },
  humble: { label: 'Humble', fit: ['Forager', 'Medic'], line: ['{A} talked about {A.his} family, and the Capitol, for a moment, saw a person.', '{A} thanked the Capitol for "the honour" in a voice so small the microphones barely caught it.'] },
  sweet: { label: 'Sweet & innocent', fit: ['Shadow', 'Forager'], line: ['{A} twirled in {A.his} interview outfit and the crowd melted.', '{A} confessed {A.he} had never seen so many lights. The audience cooed.'] },
  fierce: { label: 'Fierce', fit: ['Fighter', 'Hunter'], line: ['{A} told Caesar {A.he} wasn\'t afraid of anyone in that arena. Some of them believed {A.him}.', '{A} stared down the camera: "Tell the Careers I\'m coming."'] },
  cocky: { label: 'Cocky', fit: ['Fighter'], line: ['{A} played it cocky: {A.he} told Caesar {A.he}\'d be home within a week.', '{A} put {A.his} feet up on Caesar\'s chair and asked whether the crown came in {A.his} size.'] },
  sinister: { label: 'Sinister', fit: ['Fighter', 'Trapper'], line: ['{A} gave every answer with a cold smile. The audience shivered and loved it.', '{A} described, in loving detail, how {A.he} would set {A.his} first trap.'] },
  flirt: { label: 'Flirtatious', fit: ['Charmer'], line: ['{A} flirted shamelessly with Caesar and the crowd.', '{A} blew a kiss to the front row, and three people fainted.'] },
  badboy: { label: 'Bad boy / bad girl', fit: ['Fighter', 'Strategist'], line: ['{A} slouched in the chair, rolled {A.his} eyes at every question and dared the Capitol not to like {A.him}. It worked.', '{A} told Caesar {A.he} had been in trouble with the Peacekeepers since {A.he} could walk. The crowd ate it up.'] },
  mysterious: { label: 'Mysterious', fit: ['Shadow', 'Strategist'], line: ['{A} gave one-word answers and let the silence do the work.', '{A} smiled at a private joke and refused to share it. The Capitol was desperate to know.'] },
  sullen: { label: 'Sullen', fit: [], line: ['{A} barely spoke. Caesar filled the silence as kindly as he could.', '{A} stared at the floor for three minutes. Caesar\'s laugh rang very hollow.'] },
  lovers: { label: 'Star-crossed lover', fit: ['Charmer'], line: ['{A} confessed, red-faced, that {A.he} was in love with {B}, and {B} had come here with {A.him}. The Capitol screamed.'] },
  defiant: { label: 'Defy the Capitol', fit: [], line: ['{A} looked past Caesar into the camera and said "I won\'t be your piece." Caesar laughed it off. Somebody in the Capitol did not.', '{A} asked Caesar, live on air, how many children the Capitol planned to kill this year. The broadcast cut to an advertisement.'] },
};
export const COACHES = {
  none: { label: 'No coaching', bonus: 0 },
  effie: { label: 'Etiquette & manners (Effie)', bonus: 6, line: 'Hours of etiquette lessons had paid off: {A} sat like a Capitol lady.' },
  mentor: { label: 'Be likeable (mentor)', bonus: 8, line: 'Back in the penthouse, {A}\'s mentor had said: "Pick one thing about yourself and sell it."' },
  stylist: { label: 'Show-stopping outfit (stylist)', bonus: 10, line: 'Then {A} stood and spun, and {A.his} stylist\'s gown caught fire with jewel-light.' },
};

export function defaultAngle(g, t) {
  const r = g.rng;
  const meta = g.interviewMeta || {};
  if (t.name === 'Peeta Mellark' && g.tributes.some(x => x.name === 'Katniss Everdeen')) return 'lovers';
  if (t.name === 'Johanna Mason' && meta.victorsReaped) return 'defiant';
  if (t.name === 'Haymitch Abernathy' && !meta.victorsReaped) return 'badboy';
  if (arcsOf(g, t).some(a => a.kind === 'lovers')) return 'lovers';
  const c = t.stats.charisma;
  if (t.career) return r.pick(['cocky', 'sinister', 'flirt', 'fierce']);
  if (c >= 8) return r.pick(['charming', 'witty', 'flirt']);
  if (t.archetype === 'Shadow') return 'mysterious';
  if (c <= 4) return r.pick(['sullen', 'humble']);
  return r.pick(['humble', 'sweet', 'fierce', 'witty']);
}

// One interview. Returns the narration and the crowd's verdict; applies sponsor effects.
export function resolveInterview(g, t, angleKey = 'auto', coachKey = 'none') {
  const r = g.rng;
  const meta = g.interviewMeta || {};
  const angle = angleKey === 'auto' || !ANGLES[angleKey] ? defaultAngle(g, t) : angleKey;
  const A = ANGLES[angle];
  const coach = COACHES[coachKey] || COACHES.none;
  const myArcs = arcsOf(g, t);
  const loverArc = myArcs.find(a => a.kind === 'lovers');
  const partner = (loverArc && g.tributes[loverArc.ids.find(id => id !== t.id)])
    || g.tributes.find(x => x.id !== t.id && x.district === t.district && x.name === 'Katniss Everdeen')
    || g.tributes.find(x => x.id !== t.id && x.district === t.district);
  let text;
  if (t.name === 'Peeta Mellark' && angle === 'lovers' && meta.victorsReaped) text = '{A} told Caesar that he and Katniss were already married in secret, and that there was a baby. The audience erupted against the Capitol itself. The broadcast cut away.';
  else if (t.name === 'Peeta Mellark' && angle === 'lovers') text = 'Caesar asked {A} if there was a special girl back home. {A} hesitated, then admitted it: he\'d had a crush on Katniss Everdeen his whole life. And she came here with him.';
  else if (angle === 'lovers' && loverArc && !loverArc.canon) text = r.pick(['Caesar didn\'t even have to ask. {A} looked straight into the camera and said {B}\'s name. "We were going to get married. Now we\'re both here." Half the Capitol was in tears.', '{A} told Caesar how {A.he} and {B} met, the first kiss, the plans. "Whatever happens, I want Panem to know I love {B.him}." The audience moaned as one.']);
  else text = r.pick(A.line);
  const home = myArcs.find(a => a.kind === 'leftBehind' && !a.sibling);
  if (home && angle !== 'lovers' && r.chance(0.6)) text += ' ' + (home.canon && t.name === 'Haymitch Abernathy' ? 'He didn\'t say Lenore Dove\'s name. He wasn\'t going to hand it to the Capitol.' : fill(r.pick(['At the end, {A} looked into the camera and said, "{h}, I\'m coming home."', 'When Caesar asked who was waiting at home, {A} smiled for the first time all night: "{h}."']), { A: t, h: home.home }, r));
  const ward = myArcs.find(a => a.kind === 'protector' && a.ids[0] === t.id);
  if (ward && r.chance(0.5)) text += ' ' + fill(ward.canon ? '"And Louella?" Caesar asked. "Nobody touches her," {A} said. "She\'s with me."' : '"And {B}?" Caesar asked. "{B.He}\'s with me," {A} said, and meant it.', { A: t, B: g.tributes[ward.ids[1]] }, r);
  if (coach.line) text = fill(coach.line, { A: t }, r) + ' ' + text;
  const favored = g.settings.favoredDistricts?.includes(t.district);
  let score = t.stats.charisma * 6 + (A.fit?.includes(t.archetype) ? 14 : 0) + coach.bonus + (favored ? 22 : 0)
    + t.trainingScore * 1.5 + r.int(-20, 20) + (t.career ? 6 : 0);
  if (angle === 'sullen') score -= 22;
  if (angle === 'lovers') score += loverArc ? 26 : partner ? 18 : -10;
  if (angle === 'defiant') score += r.int(-25, 25);
  let crowd, delta;
  if (score >= 80) { crowd = 'roar'; delta = 5; }
  else if (score >= 60) { crowd = 'cheer'; delta = 3; }
  else if (score >= 40) { crowd = 'polite'; delta = 1; }
  else { crowd = 'boo'; delta = -1; t.sanity = Math.max(0, t.sanity - 8); }
  t.sponsorPoints = Math.max(0, t.sponsorPoints + delta);
  if (angle === 'defiant' || (t.name === 'Peeta Mellark' && angle === 'lovers' && meta.victorsReaped)) t.defiance += 1;
  if (angle === 'lovers' && partner) {
    partner.sponsorPoints += 3;
    if (!g.bonds.some(b => b.ids?.includes(t.id) && b.ids?.includes(partner.id))) g.bonds.push({ names: [t.name, partner.name], ids: [t.id, partner.id], chance: 0.6, after: 2 });
  }
  const reaction = {
    roar: ['The crowd leapt to its feet, screaming {A}\'s name.', 'The roar was so loud the stage shook.', 'Sponsors were on the phones before {A} left the stage.'],
    cheer: ['Warm cheers followed {A} off the stage.', 'The audience clapped and whistled.', 'Caesar kissed {A}\'s hand. The crowd approved.'],
    polite: ['Polite applause.', 'A few cheers, a few yawns.', 'The crowd was already looking at the next tribute.'],
    boo: ['Scattered boos rolled down from the balconies.', 'Someone threw a flower, stem first, at {A}.', 'The crowd booed, and the cameras made sure District {A.d} saw it.'],
  }[crowd];
  const full = fill(text, { A: t, B: partner }, r) + ' ' + fill(r.pick(reaction), { A: t }, r);
  return { id: t.id, angle, angleLabel: ANGLES[angle].label, coach: coachKey, crowd, delta, score: Math.max(0, Math.min(100, Math.round(score))), text: full, favored };
}

export function finishInterviews(g, stage, choices = {}) {
  const done = new Set(stage.events.filter(e => e.interview).map(e => e.ids[0]));
  stage.order.forEach(id => {
    if (done.has(id)) return;
    const c = choices[id] || {};
    const res = resolveInterview(g, g.tributes[id], c.angle || 'auto', c.coach || 'none');
    stage.events.push({ text: res.text, ids: [id], interview: res, tag: res.crowd === 'boo' ? 'rivalry' : undefined });
  });
  closeInterviews(g, stage);
}

export function closeInterviews(g, stage) {
  if (stage.closed) return;
  stage.closed = true;
  const defiant = g.tributes.filter(t => t.defiance > 0);
  if (defiant.length) stage.events.push({ text: `In his rose garden, President Snow made a note of ${defiant.map(tok).join(', ')}.`, ids: defiant.map(t => t.id), tag: 'defiance' });
}
