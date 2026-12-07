import React, { useEffect, useState } from 'react';
import { Portrait, StoryText, Seal } from './common.jsx';
import HScroll from './HScroll.jsx';
import { DISTRICTS } from '../data/districts.js';
import { presidentize } from '../engine/simulation.js';
import { audio } from '../audio/audio.js';

export default function PrequelScreen({ game, stages, onEnterArena }) {
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(0);
  const stage = stages[idx];
  const T = game.tributes;

  useEffect(() => {
    setShown(0);
    if (stage.music === 'parade') audio.playMusic('parade', { loop: true });
    else if (audio.musicKey === 'parade') audio.stopMusic(1500);
  }, [idx]);
  useEffect(() => () => { if (audio.musicKey === 'parade') audio.stopMusic(800); }, []);

  useEffect(() => {
    if (shown >= stage.events.length) return;
    const delay = stage.events.length > 30 ? 160 : 420;
    const id = setTimeout(() => setShown(s => s + 1), delay);
    return () => clearTimeout(id);
  }, [shown, stage]);

  const districts = [...new Set(T.map(t => t.district))].sort((a, b) => a - b);
  const last = idx === stages.length - 1;

  return (
    <div className="container-xl py-4">
      <div className="stepper mb-4">
        {stages.map((s, i) => (
          <div key={s.key} className={`step ${i === idx ? 'active' : i < idx ? 'done' : ''} cursor-pointer`} onClick={() => setIdx(i)}>{s.title.replace(' with Caesar Flickerman', '')}</div>
        ))}
        <div className="step">The Arena</div>
      </div>

      <div className="text-center mb-4">
        <h2 className="font-display text-gold mb-1">{stage.title}</h2>
        <p className="font-serif fst-italic text-gold-pale fs-5 mb-0">{presidentize(game, stage.subtitle)}</p>
      </div>

      {stage.key === 'parade' && (
        <div className="parade-stage mb-4">
          <div className="parade-crowd" />
          {districts.map((d, i) => {
            const fire = d === 12 && T.some(t => t.district === 12 && t.name === 'Katniss Everdeen');
            return (
              <div key={d} className={`chariot ${fire ? 'fire' : ''}`} style={{ '--dc': DISTRICTS[d]?.color, animationDelay: `${i * 1.1}s`, left: -140 }}>
                <div className="horse" /><div className="horse" /><div className="car">{d}</div>
              </div>
            );
          })}
        </div>
      )}

      {stage.key === 'interviews' && (
        <div className="d-flex justify-content-center mb-3 opacity-50"><Seal size={70} /></div>
      )}

      <HScroll className={stage.events.length > 6 ? 'two-rows' : 'one-row'}>
        {stage.events.slice(0, shown).map((e, i) => {
          const people = e.ids.map(id => T[id]).filter(Boolean);
          return (
            <div key={i}>
              <div className="capitol-panel story-card compact d-flex gap-2 align-items-start" style={e.district ? { borderLeft: `3px solid ${DISTRICTS[e.district]?.color}` } : undefined}>
                {e.score != null ? <div className="score-badge">{e.score}</div> : null}
                <div className="d-flex gap-1 flex-shrink-0">
                  {people.slice(0, stage.key === 'parade' ? 4 : 2).map(t => <Portrait key={t.id} t={t} size={44} />)}
                </div>
                <div className="flex-fill">
                  {e.tag && <span className={`ev-badge ev-${e.tag} me-2`}>{e.tag}</span>}
                  {e.district && <span className="ev-badge ev-gamemaker me-2">District {e.district}</span>}
                  <div className="story-line mt-1"><StoryText text={presidentize(game, e.text)} tributes={T} /></div>
                </div>
              </div>
            </div>
          );
        })}
      </HScroll>
      <div className="text-center tiny text-muted-capitol mt-1">{shown} of {stage.events.length}</div>

      <div className="d-flex justify-content-center gap-2 mt-3 flex-wrap">
        {shown < stage.events.length && <button className="btn btn-outline-gold" onClick={() => setShown(stage.events.length)}>Show all</button>}
        {idx > 0 && <button className="btn btn-outline-gold" onClick={() => setIdx(idx - 1)}>← Back</button>}
        {!last && <button className="btn btn-gold" onClick={() => setIdx(idx + 1)}>Next: {stages[idx + 1].title.replace(' with Caesar Flickerman', '')} →</button>}
        {last && <button className="btn btn-crimson btn-lg" onClick={onEnterArena}>Rise into the Arena</button>}
        <button className="btn btn-link text-muted-capitol" onClick={onEnterArena}>Skip to the arena</button>
      </div>
    </div>
  );
}
