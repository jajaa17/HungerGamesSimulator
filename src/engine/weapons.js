// Weapons: power bonus, whether they work at range, and narration pools.
// {A} = wielder, {B} = target.
export const WEAPONS = {
  none: {
    name: 'bare hands', power: 0, ranged: false,
    attack: ['{A} came at {B} with nothing but [fists|a jagged rock|a heavy branch] and fury.', '{A} lunged at {B}, unarmed and desperate.'],
    kill: ['{A} brought a rock down on {B} again and again until {B.he} stopped moving.', '{A} wrestled {B} into the [stream|mud|reeds] and held {B.him} under until the struggling ended.', '{A} strangled {B} with {A.his} bare hands, sobbing the whole time.'],
    wound: ['{A} landed a brutal blow to {B}\'s ribs before {B.he} tore free.', '{A} broke {B}\'s nose with a wild punch.'],
    memoir: ['beaten to death', 'strangled', 'drowned in a struggle'],
  },
  sword: {
    name: 'sword', power: 4, ranged: false,
    attack: ['{A} advanced on {B}, sword [low and steady|raised high|already slick with blood].', '{A} swung {A.his} sword in a wide, practiced arc toward {B}.'],
    kill: ['{A}\'s blade found the gap under {B}\'s arm, and {B} folded around it.', '{A} cut {B} down with two clean strokes, the way {A.he} had drilled a thousand times at the training centre.', '{A} ran {B} through and held {B.him} there until {B.his} eyes went glassy.'],
    wound: ['{A}\'s sword opened a long gash across {B}\'s thigh.', '{A} sliced {B}\'s forearm to the bone before {B.he} scrambled away.'],
    memoir: ['cut down with a sword', 'run through with a sword'],
  },
  knives: {
    name: 'throwing knives', power: 4, ranged: true,
    attack: ['{A} flicked a knife from {A.his} jacket and took aim at {B}.', 'A silver blur left {A}\'s hand in {B}\'s direction.'],
    kill: ['{A}\'s knife buried itself in {B}\'s throat before {B.he} could cry out.', '{A} pinned {B} to a tree with one knife and finished {B.him} with a second.', '{A} threw twice; the second knife caught {B} square in the back as {B.he} ran.'],
    wound: ['A knife from {A} sank into {B}\'s shoulder.', '{A}\'s knife grazed {B}\'s temple, leaving a ribbon of blood.'],
    memoir: ['killed by a thrown knife', 'knifed'],
  },
  spear: {
    name: 'spear', power: 4, ranged: true,
    attack: ['{A} hefted a spear and tracked {B} through the [trees|tall grass|rubble].', '{A} cocked {A.his} arm back, spear balanced, eyes on {B}.'],
    kill: ['{A}\'s spear took {B} through the chest and lifted {B.him} off {B.his} feet.', '{A} pinned {B} to the ground with a spear and walked away without looking back.', '{A}\'s throw was perfect; {B} died with the shaft still quivering.'],
    wound: ['{A}\'s spear tore through {B}\'s side but missed anything vital.', 'The spear clipped {B}\'s calf, and {B.he} limped off bleeding.'],
    memoir: ['speared', 'impaled by a spear'],
  },
  bow: {
    name: 'bow and arrows', power: 4, ranged: true,
    attack: ['{A} nocked an arrow, drew to {A.his} cheek and held {B} in {A.his} sights.', 'From the branches, {A} let an arrow fly at {B}.'],
    kill: ['{A}\'s arrow went clean through {B}\'s neck.', '{A} put an arrow through {B}\'s heart at forty yards.', 'Two arrows from {A} came so quickly {B} never knew where the first had come from.'],
    wound: ['{A}\'s arrow lodged in {B}\'s shoulder; {B.he} snapped the shaft and fled.', 'An arrow from {A} grazed {B}\'s ribs.'],
    memoir: ['shot with an arrow', 'brought down by an arrow'],
  },
  trident: {
    name: 'trident', power: 5, ranged: true,
    attack: ['{A} spun the trident once, a fisherman\'s flourish, and came for {B}.', '{A} waded in with a trident and a smile that never touched {A.his} eyes.'],
    kill: ['{A}\'s trident caught {B} in the gut; three prongs, no mercy.', '{A} netted {B} in a tangle of vines and drove the trident home.', '{A} hurled the trident and {B} went down with all three prongs in {B.his} chest.'],
    wound: ['One prong of {A}\'s trident raked across {B}\'s back.', '{A}\'s trident caught {B}\'s leg and tore free.'],
    memoir: ['speared on a trident'],
  },
  axe: {
    name: 'axe', power: 4, ranged: true,
    attack: ['{A} came out of the trees with an axe and a war-cry.', '{A} flipped {A.his} axe once, testing the weight, and turned on {B}.'],
    kill: ['{A}\'s axe split {B}\'s skull with a sound everyone nearby would remember.', '{A} threw the axe end over end; it took {B} in the back.', '{A} hacked {B} down in three furious swings.'],
    wound: ['{A}\'s axe bit into {B}\'s arm.', 'The flat of {A}\'s axe cracked {B}\'s collarbone.'],
    memoir: ['cut down with an axe', 'killed with an axe'],
  },
  mace: {
    name: 'spiked mace', power: 4, ranged: false,
    attack: ['{A} swung a spiked mace in slow, heavy loops as {A.he} closed on {B}.'],
    kill: ['{A}\'s mace crushed {B}\'s skull.', '{A} smashed {B} to the ground and did not stop until the cannon would be certain.'],
    wound: ['{A}\'s mace shattered {B}\'s wrist.', 'A glancing blow from {A}\'s mace left {B} dazed and bloody.'],
    memoir: ['bludgeoned with a mace'],
  },
  machete: {
    name: 'machete', power: 3, ranged: false,
    attack: ['{A} hacked through the undergrowth toward {B}, machete flashing.'],
    kill: ['{A}\'s machete opened {B}\'s throat.', '{A} cut {B} down in the [vines|ferns|shallows].'],
    wound: ['{A}\'s machete slashed {B}\'s shoulder.'],
    memoir: ['hacked down with a machete'],
  },
  sickle: {
    name: 'sickle', power: 3, ranged: false,
    attack: ['{A} came at {B} with a harvest sickle, the kind used in the orchards back home.'],
    kill: ['{A} hooked the sickle behind {B}\'s neck and pulled.', '{A}\'s sickle opened {B} from hip to ribs.'],
    wound: ['{A}\'s sickle caught {B}\'s leg.'],
    memoir: ['cut down with a sickle'],
  },
  blowgun: {
    name: 'blowgun and darts', power: 3, ranged: true,
    attack: ['{A} raised a blowgun to {A.his} lips from behind cover, aiming at {B}.'],
    kill: ['{A}\'s dart, tipped in poison, found {B}\'s neck; {B} was dead within a minute.', 'Three darts from {A} hit {B}, and the poison did the rest.'],
    wound: ['A dart from {A} stung {B}\'s arm, leaving {B.him} feverish and weak.'],
    memoir: ['poisoned by a dart'],
  },
  wire: {
    name: 'coil of wire', power: 2, ranged: false,
    attack: ['{A} strung a coil of wire across {B}\'s path and waited.'],
    kill: ['{A}\'s tripwire snapped tight around {B}\'s throat.', '{A} rigged the wire to a live current; {B} touched it and convulsed.'],
    wound: ['{A}\'s wire snare sliced {B}\'s ankle.'],
    memoir: ['caught in a wire trap'],
  },
  club: {
    name: 'club', power: 2, ranged: false,
    attack: ['{A} gripped a heavy club and charged {B}.'],
    kill: ['{A} clubbed {B} to death.', '{A}\'s club caught {B} behind the ear; {B} never got up.'],
    wound: ['{A}\'s club cracked {B}\'s ribs.'],
    memoir: ['clubbed to death'],
  },
  slingshot: {
    name: 'slingshot', power: 1, ranged: true,
    attack: ['{A} loaded a stone into {A.his} slingshot and aimed at {B}.'],
    kill: ['{A}\'s stone struck {B}\'s temple, and {B} dropped without a sound.'],
    wound: ['{A}\'s slingshot stone split {B}\'s brow open.'],
    memoir: ['killed by a slingshot stone'],
  },
};

export const LOOT_WEAPONS = ['sword', 'knives', 'spear', 'bow', 'trident', 'axe', 'mace', 'machete', 'sickle', 'blowgun', 'club', 'slingshot', 'wire'];

export const SUPPLIES = {
  food: ['a sleeve of crackers', 'dried beef strips', 'a bag of dried apricots', 'a loaf of district bread', 'a tin of lamb stew'],
  water: ['a half-full water bottle', 'a two-litre jug of water', 'iodine and an empty canteen'],
  medicine: ['burn ointment', 'a pot of healing salve', 'antibiotics', 'a roll of bandages'],
  gear: ['a sleeping bag', 'night-vision glasses', 'a coil of rope', 'a plastic sheet', 'a box of matches'],
};
