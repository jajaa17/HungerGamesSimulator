// Original Panem-style name generator (no canon characters) and random portraits.
const FIRST = {
  Male: ['Ash', 'Bran', 'Cyprus', 'Dusk', 'Ember', 'Flint', 'Garnet', 'Heron', 'Ingot', 'Jasper', 'Kestrel', 'Lark', 'Marrow', 'Nettle', 'Onyx', 'Pike', 'Quarry', 'Rook', 'Sorrel', 'Thatch', 'Umber', 'Vane', 'Wick', 'Yarrow', 'Bolt', 'Cobalt', 'Drover', 'Fallow', 'Gritt', 'Hollis', 'Juniper', 'Kiln', 'Loam', 'Mast', 'Oaken', 'Piston', 'Ravel', 'Silo', 'Tallow', 'Ulric'],
  Female: ['Aster', 'Briar', 'Calla', 'Dahlia', 'Elm', 'Fennel', 'Gossamer', 'Hazel', 'Iris', 'Juno', 'Kelp', 'Lyra', 'Marigold', 'Nectar', 'Opaline', 'Poppy', 'Quill', 'Rosin', 'Saffron', 'Tansy', 'Velvet', 'Willow', 'Yew', 'Zinnia', 'Coral', 'Delphine', 'Ermine', 'Fleece', 'Glint', 'Hyacinth', 'Ivy', 'Kindle', 'Lumen', 'Myrtle', 'Nova', 'Pearl', 'Sable', 'Tinsel', 'Verity', 'Wren'],
};
FIRST.Nonbinary = [...FIRST.Male.slice(0, 20), ...FIRST.Female.slice(20)];

const LAST_BY_DISTRICT = {
  1: ['Gilt', 'Lustre', 'Facet', 'Sheen', 'Carat'],
  2: ['Stoneward', 'Granite', 'Quarrel', 'Bastion', 'Mason'],
  3: ['Circuit', 'Volta', 'Coil', 'Diode', 'Relay'],
  4: ['Tidewell', 'Brine', 'Netter', 'Shoal', 'Kelpson'],
  5: ['Dynamo', 'Ampere', 'Turbin', 'Grid', 'Spark'],
  6: ['Rail', 'Axle', 'Coupler', 'Transit', 'Gauge'],
  7: ['Timber', 'Sawyer', 'Pinewood', 'Bark', 'Hewer'],
  8: ['Weaver', 'Bobbin', 'Spindle', 'Loom', 'Dyer'],
  9: ['Thresher', 'Millet', 'Sheaf', 'Grainger', 'Husk'],
  10: ['Drover', 'Herd', 'Rancher', 'Hide', 'Branding'],
  11: ['Orchard', 'Furrow', 'Reaper', 'Vinter', 'Harrow'],
  12: ['Colliery', 'Slag', 'Seam', 'Pitt', 'Cinder'],
  13: ['Bunker', 'Graphite', 'Hollow', 'Vault', 'Ashgrove'],
};

const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function randomName(gender, district, taken = new Set()) {
  for (let i = 0; i < 30; i++) {
    const n = `${pick(FIRST[gender] || FIRST.Nonbinary)} ${pick(LAST_BY_DISTRICT[district] || LAST_BY_DISTRICT[12])}`;
    if (!taken.has(n)) return n;
  }
  return `${pick(FIRST[gender] || FIRST.Nonbinary)} ${Math.floor(Math.random() * 90 + 10)}`;
}

// randomuser.me hosts stable, free placeholder portraits at predictable URLs.
export function randomPortrait(gender, taken = new Set()) {
  const folder = gender === 'Male' ? 'men' : gender === 'Female' ? 'women' : (Math.random() < 0.5 ? 'men' : 'women');
  for (let i = 0; i < 30; i++) {
    const url = `https://randomuser.me/api/portraits/${folder}/${Math.floor(Math.random() * 100)}.jpg`;
    if (!taken.has(url)) return url;
  }
  return `https://randomuser.me/api/portraits/${folder}/${Math.floor(Math.random() * 100)}.jpg`;
}
