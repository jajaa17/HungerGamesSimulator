// The player's Capitol profile, kept in this browser: sponsor coins and bets, achievements,
// the Victor Hall of Fame, cosmetics, and Daily Reaping results. Coins are pretend.
const KEY = 'hg-profile-v1';
const today = () => new Date().toISOString().slice(0, 10);

export function loadProfile() {
  let p;
  try { p = JSON.parse(localStorage.getItem(KEY)); } catch { p = null; }
  p = { coins: 100, bets: [], achievements: {}, hall: [], owned: [], equipped: { frame: '', outfit: '' }, daily: {}, lastBonus: '', games: 0, ...(p || {}) };
  return p;
}
export function saveProfile(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* full */ } return p; }

// 25 coins the first time you visit each day.
export function dailyBonus(p) {
  if (p.lastBonus === today()) return 0;
  p.lastBonus = today(); p.coins += 25; saveProfile(p);
  return 25;
}

// ---------------- Betting ----------------
// Odds from what the Capitol can see before the gong: Career status, training score, sponsors.
export function oddsFor(g, t) {
  const w = x => 1 + (x.career ? 2.2 : 0) + (x.trainingScore || 5) / 3 + Math.min(4, (x.sponsorPoints || 0) / 3) + x.stats.combat / 4;
  const live = g.tributes.filter(x => x.alive);
  const total = live.reduce((n, x) => n + w(x), 0);
  const p = w(t) / total * (g.settings.victorCount === 2 ? 2 : 1);
  return Math.max(1.5, Math.min(60, Math.round((0.9 / p) * 2) / 2));
}
export function placeBet(p, g, tributeId, stake) {
  stake = Math.min(stake, p.coins);
  if (stake <= 0) return null;
  const t = g.tributes[tributeId];
  const bet = { game: g.seed, title: g.settings.title, tribute: tributeId, name: t.name, district: t.district, stake, odds: oddsFor(g, t), at: Date.now() };
  p.coins -= stake;
  p.bets = [...p.bets.filter(b => !(b.game === g.seed && b.tribute === tributeId)), bet].slice(-200);
  saveProfile(p);
  return bet;
}
export const betsFor = (p, g) => p.bets.filter(b => b.game === g.seed);

export const GIFT_COST = { food: 15, water: 15, medicine: 30, weapon: 45 };
export function spend(p, n) { if (p.coins < n) return false; p.coins -= n; saveProfile(p); return true; }

// ---------------- Cosmetics ----------------
export const COSMETICS = [
  { id: 'gold-mockingjay', kind: 'frame', name: 'Golden mockingjay', rarity: 'legendary', price: 600 },
  { id: 'white-rose', kind: 'frame', name: 'Snow\'s white rose', rarity: 'rare', price: 300 },
  { id: 'on-fire', kind: 'frame', name: 'The girl on fire', rarity: 'epic', price: 450 },
  { id: 'pearl', kind: 'frame', name: 'District 4 pearl', rarity: 'rare', price: 250 },
  { id: 'nightlock', kind: 'frame', name: 'Nightlock berries', rarity: 'epic', price: 400 },
  { id: 'capitol-gala', kind: 'outfit', name: 'Capitol gala', rarity: 'rare', price: 300 },
  { id: 'chariot-gold', kind: 'outfit', name: 'Chariot gold', rarity: 'epic', price: 450 },
  { id: 'mockingjay-suit', kind: 'outfit', name: 'Mockingjay armour', rarity: 'legendary', price: 700 },
  { id: 'seam', kind: 'outfit', name: 'Seam grey', rarity: 'common', price: 120 },
];
const RARITY_WEIGHT = { common: 6, rare: 4, epic: 2, legendary: 1 };
export const cosmetic = id => COSMETICS.find(c => c.id === id);
export function buyCosmetic(p, id) {
  const c = cosmetic(id);
  if (!c || p.owned.includes(id) || p.coins < c.price) return false;
  p.coins -= c.price; p.owned.push(id); saveProfile(p); return true;
}
export function equip(p, id) {
  const c = cosmetic(id);
  if (!c) return;
  p.equipped[c.kind] = p.equipped[c.kind] === id ? '' : id;
  saveProfile(p);
}
function rollDrop(p, bonus) {
  if (Math.random() > 0.1 + bonus) return null;
  const pool = COSMETICS.filter(c => !p.owned.includes(c.id));
  if (!pool.length) return null;
  const total = pool.reduce((n, c) => n + RARITY_WEIGHT[c.rarity], 0);
  let x = Math.random() * total;
  for (const c of pool) { x -= RARITY_WEIGHT[c.rarity]; if (x <= 0) return c; }
  return pool[0];
}

// ---------------- Achievements ----------------
export const ACHIEVEMENTS = [
  { id: 'first', icon: '👑', name: 'Happy Hunger Games', desc: 'Crown your first victor.' },
  { id: 'career-free', icon: '🌾', name: 'Career-free win', desc: 'A non-Career wins the Games.' },
  { id: 'career', icon: '🗡', name: 'Bred for this', desc: 'A Career wins the Games.' },
  { id: 'd12-twice', icon: '🔥', name: 'District 12, twice', desc: 'Crown District 12 victors in two different Games.' },
  { id: 'two', icon: '🫐', name: 'Two victors', desc: 'End a Games with two victors.' },
  { id: 'pacifist', icon: '🕊', name: 'Clean hands', desc: 'A victor wins without a single kill.' },
  { id: 'slayer', icon: '💀', name: 'The Capitol\'s favourite', desc: 'A victor wins with 6 or more kills.' },
  { id: 'underdog', icon: '🎯', name: 'Underdog', desc: 'A victor with a training score of 5 or less wins.' },
  { id: 'saved', icon: '🤝', name: 'I owe you', desc: 'One ally saves another in the arena.' },
  { id: 'promise', icon: '🤞', name: 'A promise', desc: 'A victor wins carrying a promise to a fallen ally.' },
  { id: 'mine', icon: '💥', name: 'Sixty seconds', desc: 'A tribute steps off the plate too early.' },
  { id: 'pre', icon: '🎠', name: 'Never reached the arena', desc: 'A tribute dies before the Games begin.' },
  { id: 'defiant', icon: '🌹', name: 'Marked by Snow', desc: 'Crown a victor who defied the Capitol.' },
  { id: 'truth', icon: '🎤', name: 'On live television', desc: 'Tell Caesar the truth in the victor\'s interview.' },
  { id: 'd13', icon: '☢', name: 'Out of the bunkers', desc: 'A District 13 victor.' },
  { id: 'bet', icon: '🪙', name: 'Called it', desc: 'Win a bet.' },
  { id: 'longshot', icon: '🎰', name: 'Long shot', desc: 'Win a bet at odds of 10 to 1 or longer.' },
  { id: 'daily', icon: '📅', name: 'Reaping day', desc: 'Finish a Daily Reaping.' },
  { id: 'oracle', icon: '🔮', name: 'Oracle', desc: 'Bet on the winner of a Daily Reaping.' },
  { id: 'twelve', icon: '🗺', name: 'All of Panem', desc: 'Victors from 12 different districts in your Hall of Fame.' },
  { id: 'party', icon: '📡', name: 'Watch party', desc: 'Host a watch party with a friend watching.' },
  { id: 'mockingjay', icon: '🐦', name: 'The Mockingjay', desc: 'Bring a Chronicle to rebellion.' },
  { id: 'century', icon: '💯', name: 'A century of Games', desc: 'Finish a Chronicle at the 100th Games.' },
];
export function unlock(p, id) {
  if (p.achievements[id]) return false;
  p.achievements[id] = today(); saveProfile(p); return true;
}

// Everything that happens when a Games ends. Called once per game.
export function recordGame(p, g) {
  if (p.hall.some(h => h.seed === g.seed && h.title === g.settings.title)) return null; // already recorded
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const out = { coins: 0, bets: [], achievements: [], drop: null };
  // Bets
  betsFor(p, g).filter(b => !b.settled).forEach(b => {
    b.settled = true;
    b.won = g.victors.includes(b.tribute);
    if (b.won) { const pay = Math.round(b.stake * b.odds); p.coins += pay; out.coins += pay; b.paid = pay; }
    out.bets.push(b);
  });
  // Hall of Fame
  vs.forEach(v => p.hall.push({ seed: g.seed, title: g.settings.title, year: g.settings.gameNumber, name: v.name, district: v.district, portrait: v.portrait, gender: v.gender, kills: v.kills.length, career: v.career, defiant: v.defiance > 0, partner: vs.length > 1 ? vs.find(x => x !== v).name : '', daily: g.settings.daily || '', date: today() }));
  p.hall = p.hall.slice(-300);
  p.games += 1;
  // Daily Reaping
  if (g.settings.daily) {
    const called = out.bets.some(b => b.won);
    p.daily[g.settings.daily] = { victor: vs.map(v => v.name).join(' & '), called };
  }
  // Achievements
  const checks = {
    first: true,
    'career-free': vs.every(v => !v.career),
    career: vs.some(v => v.career),
    'd12-twice': new Set(p.hall.filter(h => h.district === 12).map(h => h.seed)).size >= 2,
    two: vs.length > 1,
    pacifist: vs.some(v => !v.kills.length),
    slayer: vs.some(v => v.kills.length >= 6),
    underdog: vs.some(v => (v.trainingScore || 12) <= 5),
    saved: g.timeline.some(e => / saved /.test(e.text)),
    promise: vs.some(v => v.promises?.length),
    mine: g.phases.some(x => x.plateMine),
    pre: T.some(t => t.death?.day === 0),
    defiant: vs.some(v => v.defiance > 0),
    truth: Object.values(g.victory?.answers || {}).includes('truth'),
    d13: vs.some(v => v.district === 13),
    bet: out.bets.some(b => b.won),
    longshot: out.bets.some(b => b.won && b.odds >= 10),
    daily: !!g.settings.daily,
    oracle: !!g.settings.daily && out.bets.some(b => b.won),
    twelve: new Set(p.hall.map(h => h.district)).size >= 12,
  };
  Object.entries(checks).forEach(([id, ok]) => { if (ok && unlock(p, id)) out.achievements.push(id); });
  // A cosmetic drop now and then: more likely after a good run.
  const drop = rollDrop(p, out.achievements.length * 0.04 + (out.coins ? 0.04 : 0));
  if (drop) { p.owned.push(drop.id); out.drop = drop; }
  saveProfile(p);
  return out;
}

// ---------------- Daily Reaping ----------------
// One seed a day, the same for everyone. The roster rotates through the canon Games.
export function dailySeed(date = today()) {
  let h = 2166136261;
  for (const ch of `hg-daily-${date}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function dailyPreset(date = today()) {
  const order = ['74th', 'custom', '75th', '50th'];
  const day = Math.floor(Date.parse(date) / 86400000);
  return order[day % order.length];
}
export const todayKey = today;

// The shareable line for a finished Daily Reaping.
export function dailyShareText(p, date = today()) {
  const d = p.daily[date];
  if (!d) return '';
  return `Daily Reaping ${date}: ${d.called ? 'I called it 🎯' : 'the odds were not in my favour'}. Victor: ${d.victor}.`;
}
