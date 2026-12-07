// Save & continue: one saved Games per browser, kept in localStorage.
// The game object is plain data apart from its RNG (saved as a position) and a few Sets.
import { makeRng } from './random.js';

const KEY = 'hg-save-v1';

function toJSON(value) {
  return JSON.stringify(value, (k, v) => {
    if (k === 'rng') return undefined;
    if (v instanceof Set) return { __set: [...v] };
    if (v instanceof Map) return { __map: [...v.entries()] };
    return v;
  });
}
function fromJSON(text) {
  return JSON.parse(text, (k, v) => {
    if (v && typeof v === 'object' && Array.isArray(v.__set)) return new Set(v.__set);
    if (v && typeof v === 'object' && Array.isArray(v.__map)) return new Map(v.__map);
    return v;
  });
}

export function serialize({ game, ...rest }) {
  return toJSON({ version: 1, savedAt: new Date().toISOString(), rngState: game.rng.getState(), game, ...rest });
}
export function deserialize(text) {
  const d = fromJSON(text);
  if (d?.version !== 1 || !d.game) return null;
  d.game.rng = makeRng(d.game.seed);
  d.game.rng.setState(d.rngState);
  return d;
}

export function saveGame(state) {
  try { localStorage.setItem(KEY, serialize(state)); return true; } catch { return false; }
}
export function loadSave() {
  try { const t = localStorage.getItem(KEY); return t ? deserialize(t) : null; } catch { return null; }
}
// A small summary for the "Continue" card, without rebuilding the whole game.
export function saveSummary() {
  try {
    const t = localStorage.getItem(KEY); if (!t) return null;
    const d = JSON.parse(t);
    const g = d.game;
    return { title: g.settings.title, day: g.day, alive: g.tributes.filter(x => x.alive).length, total: g.tributes.length, screen: d.screen, savedAt: d.savedAt, finished: g.finished };
  } catch { return null; }
}
export function clearSave() { localStorage.removeItem(KEY); }
