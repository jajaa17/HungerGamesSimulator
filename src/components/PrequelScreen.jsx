import React, { useEffect, useState } from 'react';
import { audio } from '../audio/audio.js';
import { Portrait, StoryText, pressable } from './common.jsx';
import HScroll from './HScroll.jsx';
import { DISTRICTS } from '../data/districts.js';
import { presidentize } from '../engine/simulation.js';
import ParadeShow from './ParadeShow.jsx';
import ReapingStage from './ReapingStage.jsx';
import InterviewStage from './InterviewStage.jsx';
import { finishInterviews } from '../engine/prequel.js';

export default function PrequelScreen({ game, stages, onEnterArena, initialIdx = 0, onStage, onSave, onChange, readOnly = false, remoteIdx = null }) {
  const [idx, setIdx] = useState(Math.min(remoteIdx ?? initialIdx, stages.length - 1));
  // Watching a friend's Games: follow the host's stage.
  useEffect(() => { if (remoteIdx != null && remoteIdx !== idx) setIdx(Math.min(remoteIdx, stages.length - 1)); }, [remoteIdx]);
  useEffect(() => { onStage?.(idx); }, [idx]);
  // The parade music starts downloading while the Reaping plays; the night music once the parade is on.
  useEffect(() => { const k = stages[idx]?.key; audio.preload(k === 'reaping' || k === 'goodbyes' ? 'parade' : 'fallen'); }, [idx]);
  const [shown, setShown] = useState(0);
  const [, bump] = useState(0);
  const stage = stages[idx];
  const custom = stage.key === 'reaping' || stage.key === 'interviews';
  const enterArena = () => {
    stages.forEach(s => { if (s.key === 'interviews' && !s.closed) finishInterviews(game, s); });
    onEnterArena();
  };
  const T = game.tributes;

  useEffect(() => {
    setShown(0);
  }, [idx]);

  useEffect(() => {
    if (custom || shown >= stage.events.length) return;
    const delay = stage.key === 'parade' ? 2600 : stage.events.length > 30 ? 160 : 420;
    const id = setTimeout(() => setShown(s => s + 1), delay);
    return () => clearTimeout(id);
  }, [shown, stage]);

  const districts = [...new Set(T.map(t => t.district))].sort((a, b) => a - b);
  const last = idx === stages.length - 1;

  return (
    <div className="container-xl py-4">
      <div className="stepper mb-4">
        {stages.map((s, i) => (
          <div key={s.key} className={`step ${i === idx ? 'active' : i < idx ? 'done' : ''} ${readOnly ? '' : 'cursor-pointer'}`} {...pressable(() => setIdx(i), !readOnly)} aria-current={i === idx ? 'step' : undefined}>{s.title.replace(' with Caesar Flickerman', '')}</div>
        ))}
        <div className="step">The Arena</div>
      </div>

      <div className="text-center mb-4">
        <h1 className="font-display text-gold mb-1 h2">{stage.title}</h1>
        <p className="font-serif fst-italic text-gold-pale fs-5 mb-0">{presidentize(game, stage.subtitle)}</p>
      </div>

      {stage.key === 'parade' && <ParadeShow game={game} stage={stage} />}

      {stage.key === 'reaping' && <ReapingStage key={idx} game={game} stage={stage} onDone={() => setIdx(idx + 1)} />}
      {stage.key === 'interviews' && <div className={readOnly ? 'watch-ro' : ''}><InterviewStage game={game} stage={stage} onChange={() => { bump(x => x + 1); onChange?.(); }} onDone={enterArena} /></div>}

      {!custom && <>
      <HScroll className={stage.events.length > 6 ? 'two-rows' : 'one-row'} label={stage.title}>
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
      </>}

      {!readOnly && <div className="d-flex justify-content-center gap-2 mt-3 flex-wrap">
        {!custom && shown < stage.events.length && <button className="btn btn-outline-gold" onClick={() => setShown(stage.events.length)}>Show all</button>}
        {idx > 0 && <button className="btn btn-outline-gold" onClick={() => setIdx(idx - 1)}>← Back</button>}
        {!last && <button className={`btn ${custom ? 'btn-outline-gold' : 'btn-gold'}`} onClick={() => setIdx(idx + 1)}>Next: {stages[idx + 1].title.replace(' with Caesar Flickerman', '')} →</button>}
        {last && !custom && <button className="btn btn-crimson btn-lg" onClick={enterArena}>Rise into the Arena</button>}
        <button className="btn btn-link text-muted-capitol" onClick={enterArena}>Skip to the arena</button>
        {onSave && <button className="btn btn-link text-muted-capitol" onClick={onSave}>💾 Save</button>}
      </div>}
    </div>
  );
}
