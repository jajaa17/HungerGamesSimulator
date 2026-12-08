import React, { useState } from 'react';
import { Portrait, StoryText, Seal } from './common.jsx';
import { ANGLES, COACHES, defaultAngle, resolveInterview, finishInterviews, closeInterviews } from '../engine/prequel.js';
import { presidentize } from '../engine/simulation.js';
import { DISTRICTS } from '../data/districts.js';
import HScroll from './HScroll.jsx';

const CROWD = {
  roar: { label: 'THE CROWD ROARS', emoji: '🎉', color: '#f3c74a' },
  cheer: { label: 'CHEERS', emoji: '👏', color: '#8fd18f' },
  polite: { label: 'POLITE APPLAUSE', emoji: '🙂', color: '#c9b26b' },
  boo: { label: 'BOOS', emoji: '👎', color: '#e06363' },
};

// One tribute at a time on Caesar Flickerman's stage. The player can coach each one.
export default function InterviewStage({ game, stage, onDone, onChange }) {
  const T = game.tributes;
  const done = stage.events.filter(e => e.interview);
  const idx = done.length;
  const order = stage.order;
  const current = idx < order.length ? T[order[idx]] : null;
  const [angle, setAngle] = useState('auto');
  const [coach, setCoach] = useState('none');
  const [result, setResult] = useState(null);
  const favored = game.settings.favoredDistricts || (game.settings.favoredDistricts = []);
  const toggleFav = d => { game.settings.favoredDistricts = favored.includes(d) ? favored.filter(x => x !== d) : [...favored, d]; onChange(); };

  const goLive = () => {
    const res = resolveInterview(game, current, angle, coach);
    stage.events.push({ text: res.text, ids: [current.id], interview: res });
    setResult(res);
    onChange();
  };
  const next = () => { setResult(null); setAngle('auto'); setCoach('none'); if (idx >= order.length) closeInterviews(game, stage); onChange(); };
  const finishAll = () => { finishInterviews(game, stage); setResult(null); onChange(); };

  const showing = result ? T[result.id] : current;
  const suggested = current ? ANGLES[defaultAngle({ ...game, rng: { pick: a => a[0] } }, current)]?.label : '';

  return (
    <div>
      <div className="capitol-panel p-3 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="tiny text-muted-capitol me-1">Capitol favourites:</span>
          {[...new Set(T.map(t => t.district))].sort((a, b) => a - b).map(d => (
            <button key={d} className={`btn btn-sm ${favored.includes(d) ? 'btn-gold' : 'btn-outline-gold'}`} style={favored.includes(d) ? {} : { borderColor: DISTRICTS[d].color + '66' }} onClick={() => toggleFav(d)}>D{d}</button>
          ))}
        </div>
      </div>

      {showing && !stage.closed && (
        <div className="interview-stage capitol-panel p-3 p-md-4 mb-3">
          <div className="stage-lights" />
          <div className="row g-3 align-items-center position-relative">
            <div className="col-md-4 text-center">
              <Portrait t={showing} size={170} className="interview-portrait" />
              <div className="font-display text-gold-pale mt-2">{showing.name.replace(/ \(unnamed\)$/, '')}</div>
              <div className="tiny text-muted-capitol">District {showing.district} · training score {showing.trainingScore}{favored.includes(showing.district) ? ' · ★ Capitol favourite' : ''}</div>
              <div className="tiny text-muted-capitol mt-1">Interview {Math.min(idx + (result ? 0 : 1), order.length)} of {order.length}</div>
            </div>
            <div className="col-md-8">
              <div className="font-serif fst-italic text-gold-pale mb-2">“{result ? 'Ladies and gentlemen, give it up for ' + showing.name.replace(/ \(unnamed\)$/, '') + '!' : `And now, from District ${showing.district}...`}” <span className="tiny text-muted-capitol">· Caesar Flickerman</span></div>
              {!result ? (
                <>
                  <div className="row g-2 mb-2">
                    <div className="col-sm-6">
                      <label className="form-label tiny text-muted-capitol mb-1">Angle</label>
                      <select className="form-select form-select-sm" aria-label="Interview angle" value={angle} onChange={e => setAngle(e.target.value)}>
                        {Object.entries(ANGLES).map(([k, a]) => <option key={k} value={k}>{k === 'auto' ? `Mentor decides (${suggested})` : a.label}</option>)}
                      </select>
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label tiny text-muted-capitol mb-1">Coaching</label>
                      <select className="form-select form-select-sm" aria-label="Coaching" value={coach} onChange={e => setCoach(e.target.value)}>
                        {Object.entries(COACHES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="d-flex gap-2 flex-wrap">
                    <button className="btn btn-crimson" onClick={goLive}>🎙 Go live</button>
                    <button className="btn btn-outline-gold" onClick={finishAll}>Run the rest automatically</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="story-line mb-3"><StoryText text={presidentize(game, result.text)} tributes={T} /></div>
                  <div className="crowd-meter mb-1"><span style={{ width: `${result.score}%`, background: CROWD[result.crowd].color }} /></div>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="font-display crowd-label" style={{ color: CROWD[result.crowd].color }}>{CROWD[result.crowd].emoji} {CROWD[result.crowd].label}</span>
                    <span className="tiny text-muted-capitol">{result.angleLabel} · sponsors {result.delta >= 0 ? '+' : ''}{result.delta}</span>
                  </div>
                  <div className="crowd-burst" key={result.id}>{Array.from({ length: 10 }).map((_, i) => <span key={i} style={{ '--i': i }}>{CROWD[result.crowd].emoji}</span>)}</div>
                  <button className="btn btn-gold mt-3" onClick={next}>{idx >= order.length ? 'End the broadcast' : 'Next tribute ›'}</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {done.length > 0 && (
        <>
          <div className="panel-title text-gold small mb-2">{stage.closed ? 'THE NIGHT\'S INTERVIEWS' : 'ALREADY ON AIR'}</div>
          <HScroll className="one-row" label="Interviews">
            {[...done].reverse().map((e, i) => {
              const t = T[e.ids[0]]; const c = CROWD[e.interview.crowd];
              return (
                <div key={i} className="capitol-panel story-card compact d-flex gap-2">
                  <Portrait t={t} size={44} />
                  <div className="min-w-0">
                    <div className="tiny" style={{ color: c.color }}>{c.emoji} {c.label} · {e.interview.angleLabel}</div>
                    <div className="small"><StoryText text={presidentize(game, e.text)} tributes={T} /></div>
                  </div>
                </div>
              );
            })}
          </HScroll>
        </>
      )}

      {stage.closed && (
        <div className="text-center mt-3">
          {stage.events.filter(e => e.tag === 'defiance').map((e, i) => <div key={i} className="story-line mb-3"><StoryText text={presidentize(game, e.text)} tributes={T} /></div>)}
          <div className="d-flex justify-content-center mb-2 opacity-50"><Seal size={60} /></div>
          <button className="btn btn-crimson btn-lg" onClick={onDone}>Rise into the Arena</button>
        </div>
      )}
    </div>
  );
}
