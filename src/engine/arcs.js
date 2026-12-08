// Story arcs: the relationships tributes carry into the arena, and out of it.
//   lovers      two sweethearts reaped in the same year
//   leftBehind  someone waiting at home (Haymitch and Lenore Dove)
//   protector   a tribute who swears to keep another alive (Haymitch and Louella)
//   siblings    brother and sister, sister and sister, reaped together
//   feud        two tributes from home who hate each other
// Each arc has an introduction (the Justice Building goodbyes), night scenes in the arena,
// its own last words, a question from Caesar, and an ending in the Victors' Village.
import { fill } from './text.js';

const HOME_NAMES = {
  Female: ['Lenore', 'Wren', 'Clementine', 'Ivy', 'Delphine', 'Marigold', 'Hazel', 'Juniper', 'Rosalind', 'Fern'],
  Male: ['Ash', 'Bram', 'Rowan', 'Silas', 'Elias', 'Cotton', 'Jasper', 'Linus', 'Gale', 'Tobin'],
};
const other = g => (g === 'Male' ? 'Female' : g === 'Female' ? 'Male' : (Math.random() < 0.5 ? 'Male' : 'Female'));
// Young tributes never get a romance or a sweetheart at home.
const YOUNG = new Set(['Rue', 'Primrose Everdeen', 'Prim', 'Louella McCoy', 'Lou Lou', 'Wyatt Callow']);
// Real people (the Brainrot Edition's internet creators) never get a romance or a sweetheart either.
const REAL = new Set(['CaseOh', 'Joe Bartolozzi']);
const grown = t => !YOUNG.has(t.name) && !t.young && !REAL.has(t.name);
const first = t => t.name.replace(/ \(unnamed\)$/, '').split(' ')[0];

export const arcBetween = (g, a, b) => (g.arcs || []).find(x => x.ids.length === 2 && x.ids.includes(a.id) && x.ids.includes(b.id));
export const arcsOf = (g, t) => (g.arcs || []).filter(x => x.ids.includes(t.id));

// Called by the prequel after the reaping. Returns the story events for the training stage.
export function assignArcs(g, meta = {}) {
  const r = g.rng;
  const T = g.tributes.filter(t => t.alive || t.bodyDouble);
  const by = n => T.find(t => t.name === n);
  const used = new Set();
  const arcs = [];
  const add = (kind, ids, extra = {}) => { arcs.push({ kind, ids, ...extra }); ids.forEach(id => used.add(id)); };
  // Canon first.
  const hay = by('Haymitch Abernathy');
  if (hay && !meta.victorsReaped) {
    add('leftBehind', [hay.id], { home: 'Lenore Dove Baird', homeGender: 'Female', canon: true });
    const lou = by('Louella McCoy');
    if (lou) add('protector', [hay.id, lou.id], { canon: true });
  }
  const kat = by('Katniss Everdeen'), pee = by('Peeta Mellark');
  if (kat && pee && meta.victorsReaped) add('lovers', [kat.id, pee.id], { canon: true, star: true });
  else if (kat && pee) add('crush', [pee.id, kat.id], { canon: true });
  const fin = by('Finnick Odair');
  if (fin && meta.victorsReaped) add('leftBehind', [fin.id], { home: 'Annie Cresta', homeGender: 'Female', canon: true });
  if (kat && !meta.victorsReaped && !used.has(kat.id + 1000)) arcs.push({ kind: 'leftBehind', ids: [kat.id], home: 'Prim', homeGender: 'Female', sibling: true, canon: true });

  // Then a few of the story's own. Different every Games.
  const free = () => T.filter(t => !used.has(t.id) && !t.bodyDouble);
  const byDistrict = {};
  free().forEach(t => { (byDistrict[t.district] ||= []).push(t); });
  const pairs = Object.values(byDistrict).filter(l => l.length >= 2);
  const want = Math.max(2, Math.round(T.length / 9));
  let made = arcs.length;
  const roll = () => r.next();
  for (let guard = 0; made < want + 2 && guard < 12; guard++) {
    const x = roll();
    if (x < 0.3) { // lovers
      const pool = r.shuffle(pairs.flat().filter(t => !used.has(t.id) && grown(t)));
      const a = pool[0]; const b = pool.find(t => t.id !== a?.id && t.district === a?.district && t.gender !== a?.gender) || (r.chance(0.25) && pool.find(t => t.id !== a?.id && t.district !== a?.district));
      if (a && b) { add('lovers', [a.id, b.id]); made++; }
    } else if (x < 0.55) { // someone waiting at home
      const a = r.pick(free().filter(grown));
      if (a) { const hg = other(a.gender); add('leftBehind', [a.id], { home: `${r.pick(HOME_NAMES[hg])}`, homeGender: hg }); made++; }
    } else if (x < 0.78) { // protector
      const l = r.pick(pairs.filter(p => p.filter(t => !used.has(t.id)).length >= 2));
      if (l) {
        const [s, w] = [...l.filter(t => !used.has(t.id))].sort((p, q) => (q.stats.combat + q.stats.survival) - (p.stats.combat + p.stats.survival));
        if (s && w) { add('protector', [s.id, w.id]); made++; }
      }
    } else if (x < 0.88) { // feud
      const l = r.pick(pairs.filter(p => p.filter(t => !used.has(t.id)).length >= 2));
      if (l) { const [a, b] = r.shuffle(l.filter(t => !used.has(t.id))); if (a && b) { add('feud', [a.id, b.id]); made++; } }
    } else { // siblings
      const l = r.pick(pairs.filter(p => p.filter(t => !used.has(t.id)).length >= 2));
      if (l) { const [a, b] = r.shuffle(l.filter(t => !used.has(t.id))); if (a && b) { add('siblings', [a.id, b.id]); made++; } }
    }
  }
  g.arcs = arcs;

  // Effects: allies who will look for each other, a grudge, a reason to live.
  arcs.forEach(arc => {
    const [a, b] = arc.ids.map(id => g.tributes[id]);
    if (b && ['lovers', 'protector', 'siblings', 'crush'].includes(arc.kind) && !arc.canon) g.bonds.push({ names: [a.name, b.name], ids: [a.id, b.id], chance: arc.kind === 'lovers' ? 0.8 : 0.65, after: 1 });
    if (arc.kind === 'feud') g.rivals.push([a.id, b.id]);
    if (arc.kind === 'leftBehind') a.sanity = Math.min(100, a.sanity + 5);
  });

  // The Justice Building goodbyes.
  return arcs.map(arc => {
    const [A, B] = arc.ids.map(id => g.tributes[id]);
    const ctx = { A, B: B || A, h: arc.home };
    let text;
    if (arc.kind === 'leftBehind' && arc.canon && A.name === 'Haymitch Abernathy') text = '{A} had ten minutes in the Justice Building. Lenore Dove came last. She pressed something into his hand and made him promise to come home to her. He promised. He meant it more than anything he had ever said.';
    else if (arc.kind === 'leftBehind' && arc.sibling) text = '{A} told Prim not to put her name in for tesserae, no matter how hungry they got. Then the Peacekeepers took {A.him} away.';
    else if (arc.kind === 'leftBehind' && A.name === 'Finnick Odair') text = 'Annie Cresta held on to {A} until the Peacekeepers pulled them apart. {A} told her to cover her ears. He would see her soon.';
    else if (arc.kind === 'protector' && arc.canon) text = 'On the train, {B} would not stop shaking. {A} sat next to her and said, "Stick with me, sweetheart. Nobody\'s touching you." He hadn\'t meant to make a promise. He made one anyway.';
    else if (arc.kind === 'crush') text = '{A} had loved {B} since the first day of school. {B} had no idea. In the Justice Building, {A}\'s father gave {B} a bag of cookies and said nothing at all.';
    else text = r.pick({
      lovers: ['{A} and {B} had been sweethearts since the fence came down at the end of the meadow. Both names came out of the reaping ball. The crowd in District {A.d} made a sound like something breaking.', '{A} and {B} had planned to marry after their last reaping. It would have been next year. Both of them were reaped.', 'The cameras caught {A} reaching for {B}\'s hand on the stage. The Capitol had its love story before the train even left the station.'],
      leftBehind: ['{h} was the last one into the Justice Building. {A} promised to come home. {h} made {A.him} take a ribbon to wear in the arena.', '{A} didn\'t cry until {h} came in. Then {A.he} couldn\'t stop. "Come back," {h} said. "Just come back."', '{h} slipped {A} a token through the door before the Peacekeepers closed it: a button from {h}\'s coat.'],
      protector: ['On the train, {A} took one look at {B} and decided. "Stay with me in there. I\'ve got you." {B} believed {A.him}.', '{A} promised {B}\'s mother in the Justice Building that {A.he} would bring {B} home. {A.He} had no idea how.'],
      siblings: ['{A} and {B} were reaped from the same family in the same year. Their mother had to be carried out of the square.', 'The escort read {A}\'s name, then, two minutes later, {B}\'s. Same surname. The cameras zoomed in on their faces at once.'],
      feud: ['{A} and {B} had hated each other since a fight over a stolen loaf, years ago. Now they rode in the same chariot and didn\'t look at each other once.', 'District {A.d} knew all about {A} and {B}\'s feud. In the arena, everyone expected one of them to settle it.'],
    }[arc.kind]);
    return { text: fill(text, ctx, r), ids: arc.ids.filter(id => id != null), tag: 'story' };
  });
}

// Night scenes in the arena: once in a while, an arc gets a quiet moment.
export function arcNight(g) {
  const r = g.rng;
  const live = (g.arcs || []).filter(a => a.ids.every(id => g.tributes[id]?.alive));
  if (!live.length || !r.chance(0.3)) return null;
  const arc = r.pick(live);
  const [A, B] = arc.ids.map(id => g.tributes[id]);
  const together = B && A.alliance != null && A.alliance === B.alliance;
  const ctx = { A, B: B || A, h: arc.home };
  let text;
  if (arc.kind === 'lovers' && together) text = r.pick(['{A} and {B} shared one sleeping bag and whispered about the house they would have had. The Capitol audience wept into its cocktails.', '{B} fell asleep on {A}\'s shoulder. {A} stayed awake all night so {B.he} wouldn\'t have to.', 'In the dark, {A} told {B} about the wedding they were going to have. Nobody mentioned that only one of them could leave.']);
  else if (arc.kind === 'lovers') text = r.pick(['{A} looked at the sky when the faces came up, and breathed again when {B}\'s wasn\'t among them.', '{A} spent the night searching for {B}, calling {B.his} name as loud as {A.he} dared.']);
  else if (arc.kind === 'leftBehind') text = r.pick(['{A} held the token from {h} and talked to it quietly, as if {h} could hear.', 'When the anthem played, {A} thought of {h} watching at home and made {A.self} sit up straight. {h} would be watching.', '{A} dreamed of {h} and woke up smiling, and then remembered where {A.he} was.']);
  else if (arc.kind === 'protector' && together) text = arc.canon ? '{A} kept watch while {B} slept. "Go to sleep, sweetheart," he said, when she stirred. "I\'ve got it."' : r.pick(['{A} gave {B} the last of the water and said {A.he} wasn\'t thirsty.', '{A} kept watch all night so {B} could sleep.']);
  else if (arc.kind === 'protector') text = '{A} went looking for {B}. {A.He} had promised.';
  else if (arc.kind === 'siblings') text = r.pick(['{A} and {B} told each other stories their mother used to tell, very softly.', '{A} wondered if {B} was still alive. Then the sky showed the faces, and {B.his} wasn\'t there. {A} cried anyway.']);
  else if (arc.kind === 'crush') text = '{A} lay awake thinking about {B}. {A.He} had decided long ago what {A.he} would do if it came to it.';
  else if (arc.kind === 'feud') text = '{A} heard someone moving in the dark and hoped, for a terrible moment, that it was {B}.';
  else return null;
  return { text: fill(text, ctx, r), ids: arc.ids, tag: arc.kind };
}

// An arc's own last words when one of the pair dies with the other there.
export function arcGoodbye(g, victim, b) {
  const arc = arcBetween(g, victim, b);
  if (!arc || arc.kind === 'feud') return null;
  const r = g.rng;
  const ctx = { A: victim, B: b };
  const lines = {
    lovers: ['{B} held {A} and kept saying {A.his} name, as if that would keep {A.him} there. "Promise me you\'ll win," {A} whispered. {B} promised. Every screen in Panem showed {B}\'s face when the cannon fired.', '"We would have had a house with a blue door," {A} said. {B} told {A.him} they still would. The cannon fired before {B} finished the sentence.'],
    protector: arc.canon ? ['{B} gathered {A} up like she weighed nothing. "I\'ve got you, sweetheart," he said, though he didn\'t, not anymore. He promised her mother. He would carry that promise for the rest of his life.'] : ['{B} had promised to bring {A} home. {B} held {A} until the end and kept saying sorry. "You tried," {A} said. "You tried."'],
    siblings: ['{B} sang the song their mother used to sing until {A} was gone. Then {B} promised to go home and tell her.'],
    crush: ['{B} held {A} and finally understood what {A} had never said. "Win," {A} told {B}. {B} promised.'],
  }[arc.kind];
  return lines ? fill(r.pick(lines), ctx, r) : null;
}

// Rescues: bonds of the heart make people braver.
export const arcRescueBonus = (g, victim, helper) => {
  const arc = arcBetween(g, victim, helper);
  return !arc ? 0 : arc.kind === 'lovers' ? 0.35 : arc.kind === 'protector' || arc.kind === 'siblings' ? 0.3 : arc.kind === 'crush' ? 0.3 : arc.kind === 'feud' ? -1 : 0;
};

// Caesar's question about the arc, after the Games.
export function arcQuestion(g, v) {
  const arc = arcsOf(g, v).find(a => a.kind !== 'feud');
  if (!arc) return null;
  const o = arc.ids.map(id => g.tributes[id]).find(t => t && t.id !== v.id);
  if (arc.kind === 'leftBehind') return { key: 'home', caesar: `"And there's someone waiting for you at home, isn't there?" Caesar asked with a wink. "${arc.home}." The audience cooed.`, arc };
  if (arc.kind === 'lovers' && o) return { key: 'home', caesar: o.alive ? `"The two of you," Caesar said, beaming at both victors. "Panem has never seen a love story like it."` : `Caesar took ${first(v)}'s hand. "${first(o)}. We all watched. We are all so sorry."`, arc };
  if (arc.kind === 'protector' && o) return { key: 'home', caesar: o.alive ? `"You kept ${first(o)} safe," Caesar said. "Was it worth the risk?"` : `"You promised to protect ${first(o)}," Caesar said gently. "How do you live with that?"`, arc };
  if (arc.kind === 'siblings' && o) return { key: 'home', caesar: `"Your ${o.gender === 'Female' ? 'sister' : o.gender === 'Male' ? 'brother' : 'sibling'}," Caesar said. The theatre went quiet.`, arc };
  return null;
}
export function arcAnswer(g, v, q, angle) {
  const arc = q.arc;
  const o = arc.ids.map(id => g.tributes[id]).find(t => t && t.id !== v.id);
  const n = first(v);
  if (arc.kind === 'leftBehind') return {
    truth: `"${arc.home} is the only reason I'm alive," ${n} said. "Leave ${arc.homeGender === 'Male' ? 'him' : 'her'} out of this." It was a mistake, and ${n} knew it the moment it was said.`,
    numb: `${n} just nodded. ${n} couldn't trust ${v.gender === 'Female' ? 'herself' : v.gender === 'Male' ? 'himself' : 'themself'} to say the name on television.`,
    grief: `"I'm going home to ${arc.home}," ${n} said, and for a moment ${n} sounded like the person who had left.`,
  }[angle] || `"${arc.home} is waiting," ${n} said with a smile. "I made a promise." The audience sighed.`;
  if (!o) return '';
  if (o.alive) return angle === 'truth' ? `"We were never going to kill each other," ${n} said. "You should have known that." Caesar laughed a little too quickly.` : `"I couldn't have done it without ${first(o)}," ${n} said. ${first(o)} squeezed ${n}'s hand.`;
  return angle === 'truth' ? `"${first(o)} died because you were watching," ${n} said. "All of you." The broadcast cut to the anthem.` : angle === 'numb' ? `${n} didn't answer. ${n} looked at the screen where ${first(o)}'s face had been.` : `"${first(o)} should be here," ${n} said quietly. "I think about ${first(o)} every minute."`;
}

// The arc's ending, for the Victors' Village.
export function arcEnding(g, v) {
  const out = [];
  const marked = v.defiance > 0 || g.defiance;
  arcsOf(g, v).forEach(arc => {
    const o = arc.ids.map(id => g.tributes[id]).find(t => t && t.id !== v.id);
    if (arc.kind === 'leftBehind' && arc.canon && v.name === 'Haymitch Abernathy') out.push('Haymitch came home to Lenore Dove. He had kept his promise. The Capitol had not finished with him: within weeks his mother, his brother and Lenore Dove were all dead, and the cameras were there to film him at every funeral. That was the price of embarrassing the President. Haymitch started drinking that winter, and did not stop.');
    else if (arc.kind === 'leftBehind' && arc.sibling) out.push(`${first(v)} came home to Prim, and Prim never went hungry again.`);
    else if (arc.kind === 'leftBehind') out.push(marked
      ? `${first(v)} came home to ${arc.home}. A month later, ${arc.home} was dead: an accident, the Capitol said. ${first(v)} understood the message. Nobody embarrasses the President and gets to keep the people they love.`
      : `${first(v)} came home to ${arc.home}. They were married the next spring in the Victors' Village, and ${arc.home} learned not to ask about the nightmares.`);
    else if (arc.kind === 'lovers' && o?.alive) out.push(`${first(v)} and ${first(o)} were married in the Victors' Village. Some nights they still reach for each other in the dark, just to check.`);
    else if (arc.kind === 'lovers' && o) out.push(`${first(v)} never married. Every year on the anniversary of the Games, ${first(v)} walks out to the meadow where ${first(o)} used to wait.`);
    else if (arc.kind === 'protector' && o && !o.alive) out.push(arc.canon ? `Haymitch never forgave himself for Louella. He would not learn her name was used again until it was far too late to matter.` : `${first(v)} had promised to bring ${first(o)} home. ${first(v)} visits ${first(o)}'s family every week, and they never once blame ${first(v)}. That is somehow worse.`);
    else if (arc.kind === 'protector' && o?.alive) out.push(`${first(v)} kept the promise: ${first(o)} came home too.`);
    else if (arc.kind === 'siblings' && o && !o.alive) out.push(`${first(v)} came home alone. Their mother set one place too many at dinner for a year.`);
    else if (arc.kind === 'feud' && o && !o.alive) out.push(`${first(v)} outlived the feud with ${first(o)}. It didn't feel like winning.`);
  });
  return out;
}
