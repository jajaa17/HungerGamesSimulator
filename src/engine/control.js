// The Control Room: lets the player act as Head Gamemaker (watched by an AI President)
// or as the President. Orders are queued and carried out at the start of the next phase.
import { HAZARDS } from './hazards.js';
import { fill } from './text.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const ORDER_LABEL = {
  hazard: 'Release a hazard', strike: 'Target a tribute', confront: 'Drive two tributes together', feast: 'Announce a Feast',
  gift: 'Supply drop', spare: 'Spare a tribute', rulechange: 'Announce a rule change', blockSponsors: 'Block sponsors',
  punish: 'Punish a district', pardon: 'Pardon a defiant tribute', mutts: 'Release muttations', fireballs: 'Fire on the arena',
  crown: 'Rig the winner', crownDefy: 'Rig the winner anyway (defy the President)',
};

export function initControl(g, role, names = {}) {
  g.control = {
    role, // 'observer' | 'gamemaker' | 'president'
    queue: [],
    gamemaker: names.gamemaker || 'the Head Gamemaker',
    displeasure: 0,
    directives: [], // { id, issuedDay, done }
    log: [],
    blocked: new Set(),
    pardoned: new Set(),
    protectedNow: new Set(),
    executed: false,
    warned: 0,
  };
  return g.control;
}

export function queueOrder(g, order) {
  if (!g.control) return;
  g.control.queue.push({ ...order, at: g.day });
}

// Called by the engine at the start of each day or night phase.
export function applyOrders(g, phase, helpers) {
  const c = g.control;
  if (!c) return;
  c.protectedNow = new Set();
  const { event, kill, hurt, duel, alive, byId, processed, runHazardById, isAlly } = helpers;
  const r = g.rng;
  const orders = c.queue.splice(0);
  const by = c.role === 'president' ? 'On the President\'s personal order,' : `${c.gamemaker} leaned over the control board.`;
  orders.forEach(o => {
    const t = o.target != null ? byId(o.target) : null;
    if (t && !t.alive) return;
    switch (o.type) {
      case 'hazard': {
        const h = HAZARDS.find(x => x.id === o.hazard);
        if (!h) return;
        event(phase, 'gamemaker', `${by} A new hazard went live: ${h.name}.`);
        runHazardById(h, t);
        g.timeline.push({ day: g.day, text: `${roleName(c)} released ${h.name}${t ? ` on ${t.name}` : ''}` });
        if (c.role === 'gamemaker') c.log.push(`Released ${h.name}`);
        break;
      }
      case 'strike': case 'fireballs': case 'mutts': {
        if (!t) return;
        processed.add(t.id);
        const kind = o.type === 'mutts' ? 'mutts' : o.type === 'fireballs' ? 'fire' : r.pick(['fire', 'mutts', 'quake']);
        const ev = event(phase, 'hazard', fill({
          fire: `${by} Fireballs began falling on {A}'s position, one after another.`,
          mutts: `${by} A pack of muttations was released with one scent to follow: {A}'s.`,
          quake: `${by} The ground split open beneath {A}.`,
        }[kind], { A: t }, r), { ids: [t.id], hazard: 'Gamemaker strike' });
        const p = clamp(0.55 - (t.stats.survival + t.stats.stealth - 10) * 0.04, 0.15, 0.85);
        if (r.chance(p)) {
          ev.text += ' ' + fill(r.pick(['{A} could not outrun it.', 'There was nowhere left for {A} to go.']), { A: t }, r);
          if (!kill(phase, ev, t, { cause: 'a Gamemaker strike', memoir: kind === 'mutts' ? 'run down by mutts the Gamemakers set on them' : kind === 'fire' ? 'burned by Gamemaker fireballs' : 'swallowed when the arena split open' })) ev.text += ' Somehow, impossibly, the cannon did not fire.';
        } else {
          hurt(t, r.int(20, 40));
          t.health = Math.max(5, t.health);
          ev.text += ' ' + fill(r.pick(['{A} survived it, barely.', '{A} dragged {A.self} clear, burned and bleeding.']), { A: t }, r);
        }
        g.timeline.push({ day: g.day, text: `${roleName(c)} targeted ${t.name}` });
        break;
      }
      case 'confront': {
        const b = o.target2 != null ? byId(o.target2) : null;
        if (!t || !b || !b.alive) return;
        processed.add(t.id); processed.add(b.id);
        const ev = event(phase, 'combat', fill(`${by} Walls of fire herded {A} and {B} into the same clearing.`, { A: t, B: b }, r), { ids: [t.id, b.id] });
        if (isAlly(t, b)) ev.text += ' ' + fill('They were allies. For a long moment neither moved.', { A: t, B: b }, r);
        duel(phase, ev, t, b);
        g.timeline.push({ day: g.day, text: `${roleName(c)} forced ${t.name} and ${b.name} together` });
        break;
      }
      case 'feast':
        if (!g.feast.done) { g.feast.announced = true; g.feast.day = g.day + (phase.kind === 'night' ? 1 : 1); event(phase, 'feast', 'Trumpets. "Tomorrow at dawn there will be a feast at the Cornucopia. Each of you needs something desperately."'); g.timeline.push({ day: g.day, text: `${roleName(c)} announced a Feast` }); }
        break;
      case 'gift':
        if (!t) return;
        t.food += 2; t.water += 2; t.medicine += 1; t.health = clamp(t.health + 30, 0, 100);
        event(phase, 'sponsor', fill(`${by} A parachute with no sponsor's mark drifted down to {A}: food, water and medicine.`, { A: t }, r), { ids: [t.id] });
        break;
      case 'spare':
        if (!t) return;
        c.protectedNow.add(t.id);
        event(phase, 'gamemaker', fill(`${by} Quietly, the arena's controls were adjusted around {A}. Nothing in the arena would be allowed to kill {A.him} tonight.`, { A: t }, r), { ids: [t.id] });
        break;
      case 'rulechange':
        g.settings.ruleChange = true; g.rule.announced = false; g.rule.ordered = true; // announced by the engine on the next day phase
        g.timeline.push({ day: g.day, text: `${roleName(c)} authorised a rule change` });
        break;
      case 'blockSponsors':
        if (!t) return;
        c.blocked.add(t.id);
        event(phase, 'gamemaker', fill('No parachute would ever reach {A} again. The sponsors were told, politely, not to try.', { A: t }, r), { ids: [t.id] });
        break;
      case 'pardon':
        if (!t) return;
        c.pardoned.add(t.id); t.spared = true;
        event(phase, 'defiance', fill('The President let it be known that {A}\'s little act of defiance had been forgiven. Nobody believed it.', { A: t }, r), { ids: [t.id] });
        break;
      case 'punish': {
        const d = o.district;
        const ts = alive().filter(x => x.district === d);
        ts.forEach(x => { x.sanity = clamp(x.sanity - 30, 0, 100); });
        event(phase, 'defiance', `Footage from District ${d} was played across the arena sky: Peacekeepers burning the district's stores. ${ts.map(x => `@{${x.id}}`).join(' and ') || 'No one from District ' + d} watched it, shaking.`, { ids: ts.map(x => x.id) });
        g.timeline.push({ day: g.day, text: `District ${d} was punished` });
        break;
      }
      case 'crown': case 'crownDefy': {
        if (!t) return;
        // A Gamemaker needs the President's blessing. The President needs nobody's.
        if (c.role === 'gamemaker' && o.type === 'crown') {
          const veto = t.defiance > 0 || c.directives.some(d => d.id === t.id);
          const ok = !veto && r.chance(clamp(0.85 - c.displeasure * 0.15, 0.15, 0.9));
          event(phase, 'gamemaker', fill(ok
            ? `${c.gamemaker} sent a request up to the President's mansion. The answer came back on rose-scented paper: "Approved. Make it look natural." {A} would be going home.`
            : veto ? `${c.gamemaker} asked the President to let {A} win. The answer came back within the minute: "No. That one does not leave the arena."`
              : `${c.gamemaker} asked the President to let {A} win. The reply was a single word: "No."`, { A: t }, r), { ids: [t.id] });
          if (!ok) { c.displeasure += 0.5; c.log.push(`Asked to rig the Games for ${t.name}, and was refused`); warn(g, phase, event); return; }
        }
        const max = g.settings.victorCount === 2 ? 2 : 1;
        g.settings.fatedVictors = [...g.settings.fatedVictors.filter(id => id !== t.id && g.tributes[id].alive), t.id].slice(-max);
        if (c.role === 'president') event(phase, 'gamemaker', fill('The President made one quiet call to the Gamemakers. However the rest of the Games played out, {A} would be the one going home.', { A: t }, r), { ids: [t.id] });
        if (o.type === 'crownDefy') {
          event(phase, 'defiance', fill(`Without a word to the President, ${c.gamemaker} rewrote the endgame so that {A} would walk out alive. Somewhere in the mansion, someone was already reading the logs.`, { A: t }, r), { ids: [t.id] });
          c.displeasure += 3; c.log.push(`Rigged the Games for ${t.name} against the President's wishes`);
        }
        g.timeline.push({ day: g.day, text: `${roleName(c)} rigged the Games for ${t.name}` });
        if (c.role === 'gamemaker' && o.type === 'crownDefy') warn(g, phase, event);
        return;
      }
      default: break;
    }
    // The AI President judges the Gamemaker's choices.
    if (c.role === 'gamemaker') judge(g, phase, o, t, event);
  });
}

const roleName = c => (c.role === 'president' ? 'The President' : `Head Gamemaker ${c.gamemaker}`);

function judge(g, phase, o, t, event) {
  const c = g.control;
  if ((o.type === 'spare' || o.type === 'gift') && t && t.defiance > 0) { c.displeasure += 2; c.log.push(`Helped ${t.name}, who defied the Capitol`); }
  if (o.type === 'rulechange') { c.displeasure += 1; c.log.push('Authorised a rule change'); }
  if (['strike', 'fireballs', 'mutts'].includes(o.type) && t && c.directives.some(d => d.id === t.id)) { c.displeasure = Math.max(0, c.displeasure - 1); }
  if (o.type === 'hazard' || o.type === 'confront' || o.type === 'feast') c.displeasure = Math.max(0, c.displeasure - 0.5); // a good show pleases him
  warn(g, phase, event);
}

// Called after every phase: issue directives, react to boredom and to defiance left unpunished.
export function presidentReview(g, phase, event) {
  const c = g.control;
  if (!c || c.role !== 'gamemaker' || g.finished) return;
  const alive = g.tributes.filter(t => t.alive);
  alive.filter(t => t.defiance > 0 && !c.directives.some(d => d.id === t.id)).forEach(t => {
    c.directives.push({ id: t.id, issuedDay: g.day });
    event(phase, 'defiance', `A sealed message arrived for Head Gamemaker ${c.gamemaker}, smelling faintly of roses: "@{${t.id}} is not to leave that arena alive."`, { ids: [t.id], directive: t.id });
  });
  c.directives.forEach(d => {
    const t = g.tributes[d.id];
    if (t.alive && g.day - d.issuedDay >= 2 && phase.kind === 'night') { c.displeasure += 1; c.log.push(`${t.name} still alive on Day ${g.day}`); }
  });
  if (g.quietPhases >= 2 && phase.kind === 'night') { c.displeasure += 1; c.log.push('The audience was bored'); event(phase, 'gamemaker', 'In the Capitol, the ratings dipped. The President asked, mildly, whether the Head Gamemaker was feeling well.'); }
  warn(g, phase, event);
}

function warn(g, phase, event) {
  const c = g.control;
  if (c.displeasure >= 3 && c.warned < 1) { c.warned = 1; event(phase, 'defiance', `When ${c.gamemaker} returned to the control room, a single white rose was lying on the console.`); }
  if (c.displeasure >= 5 && c.warned < 2) { c.warned = 2; event(phase, 'defiance', `${c.gamemaker} was summoned to the President's mansion for tea. The President talked only about roses, and about how much he valued loyalty.`); }
}

// Final judgement after the Games.
export function finalJudgement(g) {
  const c = g.control;
  if (!c || c.role !== 'gamemaker') return null;
  if (g.victors.length > 1) { c.displeasure += 3; c.log.push('Two victors were crowned'); }
  g.victors.forEach(id => { if (g.tributes[id].defiance > 0 && !c.pardoned.has(id)) { c.displeasure += 2; c.log.push(`${g.tributes[id].name}, who defied the Capitol, won`); } });
  const killedTargets = c.directives.filter(d => !g.tributes[d.id].alive).length;
  c.displeasure = Math.max(0, c.displeasure - killedTargets * 0.5);
  if (c.displeasure >= 5) {
    c.executed = true;
    return { executed: true, title: `The Fate of Head Gamemaker ${c.gamemaker}`, lines: [
      `Two days after the crowning, Peacekeepers escorted ${c.gamemaker} into a locked room. On the table sat a single bowl of nightlock berries.`,
      'There was no trial. There was no need for one.',
      `The Capitol announced that ${c.gamemaker} had "retired." A new Head Gamemaker was appointed within the week.`,
      `The President's reasons, for anyone who asked: ${c.log.slice(-4).join('; ').toLowerCase()}.`,
    ] };
  }
  if (c.displeasure >= 3) return { executed: false, title: `Head Gamemaker ${c.gamemaker}: On Thin Ice`, lines: [
    `${c.gamemaker} kept the job, and kept breathing. But every morning there was a fresh white rose on the desk.`,
    `The President's notes: ${c.log.slice(-3).join('; ').toLowerCase() || 'none'}.`,
  ] };
  return { executed: false, title: `Head Gamemaker ${c.gamemaker}: A Triumph`, lines: [
    `The President shook ${c.gamemaker}'s hand on the balcony of the City Circle. The ratings had never been better.`,
    'Next year, the Capitol said, would be even more spectacular.',
  ] };
}
