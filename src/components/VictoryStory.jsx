import React, { useEffect, useMemo, useState } from 'react';
import { buildVictory, buildParade, buildVillage, answerQuestion, closeInterview, defaultAnswer, POST_ANSWERS } from '../engine/victory.js';
import { presidentize } from '../engine/simulation.js';
import { DISTRICTS } from '../data/districts.js';
import { Portrait, StoryText, pressable } from './common.jsx';
import { audio } from '../audio/audio.js';

const STEPS = [['recap', 'The Recap'], ['crowning', 'The Crowning'], ['interview', 'The Interview'], ['parade', 'The Victor\'s Parade'], ['village', 'Victors\' Village']];

// After the arena, one step at a time. State lives on game.victory so it is saved (and
// shared with anyone watching): { idx, answers, lines, closed, verdict }.
export default function VictoryStory({ game, onChange, readOnly = false, onDone }) {
  const g = game;
  const T = g.tributes;
  const vic = (g.victory ||= { idx: 0 });
  const [, force] = useState(0);
  const touch = () => { force(x => x + 1); onChange?.(); };
  const story = useMemo(() => buildVictory(g), [g]);
  const vs = g.victors.map(id => T[id]);
  const P = s => presidentize(g, s);
  const idx = vic.idx || 0;
  const key = STEPS[idx][0];
  const go = i => { if (readOnly) return; vic.idx = Math.max(0, Math.min(STEPS.length - 1, i)); touch(); };

  // The parade gets the parade song, from the drums.
  useEffect(() => {
    if (key === 'parade') audio.playMusic('parade', { start: 46.6, fadeMs: 1200 });
    else if (audio.musicKey === 'parade') audio.stopMusic(800);
  }, [key]);
  useEffect(() => () => { if (audio.musicKey === 'parade') audio.stopMusic(500); }, []);

  const qs = story.questions;
  const answered = qs.filter(q => vic.answers?.[q.key]);
  const nextQ = qs.find(q => !vic.answers?.[q.key]);
  const answer = k => { if (readOnly || !nextQ) return; answerQuestion(g, vic, nextQ, k); if (!qs.find(q => !vic.answers?.[q.key])) closeInterview(g, vic); touch(); };
  const autoAll = () => { if (readOnly) return; qs.forEach(q => { if (!vic.answers?.[q.key]) answerQuestion(g, vic, q, defaultAnswer(g, vs[0], q.key)); }); closeInterview(g, vic); touch(); };
  const parade = useMemo(() => buildParade(g), [g, vic.closed]);
  const village = useMemo(() => buildVillage(g), [g, vic.closed]);
  const canLove = vs.length > 1;

  return (
    <div className="capitol-panel p-3 p-md-4 mb-4 victory-story">
      <div className="stepper mb-3">
        {STEPS.map(([k, l], i) => <div key={k} className={`step ${i === idx ? 'active' : i < idx ? 'done' : ''} ${readOnly ? '' : 'cursor-pointer'}`} {...pressable(() => go(i), !readOnly)} aria-current={i === idx ? 'step' : undefined}>{l}</div>)}
      </div>

      {key === 'recap' && (
        <div>
          <p className="font-serif fst-italic text-gold-pale fs-5 text-center">{story.recap.subtitle}</p>
          <p className="font-serif fs-5"><StoryText text={story.recap.intro} tributes={T} /></p>
          <div className="recap-reel">
            {story.recap.reel.map((c, i) => (
              <div key={i} className="recap-card" style={{ animationDelay: `${i * 0.25}s` }}>
                <div className="recap-label">▶ {c.label}</div>
                <div className="small"><StoryText text={c.text} tributes={T} /></div>
              </div>
            ))}
          </div>
          <p className="font-serif fs-5 mt-3"><StoryText text={story.recap.outro} tributes={T} /></p>
        </div>
      )}

      {key === 'crowning' && (
        <div className="text-center">
          <div className="crown-row">{vs.map(v => <div key={v.id} className="crowned"><span className="crown-icon">👑</span><Portrait t={v} size={150} round className="victor-portrait" /><div className="font-display text-gold-pale mt-2">{v.name}</div></div>)}</div>
          {story.crowning.lines.map((l, i) => <p key={i} className="font-serif fs-5"><StoryText text={P(l)} tributes={T} /></p>)}
        </div>
      )}

      {key === 'interview' && (
        <div>
          <div className="caesar-head"><span className="caesar-bug">● LIVE · THE VICTOR'S INTERVIEW WITH CAESAR FLICKERMAN</span></div>
          <div className="d-flex justify-content-center gap-3 my-2">{vs.map(v => <Portrait key={v.id} t={v} size={84} round />)}</div>
          {answered.map(q => (
            <div key={q.key} className="qa">
              <p className="font-serif fs-5 mb-1 text-gold-pale"><StoryText text={q.caesar} tributes={T} /></p>
              <p className="font-serif fs-5"><StoryText text={vic.lines[q.key]} tributes={T} /></p>
            </div>
          ))}
          {nextQ && (
            <div className="qa current">
              <p className="font-serif fs-5 mb-2 text-gold-pale"><StoryText text={nextQ.caesar} tributes={T} /></p>
              {readOnly ? <div className="tiny text-muted-capitol">Waiting for the host to answer…</div> : (
                <>
                  <div className="answer-grid">
                    {Object.entries(POST_ANSWERS).filter(([k]) => k !== 'love' || canLove || nextQ.key === 'fallen' || nextQ.key === 'home').map(([k, a]) => (
                      <button key={k} className={`btn btn-sm btn-outline-gold text-start answer-btn ${defaultAnswer(g, vs[0], nextQ.key) === k ? 'suggested' : ''}`} onClick={() => answer(k)}>
                        <div className="fw-semibold">{a.label}</div><div className="tiny text-muted-capitol">{a.hint}</div>
                      </button>
                    ))}
                  </div>
                  <button className="btn btn-link btn-sm text-gold mt-1 p-0" onClick={autoAll}>Let the victor answer for themselves</button>
                </>
              )}
            </div>
          )}
          {vic.closed && vic.verdict && (
            <div className="verdict mt-2">{vic.verdict.lines.map((l, i) => <p key={i} className="font-serif fs-5 mb-2">{P(l)}</p>)}</div>
          )}
        </div>
      )}

      {key === 'parade' && (
        <div className="text-center">
          <div className="victor-parade" style={{ '--dc': DISTRICTS[vs[0].district]?.color }}>
            {Array.from({ length: 14 }, (_, i) => <span key={i} className="rose" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.43) % 3}s`, animationDuration: `${3 + (i % 4) * 0.6}s` }}>🌹</span>)}
            <div className="victor-chariot">{vs.map(v => <Portrait key={v.id} t={v} size={70} round />)}<div className="chariot-base" /></div>
          </div>
          {parade.map((l, i) => <p key={i} className="font-serif fs-5"><StoryText text={l} tributes={T} /></p>)}
        </div>
      )}

      {key === 'village' && (
        <div>
          <div className="village-scene" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} className={`vhouse ${i === 5 || (vs.length > 1 && i === 6) ? 'lit' : ''}`} />)}</div>
          {village.map((l, i) => <p key={i} className={`font-serif fs-5 ${i === village.length - 1 ? 'fst-italic text-gold-pale' : ''}`}><StoryText text={l} tributes={T} /></p>)}
        </div>
      )}

      <div className="d-flex justify-content-between mt-3 gap-2">
        <button className="btn btn-outline-gold" disabled={readOnly || idx === 0} onClick={() => go(idx - 1)}>‹ Back</button>
        {idx < STEPS.length - 1
          ? <button className="btn btn-gold" disabled={readOnly || (key === 'interview' && !vic.closed)} onClick={() => go(idx + 1)}>{STEPS[idx + 1][1]} ›</button>
          : !readOnly && <button className="btn btn-gold" onClick={() => { vic.done = true; touch(); onDone?.(); }}>Read the victor's account ›</button>}
      </div>
    </div>
  );
}
