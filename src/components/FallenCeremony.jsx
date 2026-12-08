import React, { useEffect, useState } from 'react';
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

// The nightly projection in the sky: anthem, searchlights, the seal, then the faces of
// everyone who died that day, one by one.
export default function FallenCeremony({ game, ceremony, onDone, speed = 2 }) {
  const fallen = ceremony.fallen.map(id => game.tributes[id]);
  const per = [4200, 3600, 3000, 2400, 1700][speed] || 3000;
  const [step, setStep] = useState(-1); // -1 = seal intro, 0..n-1 = faces, n = closing

  useEffect(() => {
    audio.playMusic('fallen', { fadeMs: 1500 });
    return () => audio.stopMusic(1800);
  }, []);

  useEffect(() => {
    const n = fallen.length;
    if (step > n) { onDone?.(); return; }
    const wait = step === -1 ? 3200 : step === n ? (n ? 2600 : 4200) : per;
    const id = setTimeout(() => setStep(s => s + 1), wait);
    return () => clearTimeout(id);
  }, [step]);

  const t = step >= 0 && step < fallen.length ? fallen[step] : null;
  const day = ceremony.day;

  return (
    <div className="ceremony" onClick={e => e.stopPropagation()}>
      <div className="stars" />
      <div className="searchlight l1" /><div className="searchlight l2" /><div className="searchlight l3" />
      {onDone && <button className="btn btn-sm btn-outline-gold skip" onClick={onDone}>Skip ⏭</button>}
      <div className="sky-screen">
        {step === -1 && (
          <div>
            <Seal size={200} className="sky-seal" />
            <div className="sky-title mt-3 fs-5">THE FALLEN · DAY {day}</div>
            <div className="text-muted-capitol font-serif fst-italic mt-2">The anthem plays. Every face in the arena turns to the sky.</div>
          </div>
        )}
        {t && (
          <div key={t.id} className="fallen-face">
            <div className="holo"><Portrait t={t} size={260} /></div>
            <div className="fallen-district mt-3">DISTRICT {t.district}</div>
            <div className="fallen-name">{t.name.replace(/ \(unnamed\)$/, '').toUpperCase()}</div>
            <DeathPlaque game={game} t={t} />
            <div className="tiny text-muted-capitol mt-1">{step + 1} of {fallen.length}</div>
          </div>
        )}
        {step >= fallen.length && (
          <div className="fallen-face">
            {fallen.length === 0 ? (
              <>
                <Seal size={160} className="sky-seal" />
                <div className="sky-title mt-3">NO TRIBUTES FELL TODAY</div>
                <div className="text-muted-capitol font-serif fst-italic mt-2">The Gamemakers will not allow another quiet day.</div>
              </>
            ) : (
              <>
                <Seal size={140} className="sky-seal" />
                <div className="sky-title mt-3">PANEM TODAY · PANEM TOMORROW · PANEM FOREVER</div>
                <div className="text-muted-capitol font-serif fst-italic mt-2">{fallen.length} face{fallen.length > 1 ? 's' : ''} in the sky tonight. The seal fades. The arena goes dark.</div>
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
