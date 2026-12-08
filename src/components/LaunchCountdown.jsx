import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Portrait, StoryText, pressable } from './common.jsx';
import { ARENAS } from '../engine/hazards.js';
import { DISTRICTS } from '../data/districts.js';
import { audio } from '../audio/audio.js';

// The launch: sixty seconds on the metal plates around the Cornucopia, then the gong,
// then the bloodbath itself, animated and narrated one moment at a time: who runs for the
// horn, who grabs a pack at the edge, who flees into the arena, who fights and who falls.
// `phase` is the bloodbath (already worked out). If someone steps off their plate early
// (phase.plateMine) it happens during the count.
const R_PLATE = 41, R_HORN = 14, R_EDGE = 28, R_OUT = 47;
const SKIP_OPENING = /plates rose|Sixty seconds on the metal|raised a glass/;

// What a tribute does on the plate, for the close-ups. Canon characters get their own.
const PLATE_CANON = {
  'Katniss Everdeen': 'Katniss finds the silver bow at the mouth of the horn, and makes herself look away from it.',
  'Peeta Mellark': 'Peeta isn\'t looking at the Cornucopia. He\'s looking for Katniss.',
  Rue: 'Rue measures the distance to the trees. She can be up one in seconds.',
  Cato: 'Cato rolls his shoulders and grins at the sword rack.',
  Clove: 'Clove has already picked out the knives. She is counting them.',
  'Finnick Odair': 'Finnick spots the trident and smiles like it was left there for him.',
  'Johanna Mason': 'Johanna\'s eyes go straight to the axes.',
  'Haymitch Abernathy': 'Haymitch isn\'t looking at the weapons. He\'s looking at the edges of the arena.',
  'Maysilee Donner': 'Maysilee straightens her collar as if the cameras were the only thing that mattered.',
  'Silka Sharp': 'Silka blows on her nails, bored, getting ready.',
  'Panache Barker': 'Panache bounces on his toes, getting ready to run.',
  'Mags': 'Mags looks for Finnick, and nods once.',
  Beetee: 'Beetee is studying the sky, not the Cornucopia.',
  Thresh: 'Thresh stares at the field of grain and doesn\'t move a muscle.',
};
function plateLine(t, r) {
  if (PLATE_CANON[t.name]) return PLATE_CANON[t.name];
  const n = t.name.replace(/ \(unnamed\)$/, '').split(' ')[0];
  const he = t.gender === 'Female' ? 'she' : t.gender === 'Male' ? 'he' : 'they';
  const his = t.gender === 'Female' ? 'her' : t.gender === 'Male' ? 'his' : 'their';
  const pool = t.career
    ? [`${n} drops into a sprinter's crouch, eyes locked on the horn.`, `${n} cracks ${his} knuckles and picks a target across the circle.`, `${n} blows a kiss to the cameras. ${he[0].toUpperCase() + he.slice(1)} has trained for this all ${his} life.`, `${n} stretches, slow and easy, like this is a warm-up.`]
    : t.sanity < 60 || t.stats.combat <= 3
      ? [`${n} is shaking. ${he[0].toUpperCase() + he.slice(1)} can't stop looking at the mines in the grass.`, `${n} mouths something. A name, maybe. Someone back home.`, `${n} looks at the Cornucopia, then at the trees, then at the Cornucopia again.`]
      : [`${n} gets ready to run, weight on ${his} front foot.`, `${n} spots a backpack ten yards out and doesn't take ${his} eyes off it.`, `${n} turns ${his} district token over in ${his} fingers, once.`, `${n} picks the way to the treeline. Left, then the rocks.`, `${n} takes one deep breath and holds it.`];
  return pool[Math.floor(r * pool.length) % pool.length];
}

export default function LaunchCountdown({ game, phase, short = false, onDone, onTick, onStep, readOnly = false, remoteLeft = null, remoteStep = null, replay = false }) {
  const g = game;
  const T = g.tributes;
  const onPlates = useMemo(() => T.filter(t => !(t.death && t.death.day === 0)), [T]);
  const mine = phase?.plateMine;
  const [left, setLeft] = useState(replay ? 0 : short ? 10 : 60);
  const [gong, setGong] = useState(replay);
  const [boom, setBoom] = useState(false);
  const [step, setStep] = useState(-2); // -2 counting, -1 the scramble, 0..n-1 moments, n the end
  const [cu, setCu] = useState(null); // the current close-up on a plate
  const [caption, setCaption] = useState(`“Ladies and gentlemen, let the ${g.settings.title.replace(/^The /, '')} begin!”`);
  const done = useRef(false);
  const corn = phase?.cornucopia || { roles: {}, dest: {} };
  const moments = useMemo(() => (phase?.events || []).filter(e => e.bb !== 'mine' && !(e.type === 'gamemaker' && SKIP_OPENING.test(e.text))), [phase]);
  const n = moments.length;
  useEffect(() => { onTick?.(left); }, [left]);
  useEffect(() => { onStep?.(step); }, [step]);
  const boomNow = () => { if (mine && !boom) { setBoom(true); audio.cannon(); setCaption(`${T[mine.id].name.replace(/ \(unnamed\)$/, '')} stepped off the plate. The mine went off.`); } };

  // Watching: follow the host's clock and the host's place in the bloodbath.
  useEffect(() => {
    if (remoteLeft == null || gong) return;
    if (Math.abs(remoteLeft - left) > 1) { if (mine && remoteLeft < mine.at) boomNow(); setLeft(remoteLeft); }
  }, [remoteLeft]);
  useEffect(() => {
    if (remoteStep == null || remoteStep < -1) return;
    if (!gong) { setGong(true); setLeft(0); }
    if (remoteStep !== step) setStep(remoteStep);
  }, [remoteStep]);

  // Little moments on the plates, from who is actually standing there.
  const beats = useMemo(() => {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const alive = onPlates.filter(t => t.id !== mine?.id);
    const careers = alive.filter(t => t.career);
    const others = alive.filter(t => !t.career);
    const nm = t => t.name.replace(/ \(unnamed\)$/, '');
    const out = [];
    if (careers.length) out.push(`${nm(pick(careers))} drops into a sprinter's crouch, eyes on the Cornucopia.`);
    if (others.length) out.push(`${nm(pick(others))} measures the distance to the nearest backpack. Forty yards. Too far?`);
    if (others.length) out.push(`${nm(pick(others))} looks for the treeline, and for the quickest way to it.`);
    out.push(pick(['Somewhere a Gamemaker taps a screen. The plates hum.', 'The Cornucopia glitters. Weapons, packs, water, food, spilling across the grass.', 'Nobody moves. The mines are still live until the gong.']));
    if (alive.length > 1) { const a = pick(alive); const p = alive.find(t => t.district === a.district && t.id !== a.id); if (p) out.push(`${nm(a)} finds ${nm(p)} across the circle. A tiny nod.`); }
    return out;
  }, [onPlates, mine]);

  // Close-ups on the plates: main characters first, then a random handful.
  const shots = useMemo(() => {
    const mains = (g.settings.mainCharacters || []).map(id => T[id]).filter(t => t && onPlates.includes(t) && t.id !== mine?.id);
    const rest = onPlates.filter(t => !mains.includes(t) && t.id !== mine?.id).sort(() => Math.random() - 0.5);
    return [...mains, ...rest].slice(0, short ? 2 : 8).map(t => ({ t, line: plateLine(t, Math.random()) }));
  }, [onPlates]);
  const shotAt = short ? [9, 5] : [56, 50, 44, 38, 32, 26, 20, 14];

  // One tick a second; the last ten are louder.
  useEffect(() => {
    if (gong) return;
    if (left <= 0) { setGong(true); audio.gong(); setCaption('The gong sounds.'); return; }
    const id = setTimeout(() => {
      const next = left - 1;
      audio.tick(next <= 10);
      const si = shotAt.indexOf(next);
      if (mine && next === mine.at) { setCu(null); boomNow(); }
      else if (si >= 0 && shots[si]) { setCu(shots[si]); setCaption(shots[si].line); }
      else if (!boom && !shots.length && next > 10 && next % 9 === 0 && beats.length) setCaption(beats[(60 - next) / 9 % beats.length | 0]);
      else if (next === 10) { setCu(null); setCaption('Ten seconds.'); }
      else if (cu && shotAt.some(x => x === next + 4)) setCu(null);
      setLeft(next);
    }, 1000);
    return () => clearTimeout(id);
  }, [left, gong]);

  // After the gong: the scramble, then each moment of the bloodbath.
  useEffect(() => {
    if (!gong || readOnly) return;
    if (step === -2) { const id = setTimeout(() => setStep(-1), 1300); return () => clearTimeout(id); }
    if (step >= n) {
      const id = setTimeout(() => { if (!done.current) { done.current = true; onDone?.(); } }, replay ? 3500 : short ? 1200 : 2600);
      return () => clearTimeout(id);
    }
    const text = step < 0 ? '' : moments[step].text;
    const wait = step < 0 ? 2200 : short ? 1400 : Math.min(6500, Math.max(2600, String(text).split(/\s+/).length * 190));
    const id = setTimeout(() => setStep(s => s + 1), wait);
    return () => clearTimeout(id);
  }, [gong, step, readOnly]);

  // Where everyone is at this point of the story.
  const stepNow = gong ? step : -3;
  const shown = stepNow >= 0 ? moments.slice(0, Math.min(stepNow + 1, n)) : [];
  const deadNow = new Set(shown.flatMap(e => e.deaths));
  if (boom && mine) deadNow.add(mine.id);
  const cur = stepNow >= 0 && stepNow < n ? moments[stepNow] : null;
  const gone = new Set(); // ran off into the arena
  shown.forEach(e => { if (e.bb === 'grab' || e.bb === 'flee') e.ids.forEach(id => { if (!deadNow.has(id)) gone.add(id); }); });
  if (stepNow >= n) Object.entries(corn.roles).forEach(([id, role]) => { if (role !== 'run' && !deadNow.has(+id)) gone.add(+id); });
  const angleOf = {};
  onPlates.forEach((t, i) => { angleOf[t.id] = (i / onPlates.length) * Math.PI * 2 - Math.PI / 2; });
  const place = t => {
    let a = angleOf[t.id];
    let rad = R_PLATE;
    const role = corn.roles[t.id];
    if (stepNow >= -1 && !(mine && t.id === mine.id)) {
      const spread = (t.id % 3) * 4; // so the crowd at the horn doesn't stack on itself
      rad = role === 'run' ? R_HORN + spread : role === 'edge' ? R_EDGE + spread / 2 : R_OUT;
      if (gone.has(t.id)) rad = R_OUT + 1;
      if (stepNow >= n && role === 'run' && t.career) rad = 8 + spread / 2;
    }
    // The two in the current fight meet at the horn.
    if (cur && cur.bb === 'fight' && cur.ids.length === 2 && t.id === cur.ids[1] && !deadNow.has(t.id)) { a = angleOf[cur.ids[0]] + 0.22; rad = R_HORN + 3; }
    return { left: `${50 + rad * Math.cos(a)}%`, top: `${50 + rad * Math.sin(a)}%` };
  };

  const ringSize = Math.min(13, 300 / Math.max(1, onPlates.length));
  const skipToEnd = () => { if (readOnly) return; if (!gong) { boomNow(); setLeft(0); return; } setStep(n); };
  const deaths = moments.reduce((k, e) => k + e.deaths.length, 0);
  const label = !gong ? null : stepNow < 0 ? 'THE GONG' : stepNow >= n ? 'AFTER THE BLOODBATH' : `THE BLOODBATH · ${stepNow + 1} / ${n}`;

  return (
    <div className={`focus-overlay launch ${gong ? 'gonged' : ''}`} role="dialog" aria-label="Launch and bloodbath">
      <div className="focus-box">
        <div className="focus-bug">● LIVE · CAPITOL TV · {ARENAS[g.settings.arena]?.name?.toUpperCase() || 'THE ARENA'}</div>
        <div className={`launch-stage ${boom && !gong ? 'shake' : ''} ${gong ? 'scramble' : ''}`}>
          <div className="launch-horn" aria-hidden="true">
            <svg viewBox="0 0 120 70"><defs><linearGradient id="horn" x1="0" x2="1"><stop offset="0" stopColor="#7a5a14" /><stop offset=".55" stopColor="#e9c75d" /><stop offset="1" stopColor="#fff2b8" /></linearGradient></defs>
              <path d="M6 40 C 30 36, 60 10, 112 6 L 114 64 C 70 62, 34 56, 10 50 Z" fill="url(#horn)" stroke="#5a420e" strokeWidth="1.5" />
              <ellipse cx="113" cy="35" rx="7" ry="29" fill="#2a1f08" stroke="#e9c75d" strokeWidth="1.5" />
            </svg>
          </div>
          {gong && <div className="loot" aria-hidden="true">{['🎒', '🗡', '🏹', '💧', '🎒', '🪓', '🍞', '🔪'].map((x, i) => <span key={i} style={{ left: `${36 + (i % 4) * 9}%`, top: `${57 + Math.floor(i / 4) * 6 + (i % 2) * 2}%`, animationDelay: `${i * 0.06}s` }}>{x}</span>)}</div>}
          {onPlates.map(t => {
            const a = angleOf[t.id];
            return <div key={`p${t.id}`} className="plate-dot" style={{ left: `${50 + R_PLATE * Math.cos(a)}%`, top: `${50 + R_PLATE * Math.sin(a)}%`, width: `${ringSize}%` }} />;
          })}
          {onPlates.map(t => {
            const dead = deadNow.has(t.id);
            const active = cur?.ids?.includes(t.id);
            return (
              <div key={t.id} className={`launch-plate token ${dead ? 'blown' : ''} ${active ? 'active' : ''} ${gone.has(t.id) ? 'gone' : ''}`} title={t.name}
                style={{ ...place(t), width: `${ringSize}%`, '--dc': DISTRICTS[t.district]?.color }}>
                <Portrait t={t} size={64} round className="launch-face" dead={dead} />
                {dead && <span className="x-mark">✕</span>}
              </div>
            );
          })}
          {!gong && cu && (
            <div className="plate-closeup" key={cu.t.id} style={{ '--dc': DISTRICTS[cu.t.district]?.color }}>
              <Portrait t={cu.t} size={120} className="plate-cu-face" />
              <div className="plate-cu-name">{cu.t.name.replace(/ \(unnamed\)$/, '')}<span>DISTRICT {cu.t.district}{(g.settings.mainCharacters || []).includes(cu.t.id) ? ' · ★' : ''}</span></div>
            </div>
          )}
          {!gong && <div className={`launch-count ${left <= 10 ? 'final' : ''} ${cu ? 'small' : ''}`} key={left}>{left}</div>}
          {gong && stepNow < 0 && <div className="launch-count final">GONG</div>}
          {gong && stepNow < 0 && <div className="launch-wave" />}
        </div>
        {label && <div className="tiny text-gold mb-1" style={{ letterSpacing: '.2em' }}>{label}</div>}
        <div className="font-serif fst-italic text-gold-pale launch-caption" {...pressable(() => !readOnly && gong && stepNow < n && setStep(s => s + 1))} aria-label="Next moment">
          {cur ? <StoryText text={cur.text} tributes={T} />
            : gong && stepNow === -1 ? 'They run. Some toward the horn, some for the trees.'
              : gong && stepNow >= n ? `${deaths ? `${deaths} cannon${deaths > 1 ? 's' : ''} will fire when it's over.` : 'Not a single cannon. The Capitol is disappointed.'} The Games have begun.`
                : caption}
        </div>
        {!readOnly && (
          <div className="d-flex justify-content-center gap-2 mt-2 flex-wrap">
            {!gong && left > 10 && <button className="btn btn-sm btn-outline-gold" onClick={() => { if (mine && mine.at > 10) boomNow(); setLeft(10); }}>Skip to the last 10</button>}
            {!gong && <button className="btn btn-sm btn-crimson" onClick={() => setLeft(0)}>Sound the gong now</button>}
            {gong && stepNow >= -1 && stepNow < n && <button className="btn btn-sm btn-outline-gold" onClick={() => setStep(s => s + 1)}>Next ›</button>}
            {gong && stepNow < n && <button className="btn btn-sm btn-link text-muted-capitol" onClick={skipToEnd}>Skip the bloodbath</button>}
          </div>
        )}
      </div>
    </div>
  );
}
