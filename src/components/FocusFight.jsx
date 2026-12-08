import React, { useEffect, useState } from 'react';
import { Portrait, StoryText, pressable } from './common.jsx';
import { presidentize } from '../engine/simulation.js';
import { DISTRICTS } from '../data/districts.js';
import { audio } from '../audio/audio.js';

// A main character's one-on-one fight: the arena falls away and only the two of them remain.
export default function FocusFight({ game, view, ev, auto, onDone, onDisable, readOnly = false }) {
  const T = game.tributes;
  const chips = view || T; // what the viewer has seen so far: no spoilers in the name chips
  const s = ev.spotlight;
  const a = T[s.a]; const b = T[s.b];
  const steps = [s.intro, ...s.beats, s.outcome].filter(Boolean);
  const [n, setN] = useState(1);
  const done = n >= steps.length;
  const dead = done ? ev.deaths.filter(id => id === a.id || id === b.id) : [];

  // The arena waits while a main character fights. Each beat stays up long enough to read
  // (about a quarter-second per word, never under three seconds), and the scene only closes
  // when the reader says so, even on auto-play. Tap the text to move on sooner.
  const readMs = text => Math.max(3000, String(text || '').split(/\s+/).length * 260);
  useEffect(() => {
    if (done) { if (ev.deaths.length) audio.cannons(ev.deaths.length, 900); return; }
    const id = setTimeout(() => setN(x => x + 1), readMs(steps[n - 1]));
    return () => clearTimeout(id);
  }, [n, done]);

  const side = (t, other) => (
    <div className={`focus-side ${dead.includes(t.id) ? 'fallen' : done && !dead.includes(t.id) && dead.includes(other.id) ? 'won' : ''}`} style={{ '--dc': DISTRICTS[t.district]?.color }}>
      <Portrait t={t} size={128} className="focus-portrait" />
      <div className="font-display text-gold-pale mt-2 small">{t.name.replace(/ \(unnamed\)$/, '')}</div>
      <div className="tiny text-muted-capitol">District {t.district}{game.settings.mainCharacters.includes(t.id) ? ' · ★' : ''}</div>
    </div>
  );

  return (
    <div className="focus-overlay" role="dialog" aria-label="Fight scene">
      <div className="focus-box">
        <div className="focus-bug">● LIVE · CAPITOL TV · FEATURED FIGHT{auto ? ' · AUTO-PLAY PAUSED' : ''}</div>
        <div className="focus-duel">
          {side(a, b)}
          <div className="focus-vs">VS</div>
          {side(b, a)}
        </div>
        <div className="focus-text" {...pressable(() => !done && setN(x => x + 1))} title="Tap to continue">
          {steps.slice(0, n).map((x, i) => (
            <p key={i} className={`story-line fade-in ${i === steps.length - 1 && done ? 'focus-outcome' : ''}`}><StoryText text={presidentize(game, x)} tributes={chips} /></p>
          ))}
        </div>
        <div className="d-flex gap-2 justify-content-center flex-wrap mt-2">
          {!done && <button className="btn btn-outline-gold btn-sm" onClick={() => setN(x => x + 1)}>Next ›</button>}
          {!done && <button className="btn btn-link btn-sm text-muted-capitol" onClick={() => setN(steps.length)}>Skip to the outcome</button>}
          {done && !readOnly && <button className="btn btn-gold" onClick={onDone}>{auto ? 'Back to the arena (auto-play resumes)' : 'Back to the arena'}</button>}
          {done && readOnly && <div className="tiny text-muted-capitol">The host will take everyone back to the arena.</div>}
          {!readOnly && <button className="btn btn-link btn-sm text-muted-capitol" onClick={onDisable}>Stop showing fight scenes</button>}
        </div>
      </div>
    </div>
  );
}
