// Template filling. Tributes are written as @{id} tokens and rendered as name chips.
// Placeholders: {A} {B} {C} (tributes), {A.he} {A.He} {A.him} {A.his} {A.His} {A.self}
// {A.d} district number, {A.w} weapon name, {loc}, plus [x|y|z] inline alternatives.

const PRONOUNS = {
  Male: { he: 'he', him: 'him', his: 'his', self: 'himself' },
  Female: { he: 'she', him: 'her', his: 'her', self: 'herself' },
  Nonbinary: { he: 'they', him: 'them', his: 'their', self: 'themself' },
};

export const pron = t => PRONOUNS[t?.gender] || PRONOUNS.Nonbinary;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export function fill(template, ctx, rng) {
  let s = template;
  // inline alternatives, innermost first
  let guard = 0;
  while (/\[[^\[\]]*\|[^\[\]]*\]/.test(s) && guard++ < 20) {
    s = s.replace(/\[([^\[\]]*\|[^\[\]]*)\]/g, (_, body) => rng.pick(body.split('|')));
  }
  s = s.replace(/\{([A-Z])(?:\.(\w+))?\}/g, (m, key, prop) => {
    const tr = ctx[key];
    if (!tr) return m;
    if (!prop) return `@{${tr.id}}`;
    const p = pron(tr);
    switch (prop) {
      case 'he': return p.he; case 'He': return cap(p.he);
      case 'him': return p.him; case 'his': return p.his; case 'His': return cap(p.his);
      case 'self': return p.self;
      case 'd': return String(tr.district);
      case 'w': return tr.weapon ? tr.weaponName : 'bare hands';
      case 'aw': { // weapon with its article: "an axe", "a set of throwing knives"
        const n = tr.weapon ? tr.weaponName : 'bare hands';
        if (!tr.weapon) return n;
        if (/knives$/.test(n)) return `a set of ${n}`;
        return /^[aeiou]/i.test(n) ? `an ${n}` : `a ${n}`;
      }
      default: return m;
    }
  });
  s = s.replace(/\{(\w+)\}/g, (m, key) => (ctx[key] !== undefined ? String(ctx[key]) : m));
  return s;
}

// Join several sentence fragments, dropping empties.
export const sentences = (...parts) => parts.filter(Boolean).join(' ');

// Strip tokens to plain names (for exports / memoir).
export const plain = (text, nameOf) => text.replace(/@\{(\d+)\}/g, (_, id) => nameOf(Number(id)));
