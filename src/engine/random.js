// Small seeded RNG so a game can be replayed from its seed.
export function makeRng(seed = Date.now()) {
  let s = seed >>> 0;
  const next = () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    seed,
    next,
    chance: p => next() < p,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: arr => arr[Math.floor(next() * arr.length)],
    shuffle: arr => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    weighted: entries => {
      // entries: [[value, weight], ...]
      const total = entries.reduce((n, [, w]) => n + Math.max(0, w), 0);
      if (total <= 0) return entries[0]?.[0];
      let r = next() * total;
      for (const [v, w] of entries) { r -= Math.max(0, w); if (r <= 0) return v; }
      return entries[entries.length - 1][0];
    },
  };
  // pickFresh: avoid reusing the last N choices from the same pool (anti-repetition).
  const memory = new Map();
  rng.fresh = (key, arr) => {
    if (!arr.length) return '';
    const used = memory.get(key) || [];
    const pool = arr.filter((_, i) => !used.includes(i));
    const choice = (pool.length ? pool : arr)[Math.floor(next() * (pool.length || arr.length))];
    const idx = arr.indexOf(choice);
    used.push(idx);
    while (used.length > Math.max(1, Math.floor(arr.length * 0.6))) used.shift();
    memory.set(key, used);
    return choice;
  };
  // Saving and loading: the generator's position and its anti-repetition memory.
  rng.getState = () => ({ s, memory: [...memory.entries()] });
  rng.setState = st => { if (!st) return; s = st.s; memory.clear(); (st.memory || []).forEach(([k, v]) => memory.set(k, v)); };
  return rng;
}
