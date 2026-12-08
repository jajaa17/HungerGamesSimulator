// Presets with movie portraits. Every name, gender, district and portrait URL is editable
// on the setup screen. Tributes the books and films never name are labelled "(unnamed)".
import { DISTRICTS, CAREER_DISTRICTS } from './districts.js';

// t(name, district, gender, archetype, signature weapon, stat overrides)
const t = (name, district, gender, archetype, signature = null, stats = {}, extra = {}) => ({
  name, district, gender, archetype, signature, stats,
  career: CAREER_DISTRICTS.includes(district), portrait: '', ...extra,
});

const unnamed = (district, gender, n = '') =>
  `District ${district} ${gender === 'Male' ? 'Boy' : 'Girl'}${n ? ' ' + n : ''} (unnamed)`;

// Movie portraits from The Hunger Games Wiki (Fandom). Editable on the setup screen.
const W = path => `https://static.wikia.nocookie.net/thehungergames/images/${path}/revision/latest`;
const img = (tr, path) => ({ ...tr, portrait: path ? W(path) : '' });

const P74 = [
  img(t('Marvel', 1, 'Male', 'Fighter', 'spear', { combat: 8 }), '6/6d/MarvelNormal.png'),
  img(t('Glimmer', 1, 'Female', 'Fighter', 'bow', { combat: 6, charisma: 8 }), 'a/ab/Glimmer.jpeg'),
  img(t('Cato', 2, 'Male', 'Fighter', 'sword', { combat: 10, survival: 6 }), 'f/f5/CatoNormal.png'),
  img(t('Clove', 2, 'Female', 'Fighter', 'knives', { combat: 9, stealth: 6 }), 'b/b7/Tribute_D2_female.jpg'),
  img(t('Fila', 3, 'Male', 'Strategist', 'wire', { intellect: 9 }), '4/48/Tribute_D3_male.jpg'),
  img(t(unnamed(3, 'Female'), 3, 'Female', 'Forager'), '7/7e/District_3-Female.jpeg'),
  img(t('Bravura', 4, 'Male', 'Fighter', 'spear', { combat: 7 }), '6/60/D4_Male.jpeg'),
  img(t('Tippet', 4, 'Female', 'Fighter', 'trident', { combat: 7 }), 'f/fb/Marina_D4.jpeg'),
  img(t(unnamed(5, 'Male'), 5, 'Male', 'Forager'), '6/6f/D5_Male.jpeg'),
  img(t('Foxface', 5, 'Female', 'Shadow', null, { stealth: 10, intellect: 9 }), 'a/ad/Tribute_D5_Female_copy.jpg'),
  img(t('Jason', 6, 'Male', 'Forager'), 'e/ec/District_6_Male_%2874th_HG%29.jpg'),
  img(t(unnamed(6, 'Female'), 6, 'Female', 'Medic'), 'f/fe/D6_Female.jpeg'),
  img(t('Stele', 7, 'Male', 'Fighter', 'axe', { combat: 6 }), '5/52/D7_Male.jpeg'),
  img(t(unnamed(7, 'Female'), 7, 'Female', 'Trapper', 'axe'), '1/14/D7_Female.jpeg'),
  img(t(unnamed(8, 'Male'), 8, 'Male', 'Forager'), '4/40/District_8_Male.jpg'),
  img(t('Heddle', 8, 'Female', 'Charmer', null, { stealth: 3 }), 'f/f4/Tribute_D8_Female_copy.jpg'),
  img(t(unnamed(9, 'Male'), 9, 'Male', 'Forager'), '4/47/District_9_Male.jpg'),
  img(t(unnamed(9, 'Female'), 9, 'Female', 'Shadow'), 'c/cd/District_9_Female.jpg'),
  img(t('Drove', 10, 'Male', 'Forager', null, { stealth: 3, survival: 6 }), '0/0f/District_10_Male.jpg'),
  img(t(unnamed(10, 'Female'), 10, 'Female', 'Hunter'), 'f/fe/District_10_Female.jpg'),
  img(t('Thresh', 11, 'Male', 'Fighter', 'sickle', { combat: 9, survival: 8, stealth: 6 }), 'a/a2/ThreshNormal.png'),
  img(t('Rue', 11, 'Female', 'Shadow', 'slingshot', { stealth: 10, survival: 8, combat: 2 }), '7/7e/Rue_tribute_portrait.jpg'),
  img(t('Peeta Mellark', 12, 'Male', 'Charmer', 'knives', { combat: 6, stealth: 6, charisma: 10 }), '1/1e/PeetaCC.jpg'),
  img(t('Katniss Everdeen', 12, 'Female', 'Hunter', 'bow', { combat: 8, survival: 9, stealth: 8, charisma: 8 }), 'd/da/KatnissD13Portrait.jpg'),
];

const P75 = [
  img(t('Gloss', 1, 'Male', 'Fighter', 'sword', { combat: 9 }), '5/5d/Quarter_quell_gloss.jpg'),
  img(t('Cashmere', 1, 'Female', 'Fighter', 'knives', { combat: 8, charisma: 8 }), '9/92/Quarter_quell_cashmere.jpg'),
  img(t('Brutus', 2, 'Male', 'Fighter', 'spear', { combat: 10, survival: 6 }), 'f/fb/Quarter_quell_brutus.jpg'),
  img(t('Enobaria', 2, 'Female', 'Fighter', 'knives', { combat: 9 }), 'e/e7/Quarter_quell_enobaria.jpg'),
  img(t('Beetee', 3, 'Male', 'Strategist', 'wire', { intellect: 10, combat: 2 }), '5/51/BeeteeD13Portrait.jpg'),
  img(t('Wiress', 3, 'Female', 'Strategist', null, { intellect: 9, combat: 2 }), '3/33/Hunger-games-catching-fire-meet-652404-17-wiress.jpeg'),
  img(t('Finnick Odair', 4, 'Male', 'Fighter', 'trident', { combat: 9, charisma: 10, survival: 8 }), '1/15/FinnickD13Portrait.jpg'),
  img(t('Mags', 4, 'Female', 'Forager', null, { combat: 2, survival: 8, intellect: 8 }), '0/0b/Quarter_quell_mags.jpg'),
  img(t(unnamed(5, 'Male'), 5, 'Male', 'Fighter'), 'e/e9/D5MHGExhibition.png'),
  img(t(unnamed(5, 'Female'), 5, 'Female', 'Forager'), '1/1d/D5FHGExhibition.png'),
  img(t('District 6 Male Morphling (unnamed)', 6, 'Male', 'Shadow', null, { combat: 3 }), '0/00/JHixMorph.jpg'),
  img(t('District 6 Female Morphling (unnamed)', 6, 'Female', 'Medic', null, { combat: 2, charisma: 7 }), '8/88/FM.jpg'),
  img(t('Blight', 7, 'Male', 'Fighter', 'axe', { combat: 7 }), '6/64/Blight1.jpeg'),
  img(t('Johanna Mason', 7, 'Female', 'Fighter', 'axe', { combat: 9, stealth: 7, charisma: 7 }), 'b/b7/Johannamason_capitolprofile.jpg'),
  img(t('Woof', 8, 'Male', 'Forager', null, { combat: 2 }), 'e/ec/Woof.jpg'),
  img(t('Cecelia', 8, 'Female', 'Medic'), '7/74/Cecelia.jpeg'),
  img(t(unnamed(9, 'Male'), 9, 'Male', 'Fighter'), '6/64/Tributo_masculino_del_Distrito_9.png'),
  img(t(unnamed(9, 'Female'), 9, 'Female', 'Forager'), 'd/d8/TributeD9Female75th.jpg'),
  img(t(unnamed(10, 'Male'), 10, 'Male', 'Hunter'), '6/6f/D10MaleInterviews.png'),
  img(t(unnamed(10, 'Female'), 10, 'Female', 'Forager'), 'e/ed/D10FemaleInterviews.png'),
  img(t('Chaff', 11, 'Male', 'Fighter', 'machete', { combat: 6, charisma: 7 }), '2/23/Chaff_chariot.jpeg'),
  img(t('Seeder', 11, 'Female', 'Forager', null, { charisma: 6 }), '0/01/Seeder_flowers.jpeg'),
  img(t('Peeta Mellark', 12, 'Male', 'Charmer', 'knives', { combat: 6, charisma: 10 }), '1/1e/PeetaCC.jpg'),
  img(t('Katniss Everdeen', 12, 'Female', 'Hunter', 'bow', { combat: 8, survival: 9, stealth: 8, charisma: 8 }), 'd/da/KatnissD13Portrait.jpg'),
];

// The 50th Games (Second Quarter Quell): four tributes per district, all named in
// Sunrise on the Reaping. In this Quell District 5 trained with the Careers.
const c50 = (name, d, g, arch, sig, stats, path) => img({ ...t(name, d, g, arch, sig, stats), career: [1, 2, 4, 5].includes(d) }, path);
const P50 = [
  c50('Panache Barker', 1, 'Male', 'Fighter', 'sword', { combat: 9 }, 'b/be/PanacheSOTR.jpeg'),
  c50('Loupe', 1, 'Male', 'Fighter', 'axe', {}, '7/7f/Loupe.png'),
  c50('Silka Sharp', 1, 'Female', 'Fighter', 'axe', { combat: 9 }, '9/9e/SilkaSOTR.jpeg'),
  c50('Carat', 1, 'Female', 'Fighter', 'bow', {}, '4/4f/Carat_in_the_meeting_Caesar_room.jpeg'),
  c50('Alpheus', 2, 'Male', 'Fighter', 'sword', { combat: 8 }, '2/2a/Alpheus1.png'),
  c50('Janus', 2, 'Male', 'Fighter', 'mace', {}, '3/36/Janus.jpg'),
  c50('Camilla', 2, 'Female', 'Fighter', 'mace', {}, 'b/bd/Camilla.jpeg'),
  c50('Nona', 2, 'Female', 'Fighter', 'axe', {}, '6/6f/NonaParade.jpg'),
  c50('Ampert Latier', 3, 'Male', 'Strategist', 'wire', { intellect: 9 }, '2/22/AmpertSOTR.jpeg'),
  c50('Lect', 3, 'Male', 'Strategist', null, {}, '3/34/Lect1.png'),
  c50('Dio', 3, 'Female', 'Trapper', 'spear', {}, '8/8a/Dio.jpg'),
  c50('Coil', 3, 'Female', 'Strategist', 'wire', {}, 'c/cc/CoilTrainer.png'),
  c50('Angler', 4, 'Male', 'Fighter', 'bow', {}, 'b/bf/Angler.png'),
  c50('Urchin', 4, 'Male', 'Fighter', 'trident', {}, '7/74/Urchin.jpg'),
  c50('Barba', 4, 'Female', 'Fighter', 'spear', {}, '9/9b/BarbaVulcan.png'),
  c50('Maritte', 4, 'Female', 'Fighter', 'trident', { combat: 8 }, '2/27/Maritte1.png'),
  c50('Hychel', 5, 'Male', 'Fighter', null, {}, '0/0b/Hychel1.png'),
  c50('Fisser', 5, 'Male', 'Fighter', null, {}, '2/28/Fisser2.png'),
  c50('Anion', 5, 'Female', 'Fighter', null, {}, 'd/d1/AnionInterview.png'),
  c50('Potena', 5, 'Female', 'Fighter', null, {}, '4/40/PotenaReaper.jpg'),
  c50('Miles', 6, 'Male', 'Forager', null, {}, '5/51/Miles1.png'),
  c50('Atread', 6, 'Male', 'Shadow', null, {}, '2/2c/AtreadChariot.png'),
  c50('Wellie', 6, 'Female', 'Strategist', null, { intellect: 8, stealth: 8 }, '8/8c/Wellie.png'),
  c50('Velo', 6, 'Female', 'Forager', null, {}, 'd/d7/VeloParade.jpg'),
  c50('Bircher', 7, 'Male', 'Fighter', 'axe', {}, 'c/ce/Bircher1.png'),
  c50('Heartwood', 7, 'Male', 'Hunter', 'axe', {}, '5/56/Heartwood.png'),
  c50('Autumn', 7, 'Female', 'Hunter', 'knives', {}, '6/6a/AutumnInterview.png'),
  c50('Ringina', 7, 'Female', 'Fighter', 'axe', {}, '1/17/Ringina1.png'),
  c50('Wefton', 8, 'Male', 'Forager', null, {}, 'b/b3/WeftonCapitol.jpeg'),
  c50('Ripman', 8, 'Male', 'Fighter', null, {}, 'a/ae/Ripman.png'),
  c50('Notion', 8, 'Female', 'Medic', null, {}, '5/54/NotionReaper.png'),
  c50('Alawna', 8, 'Female', 'Shadow', null, {}, 'b/b6/Alawna.png'),
  c50('Clayton', 9, 'Male', 'Fighter', null, {}, 'd/d7/Clayton1.png'),
  c50('Ryan', 9, 'Male', 'Forager', null, {}, '1/1c/Ryan1.png'),
  c50('Midge', 9, 'Female', 'Shadow', null, {}, 'd/d5/Midge.png'),
  c50('Kerna', 9, 'Female', 'Forager', null, {}, '3/37/Kerna2.png'),
  c50('Buck', 10, 'Male', 'Fighter', null, { combat: 7 }, '7/7e/BuckSOTR.png'),
  c50('Stamp', 10, 'Male', 'Hunter', null, {}, '9/98/Stamp.png'),
  c50('Lannie', 10, 'Female', 'Forager', null, {}, 'd/d4/LannieInterview.png'),
  c50('Peeler', 10, 'Female', 'Medic', null, {}, '7/79/PeelerInterview.png'),
  c50('Hull', 11, 'Male', 'Fighter', 'sickle', { combat: 7 }, '0/0b/Hull1.png'),
  c50('Tile', 11, 'Male', 'Forager', null, {}, 'd/dc/Tile2.png'),
  c50('Chicory', 11, 'Female', 'Forager', null, {}, '7/71/ChicoryReaper.jpg'),
  c50('Blossom', 11, 'Female', 'Shadow', null, {}, '4/42/BlossomParade.jpg'),
  c50('Haymitch Abernathy', 12, 'Male', 'Strategist', 'knives', { combat: 6, intellect: 9, survival: 7, charisma: 7 }, '8/88/HaymitchSOTR.jpeg'),
  c50('Wyatt Callow', 12, 'Male', 'Strategist', null, { intellect: 8 }, '1/16/WyattFB.png'),
  c50('Maysilee Donner', 12, 'Female', 'Strategist', 'blowgun', { intellect: 8, stealth: 7 }, 'f/f1/Maysilee_Donner_SOTR.jpg'),
  c50('Louella McCoy', 12, 'Female', 'Forager', null, { combat: 2 }, '6/6c/LouellaTrailer.jpeg'),
];

// The 67th Hunger Games: Brainrot Edition (joke preset). Portraits: the Steal a Brainrot wiki (Fandom)
// for the Italian-brainrot creatures, Know Your Meme for the two creators. All editable.
const SB = path => `https://static.wikia.nocookie.net/stealabr/images/${path}/revision/latest`;
const br = (name, district, gender, archetype, signature, stats, path) => ({ ...t(name, district, gender, archetype, signature, stats), portrait: path.startsWith('http') ? path : SB(path) });
const PBRAINROT = [
  br('Cappuccino Assassino', 1, 'Male', 'Shadow', 'sword', { combat: 7, stealth: 8 }, '4/4e/Cappuccino_Assassino.png'),
  br('Ballerina Cappuccina', 1, 'Female', 'Charmer', 'knives', { combat: 6, charisma: 10, stealth: 7 }, '6/6c/Ballerina_Cappuccina.png'),
  br('Bombardiro Crocodilo', 2, 'Male', 'Fighter', 'mace', { combat: 10, survival: 7 }, '8/88/Bombardiro_Crocodilo.png'),
  br('Espresso Signora', 2, 'Female', 'Fighter', 'knives', { combat: 8, intellect: 7 }, '4/48/Espresso_Signora.png'),
  br('Lirilì Larilà', 3, 'Male', 'Strategist', 'wire', { intellect: 10, survival: 8 }, '0/0f/Liril%C3%AC_Laril%C3%A0.png'),
  br('Graipuss Medussi', 3, 'Female', 'Trapper', null, { intellect: 7, stealth: 7 }, '5/55/Graipuss_Medussi.png'),
  br('Tralalero Tralala', 4, 'Male', 'Fighter', 'trident', { combat: 8, survival: 7 }, '9/9b/Tralalero_Tralala.png'),
  br('Tralalita Tralala', 4, 'Female', 'Fighter', 'spear', { combat: 8, stealth: 7 }, 'f/f7/Default_Tralalita_Tralala.png'),
  br('Frigo Camelo', 5, 'Male', 'Medic', null, { survival: 9 }, 'f/ff/Frigo_Camelo.png'),
  br('Bananita Dolphinita', 5, 'Female', 'Forager', null, { survival: 7, charisma: 7 }, 'e/e4/Bananita_Dolphinita.png'),
  br('Bombombini Gusini', 6, 'Male', 'Hunter', 'slingshot', { combat: 6, stealth: 6 }, 'e/e0/Bombombini_Gusini.png'),
  br('Fluriflura', 6, 'Female', 'Forager', null, {}, '7/77/Fluriflura.png'),
  br('Brr Brr Patapim', 7, 'Male', 'Hunter', 'axe', { combat: 7, stealth: 8, survival: 8 }, '6/6d/Lil_wayne.png'),
  br('Boneca Ambalabu', 7, 'Female', 'Trapper', null, { stealth: 7 }, '9/9c/Boneca_Ambalabu.png'),
  br('Joe Bartolozzi', 8, 'Male', 'Charmer', null, { charisma: 9, combat: 6, survival: 6 }, 'https://i.kym-cdn.com/entries/icons/original/000/041/287/joebartolozziheader1.jpg'),
  br('Trulimero Trulicina', 8, 'Female', 'Shadow', null, { stealth: 8 }, 'd/d3/Trulimero_Trulicina.png'),
  br('Chimpanzini Bananini', 9, 'Male', 'Forager', null, { stealth: 7, survival: 7 }, '0/0b/Default_Chimpanzini_Bananini.png'),
  br('Strawberrelli Flamingelli', 9, 'Female', 'Charmer', null, { charisma: 8 }, '2/21/Strawberrelli_Flamingelli.png'),
  br('Odin Din Din Dun', 10, 'Male', 'Fighter', 'club', { combat: 8 }, 'c/c5/Odin_Din_Din_Dun.png'),
  br('La Vacca Saturno Saturnita', 10, 'Female', 'Medic', null, { survival: 8 }, 'e/ec/La_Vacca_Saturno_Saturnita.png'),
  br('CaseOh', 11, 'Male', 'Strategist', null, { charisma: 10, intellect: 7, survival: 6 }, 'https://i.kym-cdn.com/entries/icons/original/000/047/096/caseoh_cover.jpg'),
  br('Pipi Kiwi', 11, 'Female', 'Shadow', null, { stealth: 8 }, '9/92/Pipi_Kiwi.png'),
  br('Tung Tung Tung Sahur', 12, 'Male', 'Hunter', 'club', { combat: 9, stealth: 9, survival: 8, charisma: 9 }, 'e/e3/Tung_Tung_Tung_Sahur.png'),
  br('Ta Ta Ta Ta Sahur', 12, 'Male', 'Medic', null, { survival: 7, intellect: 7 }, 'e/e2/Ta_Ta_Ta_Ta_Sahur.png'),
];

export const PRESETS = {
  '74th': {
    id: '74th', title: 'The 74th Hunger Games', gameNumber: 74, arena: '74th',
    blurb: '24 tributes. Forest, lake and the Cornucopia. Katniss and Peeta from District 12.',
    tributes: P74,
    bonds: [
      { names: ['Katniss Everdeen', 'Rue'], chance: 0.75 },
      { names: ['Katniss Everdeen', 'Peeta Mellark'], chance: 0.45, after: 3 },
    ],
    ruleChange: true,
    escort: 'Effie Trinket', headGamemaker: 'Seneca Crane',
    mentors: { 1: ['Gloss', 'Cashmere'], 2: ['Brutus', 'Enobaria'], 3: ['Beetee', 'Wiress'], 4: ['Finnick Odair', 'Mags'], 7: ['Johanna Mason', 'Blight'], 8: ['Woof', 'Cecelia'], 11: ['Chaff', 'Seeder'], 12: ['Haymitch Abernathy'] },
  },
  '75th': {
    id: '75th', title: 'The 75th Hunger Games (Third Quarter Quell)', gameNumber: 75, arena: '75th',
    blurb: '24 past Victors reaped again. The clock arena and its hourly horrors.',
    tributes: P75,
    bonds: [
      { names: ['Katniss Everdeen', 'Peeta Mellark', 'Finnick Odair', 'Mags'], chance: 0.85 },
      { names: ['Johanna Mason', 'Beetee', 'Wiress'], chance: 0.7 },
      { names: ['Gloss', 'Cashmere', 'Brutus', 'Enobaria'], chance: 1 },
    ],
    escort: 'Effie Trinket', headGamemaker: 'Plutarch Heavensbee',
    mentors: { 12: ['Haymitch Abernathy'], 4: ['Annie Cresta'] },
    victorsReaped: true,
  },
  '50th': {
    id: '50th', title: 'The 50th Hunger Games (Second Quarter Quell)', gameNumber: 50, arena: '50th',
    blurb: 'Double the tributes: 48 children, four per district, in a beautiful arena where everything is poison.',
    tributes: P50,
    bonds: [{ names: ['Haymitch Abernathy', 'Maysilee Donner'], chance: 0.6, after: 2 }],
    escort: 'Drusilla Sickle',
    // Sunrise on the Reaping: District 12 has no living victors, so Mags and Wiress mentor its four tributes.
    mentors: { 3: ['Beetee'], 12: ['Mags', 'Wiress'] }, borrowedMentors: { 12: 'District 12 had no living victors, so Mags of District 4 and Wiress of District 3 were sent to mentor its tributes.' },
    careerDistricts: [1, 2, 4, 5],
  },
  brainrot: {
    id: 'brainrot', title: 'The 67th Hunger Games: Brainrot Edition', gameNumber: 67, arena: 'brainrot',
    blurb: 'A joke Games. 24 Italian-brainrot memes and two internet legends. Triple T rides for District 12.',
    tributes: PBRAINROT,
    bonds: [
      { names: ['Ballerina Cappuccina', 'Cappuccino Assassino'], chance: 0.9 },
      { names: ['Tralalero Tralala', 'Tralalita Tralala'], chance: 0.8 },
      { names: ['Tung Tung Tung Sahur', 'Ta Ta Ta Ta Sahur'], chance: 0.9 },
      { names: ['CaseOh', 'Joe Bartolozzi'], chance: 0.55, after: 2 },
    ],
    escort: 'Effie Trinket', headGamemaker: 'Seneca Crane',
    joke: true,
  },
  custom: {
    id: 'custom', title: 'Custom Games', gameNumber: 76, arena: 'future',
    blurb: 'Start from 24 blank slots in a brand-new arena with new mutts. Rename, re-district and re-gender everyone.',
    tributes: Array.from({ length: 24 }, (_, i) => {
      const d = Math.floor(i / 2) + 1; const g = i % 2 === 0 ? 'Male' : 'Female';
      return t(`Tribute ${i + 1}`, d, g, CAREER_DISTRICTS.includes(d) ? 'Fighter' : ['Hunter', 'Forager', 'Trapper', 'Medic', 'Strategist', 'Charmer', 'Shadow'][i % 7]);
    }),
    bonds: [],
  },
};

export const districtColor = d => DISTRICTS[d]?.color || '#999';
