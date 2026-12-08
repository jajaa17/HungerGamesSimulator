import React, { useEffect, useRef, useState } from 'react';
import { Portrait } from './common.jsx';
import { DISTRICTS } from '../data/districts.js';
import { audio } from '../audio/audio.js';

// The Tribute Parade, timed to the parade song:
//   0:00  the crowd fills City Circle, searchlights sweep
//   0:14  the doors of the Remake Center open and the chariots roll out, district by district
//   0:46  the drums hit: one close-up per tribute, one per drumbeat
//   end   every chariot stops beneath the President's balcony
// Time comes from the music itself, so the pictures stay on the beat. With sound off,
// a clock stands in for the song.
const ROLL_OUT = 14;
const DRUMS = 46.6;
const BEAT = 1.52; // measured from the track: the drums land about every 1.5 seconds
const SONG_END = 118;

export default function ParadeShow({ game, stage }) {
  const T = game.tributes;
  // Only the chariots themselves: the crash and body-double cards also name a district.
  const rows = stage.events.filter(e => e.district && e.costume !== undefined && !e.tag);
  const order = rows.flatMap(e => e.ids);
  const beat = Math.min(BEAT, (SONG_END - DRUMS) / Math.max(1, order.length));
  const closeEnd = DRUMS + order.length * beat;
  const rideGap = (DRUMS - ROLL_OUT - 6) / Math.max(1, rows.length);
  const rideTime = Math.max(7, rideGap * 3);

  const [t, setT] = useState(0);
  const clock = useRef({ start: performance.now(), offset: 0 });

  useEffect(() => {
    audio.playMusic('parade', { loop: false, fadeMs: 400 });
    clock.current = { start: performance.now(), offset: 0 };
    const id = setInterval(() => {
      const a = audio.musicKey === 'parade' ? audio.music : null;
      if (a && a.ended) setT(Math.max(closeEnd + 1, a.duration || 0));
      else if (a && !a.paused && a.currentTime > 0) setT(a.currentTime);
      else setT(clock.current.offset + (performance.now() - clock.current.start) / 1000);
    }, 60);
    return () => { clearInterval(id); if (audio.musicKey === 'parade') audio.stopMusic(900); };
  }, []);

  const seek = sec => {
    clock.current = { start: performance.now(), offset: sec };
    const a = audio.musicKey === 'parade' ? audio.music : null;
    if (a) { try { a.currentTime = sec; if (a.paused && audio.enabled && audio.unlocked) a.play().catch(() => {}); } catch { /* not loaded yet */ } }
    else if (audio.enabled && audio.unlocked) { audio.playMusic('parade', { loop: false, fadeMs: 300 }); }
    setT(sec);
  };

  const phase = t < ROLL_OUT ? 'crowd' : t < DRUMS ? 'ride' : t < closeEnd ? 'close' : 'finale';
  const ci = Math.floor((t - DRUMS) / beat);
  const close = phase === 'close' ? T[order[ci]] : null;
  const closeRow = close ? rows.find(e => e.ids.includes(close.id)) : null;

  return (
    <div className={`parade-show mb-3 phase-${phase}`}>
      <div className="parade-stage">
        <div className="parade-crowd" />
        <div className="parade-lights"><i /><i /><i /></div>
        {phase === 'crowd' && (
          <div className="parade-caption fade-in">
            <div className="font-display text-gold">CITY CIRCLE</div>
            <div className="font-serif fst-italic text-gold-pale">The crowd is on its feet. The doors of the Remake Center are about to open...</div>
            <div className="parade-count tiny text-muted-capitol">{Math.max(0, Math.ceil(ROLL_OUT - t))}</div>
          </div>
        )}
        {phase === 'ride' && rows.map((e, i) => {
          const k = (t - ROLL_OUT - i * rideGap) / rideTime;
          if (k < 0 || k > 1) return null;
          const tr = e.ids.map(id => T[id]);
          return (
            <div key={`c${i}`} className={`chariot2 ${e.fire ? 'fire' : ''}`} style={{ '--dc': DISTRICTS[e.district]?.color, left: `${-25 + k * 140}%` }}>
              <div className="riders">{tr.map(x => <Portrait key={x.id} t={x} size={30} />)}</div>
              <div className="d-flex align-items-end gap-1"><div className="horse" /><div className="horse" /><div className="car">{e.district}</div></div>
            </div>
          );
        })}
        {phase === 'ride' && (() => {
          // Name the chariot nearest the centre of the screen.
          let e = null, best = 9;
          rows.forEach((row, i) => { const k = (t - ROLL_OUT - i * rideGap) / rideTime; const dist = Math.abs(k - 0.45); if (k >= 0 && k <= 1 && dist < best) { best = dist; e = row; } });
          return e ? <div className="parade-lower" key={e.district}><span style={{ color: DISTRICTS[e.district]?.color }}>DISTRICT {e.district}</span> · {DISTRICTS[e.district]?.industry}</div> : null;
        })()}
        {close && (
          <div className="closeup" key={close.id} style={{ '--dc': DISTRICTS[close.district]?.color }}>
            <div className="drum-ring" />
            <Portrait t={close} size={150} className="closeup-portrait" />
            <div className="closeup-text">
              <div className="font-display closeup-name">{close.name.replace(/ \(unnamed\)$/, '')}</div>
              <div className="tiny closeup-district">DISTRICT {close.district} · {DISTRICTS[close.district]?.industry?.toUpperCase()}</div>
              {closeRow?.costume && <div className="font-serif fst-italic text-gold-pale closeup-costume">{closeRow.costume}</div>}
            </div>
          </div>
        )}
        {phase === 'finale' && (
          <div className="parade-finale fade-in">
            <div className="finale-faces">{order.map(id => <Portrait key={id} t={T[id]} size={order.length > 30 ? 22 : 30} />)}</div>
            <div className="font-serif fst-italic text-gold-pale mt-2">The chariots circle City Circle and come to rest beneath the President's balcony.</div>
          </div>
        )}
        <div className="parade-bug">● LIVE · {phase === 'close' ? `${ci + 1} / ${order.length}` : 'CAPITOL TV'}</div>
      </div>
      <div className="d-flex justify-content-center gap-2 mt-2 flex-wrap">
        <button className="btn btn-sm btn-outline-gold" onClick={() => seek(0)}>↺ Replay parade</button>
        {t < ROLL_OUT && <button className="btn btn-sm btn-outline-gold" onClick={() => seek(ROLL_OUT)}>Chariots out ›</button>}
        {t < DRUMS && <button className="btn btn-sm btn-outline-gold" onClick={() => seek(DRUMS - 0.3)}>Close-ups ›</button>}
        {t < closeEnd && <button className="btn btn-sm btn-link text-muted-capitol" onClick={() => seek(closeEnd)}>Skip to the end</button>}
      </div>
    </div>
  );
}
