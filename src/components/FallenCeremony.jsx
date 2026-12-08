import React, { useEffect, useState } from 'react';
import { Portrait, Seal } from './common.jsx';
import { audio } from '../audio/audio.js';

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
