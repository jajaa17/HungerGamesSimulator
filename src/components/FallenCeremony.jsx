import React, { useEffect, useRef, useState } from 'react';
import { ordinal } from '../engine/simulation.js';
import { Portrait, Seal } from './common.jsx';
import { audio } from '../audio/audio.js';

// One short line on how a tribute died, with an icon, for the sky and the recaps.
export function deathInfo(game, t) {
  const d = t.death || {};
  const killer = d.killer != null ? game.tributes[d.killer] : null;
  const c = (d.cause || '').toLowerCase();
  const m = (d.memoir || '').toLowerCase();
  const icon = /poison|nightlock|berries/.test(c + m) ? '☠️' : /mutt|jabberjay|monkey|tracker|wasp/.test(c + m) ? '🐺'
    : /mine|plate/.test(c) ? '💣' : /trap/.test(c) ? '🪤' : /snow|president/.test(c) ? '🌹'
    : /dehydration|starvation/.test(c) ? '🥀' : /infect|illness|fever/.test(c) ? '🤒'
    : /fire|flood|wave|fog|storm|lightning|quake|avalanche|cold|heat|volcano|hazard/.test(c + m) ? '🌋'
    : killer ? '🗡️' : '💀';
  let how = d.memoir && d.memoir !== d.cause ? d.memoir : d.cause || 'died';
  if (killer) how = how.replace(/^killed by .*$/i, 'killed');
  how = how.charAt(0).toUpperCase() + how.slice(1);
  const when = d.phase === 'pre' || d.day === 0 ? 'Before the arena' : d.phaseLabel || `Day ${d.day}`;
  return { icon, how, killer, when, place: d.placement };
}

// The nightly projection in the sky, timed to the Fallen Tributes music. The song has a quiet
// opening, a breath at ~28s, then a deep boom every ~3.3s from 33.0s to 108.9s (measured from the
// track). Each face lands on a boom, like a cannon. The first night opens with the full Panem
// introduction over the song's opening; later nights start just before the first boom.
// The booms, measured from the track (seconds).
const BOOMS = [33.02, 36.52, 39.82, 43.12, 45.98, 49.67, 52.99, 56.26, 59.54, 62.46, 66.15, 69.43, 72.7, 75.58, 79.27, 82.57, 85.84, 88.96, 92.44, 95.71, 99.01, 102.28, 105.58];
const FIRST_BOOM = BOOMS[0];
const SHORT_START = 25.5;     // where later nights begin the song
// Too many faces for one pass: the song loops seamlessly from just before the boom at 105.58s
// back to just before the boom at 39.82s (20 bars), so every face still lands on a boom.
const LOOP_LEN = BOOMS[22] - BOOMS[2];
const LOOP_END = BOOMS[22] - 0.05;
// The k-th boom on the (possibly looped) timeline.
const boom = k => (k < BOOMS.length ? BOOMS[k] : BOOMS[3 + ((k - 23) % 20)] + LOOP_LEN * (1 + Math.floor((k - 23) / 20)));
const INTRO = [               // the Panem introduction, on the first night only
  { at: 0.9, kind: 'seal', title: 'PANEM', sub: 'Panem today. Panem tomorrow. Panem forever.' },
  { at: 8.2, kind: 'text', title: 'THE DARK DAYS', sub: 'Long ago the thirteen districts rose against the Capitol that fed and protected them. Twelve were defeated. The thirteenth was destroyed.' },
  { at: 15.6, kind: 'text', title: 'THE TREATY', sub: 'So that it may never happen again, every year each district offers up a boy and a girl to fight to the death. The {n} Hunger Games.' },
  { at: 22.4, kind: 'text', title: 'THE CAPITOL REMEMBERS', sub: 'Every night the sky shows the faces of the fallen, so that no one forgets the price of peace.' },
];

export default function FallenCeremony({ game, ceremony, onDone, speed = 2 }) {
  const fallen = ceremony.fallen.map(id => game.tributes[id]);
  const n = fallen.length;
  const firstNight = ceremony.day <= 1 || game.ceremonies?.[0] === ceremony;
  const from = firstNight ? 0 : SHORT_START;
  // One face per boom; at high speed, one every half bar (the off-beat faces get their own cannon).
  const half = speed >= 3;
  const faceAt = i => (!half ? boom(i) : i % 2 === 0 ? boom(i / 2) : (boom((i - 1) / 2) + boom((i + 1) / 2)) / 2);
  const closeAt = faceAt(n) + (n ? 0 : 0.4);
  const endAt = closeAt + (n ? 4 : 5);
  const [now, setNow] = useState(from);
  const clock = useRef({ t0: performance.now(), base: from });
  const loops = useRef(0);
  const lastFace = useRef(-1);
  const playing = useRef(false);

  useEffect(() => {
    audio.playMusic('fallen', { fadeMs: firstNight ? 1500 : 600, start: from });
    return () => audio.stopMusic(1800);
  }, []);

  // The song is the clock when it is playing; otherwise a timer keeps the same schedule.
  useEffect(() => {
    let raf;
    const tick = () => {
      const a = audio.musicKey === 'fallen' && audio.music && !audio.music.paused && audio.music.currentTime > 0.05 ? audio.music : null;
      playing.current = !!a;
      let t;
      if (a) {
        // Extend the song: jump back 20 bars while faces are still waiting.
        if (a.currentTime >= LOOP_END && a.currentTime < LOOP_END + 1 && closeAt - loops.current * LOOP_LEN > 109.5) {
          try { a.currentTime -= LOOP_LEN; loops.current += 1; } catch { /* ignore */ }
        }
        t = a.currentTime + loops.current * LOOP_LEN;
        clock.current = { t0: performance.now(), base: t };
      } else t = clock.current.base + (performance.now() - clock.current.t0) / 1000;
      setNow(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => { if (now >= endAt) onDone?.(); }, [now >= endAt]);

  const skipIntro = () => {
    const to = FIRST_BOOM - 1.2;
    loops.current = 0;
    clock.current = { t0: performance.now(), base: to };
    if (audio.musicKey === 'fallen' && audio.music) { try { audio.music.currentTime = to; } catch { /* ignore */ } }
    setNow(to);
  };

  let faceIdx = -1;
  if (now >= FIRST_BOOM && now < closeAt) { faceIdx = 0; while (faceIdx < n - 1 && now >= faceAt(faceIdx + 1)) faceIdx++; }
  const t = faceIdx >= 0 ? fallen[faceIdx] : null;
  // Every face gets a boom: the song's own on the beat, a cannon when the song has none there.
  useEffect(() => {
    if (faceIdx < 0 || faceIdx === lastFace.current) return;
    lastFace.current = faceIdx;
    const onSongBoom = playing.current && (!half || faceIdx % 2 === 0);
    if (!onSongBoom) audio.cannon();
  }, [faceIdx]);
  const day = ceremony.day;
  const intro = firstNight ? [...INTRO].reverse().find(x => now >= x.at) : null;
  const titleCard = now >= 28.4 && now < FIRST_BOOM;
  const num = ordinal(game.settings.gameNumber);

  return (
    <div className="ceremony" onClick={e => e.stopPropagation()}>
      <div className="stars" />
      <div className="searchlight l1" /><div className="searchlight l2" /><div className="searchlight l3" />
      {onDone && (
        <div className="ceremony-btns">
          {now < FIRST_BOOM - 1.5 && <button className="btn btn-sm btn-outline-gold" onClick={skipIntro}>Skip intro ⏩</button>}
          <button className="btn btn-sm btn-outline-gold" onClick={onDone}>Skip ⏭</button>
        </div>
      )}
      <div className="sky-screen">
        {now < FIRST_BOOM && !titleCard && (
          <div key={intro?.at ?? 'seal'} className="fallen-face">
            <Seal size={intro && intro.kind !== 'seal' ? 120 : 190} className="sky-seal" />
            {intro ? (
              <>
                <div className="sky-title mt-3 fs-5">{intro.title}</div>
                <div className="text-muted-capitol font-serif fst-italic mt-2 intro-sub">{intro.sub.replace('{n}', num)}</div>
              </>
            ) : (
              <div className="text-muted-capitol font-serif fst-italic mt-3">The anthem plays. Every face in the arena turns to the sky.</div>
            )}
          </div>
        )}
        {titleCard && (
          <div key="title" className="fallen-face">
            <Seal size={150} className="sky-seal" />
            <div className="sky-title mt-3 fs-5">THE FALLEN · DAY {day}</div>
            <div className="text-muted-capitol font-serif fst-italic mt-2">{n ? `${n} face${n > 1 ? 's' : ''} in the sky tonight.` : 'The sky waits.'}</div>
          </div>
        )}
        {t && (
          <div key={t.id} className="fallen-face boom">
            <div className="holo"><Portrait t={t} size={260} /></div>
            <div className="fallen-district mt-3">DISTRICT {t.district}</div>
            <div className="fallen-name">{t.name.replace(/ \(unnamed\)$/, '').toUpperCase()}</div>
            <DeathPlaque game={game} t={t} />
            <div className="tiny text-muted-capitol mt-1">{faceIdx + 1} of {n}</div>
          </div>
        )}
        {now >= closeAt && (
          <div key="close" className="fallen-face">
            {n === 0 ? (
              <>
                <Seal size={160} className="sky-seal" />
                <div className="sky-title mt-3">NO TRIBUTES FELL TODAY</div>
                <div className="text-muted-capitol font-serif fst-italic mt-2">The Gamemakers will not allow another quiet day.</div>
              </>
            ) : (
              <>
                <Seal size={140} className="sky-seal" />
                <div className="sky-title mt-3">PANEM TODAY · PANEM TOMORROW · PANEM FOREVER</div>
                <div className="text-muted-capitol font-serif fst-italic mt-2">The seal fades. The arena goes dark.</div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function DeathPlaque({ game, t, compact }) {
  const i = deathInfo(game, t);
  return (
    <div className={`death-plaque${compact ? ' compact' : ''}`}>
      <span className="dp-icon">{i.icon}</span>
      <div className="dp-text">
        <div className="dp-how">{i.how}</div>
        <div className="dp-meta">
          {i.killer && <span className="dp-killer"><Portrait t={i.killer} size={18} round /> by {i.killer.name.replace(/ \(unnamed\)$/, '')} <span className="dp-d">D{i.killer.district}</span></span>}
          <span>{i.when}{i.place ? ` · #${i.place}` : ''}</span>
        </div>
      </div>
    </div>
  );
}
