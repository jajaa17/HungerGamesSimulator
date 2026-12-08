// The war that ends the Chronicle: what each district did when Panem rose, the fall of
// the Capitol, the President's execution, and the end of Alma Coin.
// Built once when the rebellion starts (c.war) so every reread tells the same story.

const pick = (r, a) => a[Math.floor(r() * a.length)];
const nm = v => v.name.replace(/ \(unnamed\)$/, '');
const first = v => nm(v).split(' ')[0];

// A small seeded rng so an old save without c.war rebuilds the same war every time.
function rngFor(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = s => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);

// Each district's part. {v} is a past victor of that district, if the timeline has one.
const ROLES = {
  1: { icon: '💎', role: 'The last loyalists', lines: [
    'District 1 had always been the Capitol\'s favourite. It held out longest, its Peacekeepers dug in behind jewelled gates, until its own workers opened the gates from inside.',
    'District 1 stayed loyal until the very end. When it finally turned, it turned fast: the gem cutters walked off the line and the Capitol lost its last friend.'],
    victor: '{v} surprised everyone by broadcasting a single sentence to the district: "They were never our friends."' },
  2: { icon: '⛰', role: 'The Nut', lines: [
    'District 2 was the Capitol\'s fortress: the Peacekeepers\' training grounds and the weapons stores of the Nut, carved deep into the mountain. The rebels could not take it, so they brought the mountain down on it.',
    'The siege of the Nut lasted weeks. In the end the rebels set off avalanches over every exit and offered the people inside one way out: a single train, and surrender.'],
    alt: 'Inside the Nut, the quarry workers mutinied before the bombs ever fell. District 2 surrendered without the avalanche, and thousands of people walked out alive.',
    victor: '{v}, who had trained Careers for years, stood on the train platform and talked the last Peacekeepers into laying down their guns.' },
  3: { icon: '📡', role: 'The broadcasts', lines: [
    'District 3 seized the Capitol\'s airwaves. Every screen in Panem, even the ones in the President\'s mansion, began showing the Mockingjay instead of the anthem.',
    'District 3\'s engineers shut down force fields, jammed hovercraft and cut the Capitol\'s cameras one district at a time.'],
    victor: '{v} wired the propos into every television in the Capitol, so the people who had cheered the Games had to watch what the Games had cost.' },
  4: { icon: '🌊', role: 'The sea', lines: [
    'District 4 took the coast. Fishing boats became a fleet, and nothing reached the Capitol by water again.',
    'The fishers of District 4 sank the Capitol\'s supply barges in the harbour and fed the rebel army from their nets.'],
    victor: '{v} led the boats out at night, the way only a victor from District 4 could, and came back with three Capitol ships.' },
  5: { icon: '⚡', role: 'The power', lines: [
    'District 5 seized the dam and the power plant, and for the first time in seventy years the lights went out in the Capitol.',
    'When District 5 rose, the Capitol went dark. Its fountains stopped. Its fridges warmed. Its people learned what a district winter felt like.'],
    victor: '{v} threw the master switch with the whole district watching.' },
  6: { icon: '🚆', role: 'The trains', lines: [
    'District 6 stopped the trains. No more tributes travelled to the Capitol, and no more Peacekeepers travelled out of it.',
    'District 6 stole the hovercraft. The Capitol\'s own fleet carried the rebel army to its doorstep.'],
    victor: '{v} drove the first rebel train into the Capitol station personally.' },
  7: { icon: '🌲', role: 'The forests', lines: [
    'District 7 fought from the trees. Supply trains crossing the forest simply never arrived on the other side.',
    'The lumberjacks of District 7 felled whole hillsides across the railway lines, and their axes did the rest.'],
    victor: '{v} was the first victor to say it on camera: "Every one of you in the Capitol, we\'re coming."' },
  8: { icon: '🧵', role: 'The factories', lines: [
    'District 8 sewed the rebels\' uniforms. When the Capitol bombed its hospital full of wounded, the footage went to every district, and every district rose.',
    'District 8 held its factories for three days against the Peacekeepers. The textile workers made the banners with the mockingjay on them.'],
    victor: '{v} stood in the ruins of the bombed hospital and said, "If we burn, you burn with us." The propo was everywhere by morning.' },
  9: { icon: '🌾', role: 'The grain', lines: [
    'District 9 kept its grain. The Capitol\'s bakeries went empty for the first time in living memory.',
    'District 9 burned the silos that fed the Peacekeepers and opened the rest to the hungry.'],
    victor: '{v} handed out bread from the Capitol\'s own stores, and nobody stopped {v}.' },
  10: { icon: '🐄', role: 'The herds', lines: [
    'District 10 drove the herds into the hills and fed the rebel army for a whole winter.',
    'District 10 rose quietly and fed everyone who did not fight for the Capitol.'],
    victor: '{v} hid wounded rebels in the cattle trains and smuggled them out under the Peacekeepers\' noses.' },
  11: { icon: '🍎', role: 'The first spark', lines: [
    'District 11 rose first. They had never forgotten their dead children, and the orchards had more people in them than Peacekeepers.',
    'District 11 overran the Peacekeepers\' barracks in a single night. The orchards had always had more workers than guards.'],
    victor: '{v} raised three fingers in the square, and an entire district raised them back.' },
  12: { icon: '🔥', role: 'The Mockingjay\'s ashes', lines: [
    'The Capitol firebombed District 12 to punish it. Most of the Seam burned. The survivors fled into the woods and the war followed them out.',
    'District 12, the smallest district, had the biggest grudge. The miners blew the mines shut with the Peacekeepers inside.'],
    victor: '{v} walked through the ashes of District 12 on camera, and every district understood what the Capitol would do to them too.' },
  13: { icon: '☢', role: 'The underground', lines: [
    'District 13 had been dragged into the Games, but it had never forgotten how to fight. Its old soldiers led the march out of the bunkers.',
    'District 13 knew the Capitol\'s weapons better than anyone. Its engineers turned the Capitol\'s missiles back on their own silos.'],
    victor: '{v}, reaped from District 13 and returned a victor, led the bunker soldiers into the light.' },
};

export function buildWar(c) {
  const mj = c.mockingjays?.length ? c.mockingjays : [{ name: 'The Mockingjay', district: 12 }];
  const year = c.events.find(e => e.kind === 'rebellion')?.year ?? c.year;
  const r = rngFor(hash(`${c.started}|${year}|${mj.map(v => v.name).join()}`));
  const n13 = c.district13From && year >= c.district13From;
  const districts = Array.from({ length: n13 ? 13 : 12 }, (_, i) => i + 1);
  const victors = (c.history || []).flatMap(h => h.victors || []);
  const mjD = mj[0].district;
  const pres = c.president || 'Coriolanus Snow';
  const isSnow = pres === 'Coriolanus Snow';
  const presLast = pres.split(' ').slice(-1)[0];
  const mjNames = mj.map(nm).join(' and ');
  const MJ = first(mj[0]);

  // Who rose first: the Mockingjay's district, or District 11 the way it always is.
  const firstD = r() < 0.5 ? mjD : pick(r, [11, 8, mjD]);
  const order = [firstD, ...districts.filter(d => d !== firstD && d !== 1 && d !== 2).sort(() => r() - 0.5), 2, 1].filter((d, i, a) => a.indexOf(d) === i && districts.includes(d));
  const nutSaved = r() < 0.3;
  const districtsOut = order.map(d => {
    const R = ROLES[d];
    const v = victors.filter(x => x.district === d && !mj.some(m => m.name === x.name));
    const vic = v.length && r() < 0.55 ? v[Math.floor(r() * v.length)] : null;
    let text = d === 2 && nutSaved ? R.alt : pick(r, R.lines);
    if (d === firstD) text = `District ${d} rose first. ` + text;
    if (d === mjD) text += ` It was the Mockingjay's home, and it fought like it.`;
    if (vic) text += ' ' + R.victor.replace(/\{v\}/g, nm(vic));
    return { district: d, icon: R.icon, role: R.role, text, victor: vic ? nm(vic) : null };
  });

  const coin = 'Alma Coin';
  const coinIntro = n13
    ? `${coin} had run District 13's underground since the Capitol cracked its bunkers open. By the end of the war she called herself President of the rebellion, and nobody remembered voting for her.`
    : `${coin}, President of District 13, had waited seventy years in her bunker for this war. She gave the rebels weapons, hovercraft and orders, and expected to be thanked with Panem.`;

  const capitol = [
    `The rebel army reached the Capitol in the spring. ${presLast} turned the city into an arena: streets mined with pods, gas, mutts and meat grinders, the same toys the Gamemakers had used on children for decades.`,
    pick(r, [
      `${mjNames} went in with a squad of soldiers and victors, street by street. Not all of them came out.`,
      `The Capitol's citizens fled toward the President's mansion and were turned away at the gates. ${presLast} let his own people freeze on the doorstep.`,
    ]),
    r() < 0.6
      ? `At the mansion gates, a hovercraft bearing the Capitol seal dropped silver parachutes onto a crowd of Capitol children. They exploded. When the rebel medics rushed in, the second wave went off. Everyone blamed ${presLast}. ${MJ} would learn, later, who had really given the order.`
      : `The last defenders surrendered at the mansion gates. ${presLast} was found in his greenhouse among the roses, waiting, as if he had expected guests.`,
  ];

  const pardoned = r() < 0.5;
  const execution = isSnow ? [
    `${coin} gave ${MJ} the honour of executing President Snow. One arrow, in the City Circle, in front of the cameras, the same square where the chariots once paraded the tributes to their deaths.`,
    `The night before, Snow told ${MJ} the truth in his rose garden: the parachutes had not been his. "I would have no qualms about killing them," he said, "but I don't believe in waste." ${MJ} had been fooled by ${coin}. So, in the end, had he.`,
    `${coin} proposed one last Hunger Games, with the children of the Capitol's most powerful families as tributes. The victors voted. ${MJ} voted yes, and waited.`,
    `On the morning of the execution, ${MJ} raised the bow, aimed at Snow, then turned and shot ${coin} through the heart from the balcony. She was dead before she reached the ground.`,
    pick(r, [
      'Snow laughed. He laughed until he choked on his own blood, and the crowd surged forward. When the Peacekeepers reached him, he was already dead.',
      'Snow was still laughing when the crowd broke through the guards. Nobody ever agreed on who killed him. It didn\'t matter.',
    ]),
  ] : [
    `${coin} gave ${MJ} the honour of executing President ${pres}, Snow's heir. One arrow, in the City Circle, in front of the cameras.`,
    `Coriolanus Snow was already dead, but his roses were still in the mansion. ${MJ} found a note among them in Snow's handwriting, kept by his successor for years: proof that ${coin} had been working with the Capitol long before the war.`,
    `${coin} proposed one last Hunger Games, with the children of the Capitol as tributes. The victors voted. ${MJ} voted yes, and waited.`,
    `On the morning of the execution, ${MJ} aimed at ${pres}, then turned and shot ${coin} from the balcony. The crowd went silent, then roared.`,
    `${pres} died the same day, ${pick(r, ['torn apart by the crowd before the guards could reach the stage', 'by a firing squad of District soldiers, the way Snow\'s Peacekeepers had killed so many'])}.`,
  ];

  const after = [
    `${MJ} was put on trial for the murder of ${coin}. ${pardoned ? 'Dr. Aurelius pleaded insanity, the court agreed, and the Mockingjay was sent home' : 'The new government quietly declared the Mockingjay unfit to stand trial and sent ' + (mj[0].gender === 'Male' ? 'him' : mj[0].gender === 'Female' ? 'her' : 'them') + ' home'} to District ${mjD}.`,
    pick(r, [
      'Commander Paylor of District 8 was elected President of Panem. The first thing she signed abolished the reaping.',
      'Commander Paylor of District 8 won the first real election in Panem\'s history. The Hunger Games were outlawed, and the arenas were turned into memorials.',
    ]),
    'There would be no more Games. The Victors\' Villages filled with families, then with children who had never heard their names called on reaping day.',
  ];

  return { year, districts: districtsOut, capitol, coinIntro, execution, after };
}
