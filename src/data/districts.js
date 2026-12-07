// District reference data used for flavour text, colours and the chariot parade.
export const DISTRICTS = {
  1: { name: 'District 1', industry: 'Luxury', color: '#e8c872', career: true,
       costume: ['glittering in head-to-toe jewels', 'dusted in crushed diamonds', 'draped in pearl-white silk and gemstones'] },
  2: { name: 'District 2', industry: 'Masonry & Peacekeepers', color: '#b0b7c3', career: true,
       costume: ['in gilded Roman armour with plumed helmets', 'in carved-stone breastplates', 'in silver gladiator gear'] },
  3: { name: 'District 3', industry: 'Technology', color: '#5fb3d4', career: false,
       costume: ['wrapped in blinking circuitry', 'in suits lined with glowing wires', 'crowned with flickering bulbs'] },
  4: { name: 'District 4', industry: 'Fishing', color: '#2fa59a', career: true,
       costume: ['in shimmering sea-green nets', 'barely clothed in golden fishing net', 'in scaled, mermaid-sheen bodysuits'] },
  5: { name: 'District 5', industry: 'Power', color: '#f2d43b', career: false,
       costume: ['crackling with faux lightning', 'in turbine-blade capes', 'in suits that hum like a generator'] },
  6: { name: 'District 6', industry: 'Transportation', color: '#9a8fbf', career: false,
       costume: ['in chrome train-car armour', 'with hovercraft fins on their shoulders', 'in grey, slightly dazed travel coats'] },
  7: { name: 'District 7', industry: 'Lumber', color: '#5c9e4a', career: false,
       costume: ['dressed as trees, again', 'in bark and leaves', 'crowned with pine boughs'] },
  8: { name: 'District 8', industry: 'Textiles', color: '#d98bb3', career: false,
       costume: ['in patchwork quilts', 'in bolts of neon fabric', 'in Capitol-cut textile ruffles'] },
  9: { name: 'District 9', industry: 'Grain', color: '#d9b45a', career: false,
       costume: ['in wheat-sheaf gowns', 'dusted in golden chaff', 'in harvest-gold robes'] },
  10: { name: 'District 10', industry: 'Livestock', color: '#a86b45', career: false,
        costume: ['in cowboy hats and hide', 'as cattle, horns and all', 'in leather and rope'] },
  11: { name: 'District 11', industry: 'Agriculture', color: '#7cbf6b', career: false,
        costume: ['as orchard trees heavy with fruit', 'in vine-woven tunics', 'garlanded with apples'] },
  12: { name: 'District 12', industry: 'Coal Mining', color: '#e2552c', career: false,
        costume: ['in coal-miner headlamps', 'dusted in coal black', 'in black unitards with synthetic flames'] },
  // Only in the Chronicle: after the failed rebellion of the 75th, the Capitol takes District 13 back.
  13: { name: 'District 13', industry: 'Graphite & Nuclear', color: '#8fa0b3', career: false,
        costume: ['in grey bunker uniforms stamped with the Capitol seal', 'in silver radiation suits, faces bare', 'in ash-grey jumpsuits, the Capitol\'s newest prize'] },
};
export const DISTRICT_IDS = Object.keys(DISTRICTS).map(Number);

export const CAREER_DISTRICTS = [1, 2, 4];

export const ARCHETYPES = {
  Fighter:    { label: 'Fighter',    stats: { combat: 8, stealth: 4, survival: 5, intellect: 4, charisma: 5 } },
  Hunter:     { label: 'Hunter',     stats: { combat: 6, stealth: 7, survival: 8, intellect: 5, charisma: 5 } },
  Forager:    { label: 'Forager',    stats: { combat: 3, stealth: 7, survival: 9, intellect: 6, charisma: 4 } },
  Trapper:    { label: 'Trapper',    stats: { combat: 4, stealth: 7, survival: 7, intellect: 7, charisma: 4 } },
  Medic:      { label: 'Medic',      stats: { combat: 3, stealth: 6, survival: 7, intellect: 7, charisma: 6 } },
  Strategist: { label: 'Strategist', stats: { combat: 3, stealth: 6, survival: 5, intellect: 9, charisma: 5 } },
  Charmer:    { label: 'Charmer',    stats: { combat: 4, stealth: 5, survival: 5, intellect: 6, charisma: 9 } },
  Shadow:     { label: 'Shadow',     stats: { combat: 3, stealth: 9, survival: 6, intellect: 7, charisma: 3 } },
};

export const ARCHETYPE_LIST = Object.keys(ARCHETYPES);

export const GENDERS = ['Male', 'Female', 'Nonbinary'];
