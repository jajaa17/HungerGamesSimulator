import React, { useEffect, useMemo, useState } from 'react';
import { Portrait, StoryText } from './common.jsx';
import { DISTRICTS } from '../data/districts.js';
import { presidentize } from '../engine/simulation.js';

// Reaping Day: district by district, the escort draws each name from the glass ball.
export default function ReapingStage({ game, stage, onDone }) {
  const T = game.tributes;
  const groups = useMemo(() => {
    const m = new Map();
    stage.events.forEach(e => { if (e.district) { if (!m.has(e.district)) m.set(e.district, []); m.get(e.district).push(e); } });
    return [...m.entries()];
  }, [stage]);
  const intro = stage.events.filter(e => !e.district);
  const [di, setDi] = useState(0);
  const [drawn, setDrawn] = useState(0);
  const [auto, setAuto] = useState(false);
  const [d, list] = groups[di] || [];
  const finishedDistrict = drawn >= (list?.length || 0);
  const last = di >= groups.length - 1;

  useEffect(() => { setDrawn(0); }, [di]);
  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(() => {
      if (!finishedDistrict) setDrawn(x => x + 1);
      else if (!last) setDi(x => x + 1);
      else setAuto(false);
    }, finishedDistrict ? 2200 : 2600);
    return () => clearTimeout(id);
  }, [auto, drawn, di, finishedDistrict, last]);

  if (!groups.length) return null;
  const color = DISTRICTS[d]?.color;

  return (
    <div>
      {intro.map((e, i) => e.quell ? (
        <div key={i} className="quell-card capitol-panel p-3 p-md-4 mb-3 text-center">
          <div className="quell-envelope">{e.quell.number}</div>
          <div className="font-display text-gold quell-title">{e.quell.title.toUpperCase()}</div>
          {e.quell.twist && <div className="tiny text-muted-capitol mb-1">{e.quell.twist}</div>}
          <p className="font-serif fs-5 text-gold-pale fst-italic mb-2">“{presidentize(game, e.quell.text)}”</p>
          <div className="tiny text-muted-capitol">· President {presidentize(game, 'Snow')} ·</div>
          {e.quell.slogan && <div className="font-display quell-slogan mt-2">{e.quell.slogan.replace(/"/g, '')}</div>}
        </div>
      ) : <div key={i} className="capitol-panel p-3 mb-3 story-line text-center"><StoryText text={presidentize(game, e.text)} tributes={T} /></div>)}

      <div className="reaping-stage capitol-panel p-3 p-md-4 mb-3" style={{ '--dc': color }}>
        <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
          <div className="font-display" style={{ color, letterSpacing: '.18em' }}>DISTRICT {d} · {DISTRICTS[d]?.industry?.toUpperCase()}</div>
          <div className="tiny text-muted-capitol">District {di + 1} of {groups.length}</div>
        </div>
        <div className="row g-3 align-items-center">
          <div className="col-md-4 text-center">
            <div className={`glass-ball ${!finishedDistrict ? 'stirring' : ''}`}>
              {Array.from({ length: 22 }).map((_, i) => <span key={i} className="slip" style={{ '--i': i, left: `${12 + (i * 37) % 70}%`, top: `${38 + (i * 23) % 46}%`, transform: `rotate(${(i * 47) % 180}deg)` }} />)}
            </div>
            <div className="font-serif fst-italic text-gold-pale mt-2">
              {drawn === 0 ? '"Happy Hunger Games! And may the odds be ever in your favour."' : finishedDistrict ? 'The tributes of District ' + d + ' shake hands.' : '"And now, the next name..."'}
            </div>
          </div>
          <div className="col-md-8">
            <div className="d-flex flex-column gap-2">
              {list.slice(0, drawn).map((e, i) => {
                const t = T[e.ids[0]];
                return (
                  <div key={i} className="reaped story-card d-flex gap-3 align-items-start">
                    <div className="slip-reveal"><Portrait t={t} size={64} /></div>
                    <div>
                      <div className="font-display text-gold-pale">{t.name.replace(/ \(unnamed\)$/, '')}</div>
                      <div className="story-line"><StoryText text={presidentize(game, e.text)} tributes={T} /></div>
                    </div>
                  </div>
                );
              })}
              {!finishedDistrict && (
                <button className="btn btn-gold align-self-start" onClick={() => setDrawn(x => x + 1)}>🎟 Draw {drawn === 0 ? 'the first' : 'the next'} name</button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="d-flex justify-content-center gap-2 flex-wrap">
        {di > 0 && <button className="btn btn-outline-gold" onClick={() => setDi(di - 1)}>‹ District {groups[di - 1][0]}</button>}
        {!last && <button className={`btn ${finishedDistrict ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setDi(di + 1)}>District {groups[di + 1][0]} ›</button>}
        <button className={`btn ${auto ? 'btn-crimson' : 'btn-outline-gold'}`} onClick={() => setAuto(a => !a)}>{auto ? '❚❚ Pause' : '▶ Play the Reaping'}</button>
        {last && finishedDistrict && <button className="btn btn-gold" onClick={onDone}>On to the Tribute Parade ›</button>}
      </div>
      <div className="d-flex justify-content-center mt-2">
        <div className="hscroll" style={{ maxWidth: '100%' }}>
          {groups.map(([dd], i) => (
            <button key={dd} className={`btn btn-sm ${i === di ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setDi(i)}>D{dd}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
