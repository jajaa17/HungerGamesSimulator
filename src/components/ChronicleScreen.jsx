import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildWar } from '../engine/war.js';
import { DISTRICTS } from '../data/districts.js';
import { audio } from '../audio/audio.js';
import { FIRST_YEAR, LAST_YEAR, quellFor, skipYear, resetChronicle, yearSettings, pastVictors } from '../engine/chronicle.js';
import { Portrait, Seal } from './common.jsx';
import { ordinal } from '../engine/simulation.js';

const ICONS = { snow: '🥀', d13: '☢', rebellion: '🕊', promise: '🤞', unrest: '🔥', news: '📰' };
const moodOf = u => u >= 85 ? 'On the brink' : u >= 70 ? 'Boiling' : u >= 50 ? 'Restless' : u >= 30 ? 'Simmering' : 'Cowed';

function UnrestMeter({ c }) {
  const u = c.unrest ?? 25;
  return (
    <div className="unrest-meter mt-3" title="How close the districts are to rising">
      <div className="d-flex justify-content-between tiny"><span className="text-muted-capitol">UNREST IN THE DISTRICTS</span><span className={u >= 70 ? 'text-crimson fw-semibold' : 'text-gold-pale'}>{moodOf(u)} · {u}</span></div>
      <div className="unrest-bar"><div className="unrest-fill" style={{ width: `${u}%` }} /><div className="unrest-mark" style={{ left: '70%' }} /></div>
      {c.promise && <div className="tiny text-gold-pale mt-1">🤞 {c.promise.by}'s promise to {c.promise.to} ({c.promise.year}) still hangs over Panem.</div>}
    </div>
  );
}

export default function ChronicleScreen({ chronicle, setChronicle, onPlayYear }) {
  const c = chronicle;
  const [busy, setBusy] = useState(false);
  const quell = c.year === LAST_YEAR && !c.complete && !c.ended ? quellFor(c) : null;
  const s = !c.complete && !c.ended ? yearSettings(c) : null;
  const history = [...c.history].reverse();
  const events = c.events || [];
  const victors = pastVictors(c);
  const mode = c.mockingjayMode || 'fate';
  const pick = c.mockingjayPick || [];
  const vkey = v => `${v.name}|${v.district}`;
  const years = []; for (let y = c.year; y <= LAST_YEAR; y++) years.push(y);
  const setPick = (i, k) => { const next = [...pick]; if (k) next[i] = k; else next.splice(i, 1); setChronicle({ ...c, mockingjayPick: [...new Set(next.filter(Boolean))].slice(0, 2) }); };

  const skip = (n = 1) => {
    setBusy(true);
    setTimeout(() => {
      let next = { ...c };
      for (let i = 0; i < n && !next.complete && !next.ended; i++) next = { ...skipYear(next) };
      setChronicle(next); setBusy(false);
    }, 30);
  };

  return (
    <div className="container-xl py-4">
      <section className="hero">
        <div className="seal-bg"><Seal size={380} /></div>
        <h1>THE CHRONICLE OF PANEM</h1>
        <p>{(c.startYear || FIRST_YEAR) < FIRST_YEAR ? 'Your own Panem, from the Second Quarter Quell onward. Your victors replace the ones in the books.' : 'A timeline where the rebellion never came. Katniss Everdeen won the 75th Games alone, and the reapings went on.'}</p>
        <div className="tiny text-muted-capitol">Saved in this browser · Games {c.startYear || FIRST_YEAR} to {LAST_YEAR} · President {c.president}</div>
      </section>

      {c.ended === 'rebellion' && <RebellionEnding c={c} onReset={() => setChronicle(resetChronicle(c.startYear || FIRST_YEAR))} />}

      {c.complete && !c.ended && (
        <div className="capitol-panel broadcast p-4 text-center mb-4">
          <h2 className="font-display text-gold">A CENTURY OF THE HUNGER GAMES</h2>
          <p className="font-serif fs-5">The 100th Games are over. The Capitol celebrated for a month. In the districts, nothing changed. It never does, in this timeline.</p>
          <p className="font-display text-gold">PANEM TODAY · PANEM TOMORROW · PANEM FOREVER</p>
          <button className="btn btn-gold" onClick={() => setChronicle(resetChronicle(c.startYear || FIRST_YEAR))}>Begin a new timeline</button>
        </div>
      )}

      {s && (
        <div className="capitol-panel p-4 mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <div className="font-display text-gold fs-4">{s.title}</div>
              <div className="text-muted-capitol small">{s.roster.length} tributes{s.districts === 13 ? ' from 13 districts' : ''} · {s.preset ? 'the canon cast and arena' : 'new arena and new muttations'}{s.hazardSets.length > 1 ? ` · hazards from ${s.hazardSets.filter(x => x !== 'future').join(', ')} Games too` : ''}</div>
              {quell && <div className="mt-2 font-serif fs-5 text-gold-pale"><span className="ev-badge ev-defiance me-2">Quarter Quell</span>“{quell.text}”</div>}
              <UnrestMeter c={c} />
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <button className="btn btn-gold" disabled={busy} onClick={() => onPlayYear(s)}>Cast &amp; play this year</button>
              <button className="btn btn-outline-gold" disabled={busy} onClick={() => skip(1)}>Skip (simulate)</button>
              {c.year < LAST_YEAR && <button className="btn btn-outline-gold" disabled={busy} onClick={() => skip(LAST_YEAR - c.year)}>Skip to the 100th</button>}
            </div>
          </div>
        </div>
      )}

      <div className="row g-3">
        <div className="col-lg-8">
          <h2 className="section-title h6 mb-3">THE VICTORS</h2>
          <div className="scroll-box scroll-thin pe-1" tabIndex={0} role="region" aria-label="Victors">
          {history.map((h, i) => {
            const ev = events.filter(e => e.year === h.year);
            return (
              <div key={i} className={`capitol-panel chronicle-year ${h.skipped ? 'skipped' : ''} p-3 mb-2`}>
                <div className="d-flex align-items-center gap-2 gap-sm-3">
                  <div className="font-display text-gold flex-shrink-0 chron-year">{h.year}</div>
                  <div className="d-flex flex-shrink-0 chron-faces">{h.victors.map((v, j) => <Portrait key={j} t={{ ...v, id: j }} size={44} round />)}</div>
                  <div className="flex-fill min-w-0">
                    <div className="fw-semibold">{h.victors.map(v => `${v.name} (D${v.district})`).join(' & ')}</div>
                    <div className="tiny text-muted-capitol">{h.title}{h.skipped ? ' · simulated' : ''}{h.note ? ` · ${h.note}` : ''}</div>
                  </div>
                </div>
                {ev.map((e, k) => <div key={k} className={`mt-2 chron-ev ${e.kind}`}><span className="chron-ev-icon" aria-hidden="true">{ICONS[e.kind] || '🕊'}</span><span>{e.text}</span></div>)}
              </div>
            );
          })}
          </div>
        </div>
        <div className="col-lg-4">
          <div className="capitol-panel p-3">
            <div className="panel-title mb-2">How the Chronicle works</div>
            <ul className="small text-muted-capitol ps-3 mb-3">
              <li>Every year up to the {LAST_YEAR}th can be played with your own cast, or skipped and simulated.</li>
              <li>The 50th, 74th and 75th use their canon casts and arenas, ready for you to rewrite.</li>
              <li>Past victors return as mentors for their districts.</li>
              <li>New Games use new arenas and new muttations.</li>
              <li>The 100th Games is the Fourth Quarter Quell, with a twist drawn at random.</li>
              <li>The rebellion after the 75th failed: District 13 falls and is reaped from the 76th Games on.</li>
              <li>Presidents do not live forever.</li>
              <li>Between Games: Victory Tours, victors' fates, new Gamemakers and news from the districts.</li>
              <li>Unrest rises with defiant victors, two-victor endings, rescues and promises, and falls when the Careers win.</li>
              <li>A promise like Haymitch's to Lenore Dove ("no one will be reaped again") bends the timeline toward rebellion.</li>
              <li>In some timelines, and only some, a victor becomes the Mockingjay.</li>
            </ul>
            <div className="panel-title mb-2 mt-3">The Mockingjay</div>
            <div className="form-check form-switch">
              <input className="form-check-input" type="checkbox" id="forceReb" checked={c.forceRebellionAt != null}
                onChange={e => setChronicle({ ...c, forceRebellionAt: e.target.checked ? Math.max(c.year, c.forceRebellionAt || c.year) : null })} />
              <label className="form-check-label small" htmlFor="forceReb">Force the rebellion</label>
            </div>
            {c.forceRebellionAt != null && (
              <div className="d-flex align-items-center gap-2 mt-1">
                <span className="small text-muted-capitol">after the Games of year</span>
                <select className="form-select form-select-sm" aria-label="Rebellion year" style={{ width: 96 }} value={c.forceRebellionAt}
                  onChange={e => setChronicle({ ...c, forceRebellionAt: Number(e.target.value) })}>
                  {years.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            )}
            <div className="tiny text-muted-capitol mt-1 mb-2">Leave it off and the rebellion only happens in rare timelines.</div>
            <label className="form-label small text-muted-capitol mb-1">Who becomes the Mockingjay</label>
            <select className="form-select form-select-sm mb-2" aria-label="Who becomes the Mockingjay" value={mode} onChange={e => setChronicle({ ...c, mockingjayMode: e.target.value })}>
              <option value="fate">Leave it to fate (the engine picks)</option>
              <option value="year">The victor(s) of that year</option>
              <option value="chosen" disabled={!victors.length}>A victor I choose</option>
            </select>
            {mode === 'chosen' && [0, 1].map(i => (i === 0 || pick[0]) && (
              <select key={i} className="form-select form-select-sm mb-2" aria-label="Mockingjay victor" value={pick[i] || ''} onChange={e => setPick(i, e.target.value)}>
                <option value="">{i === 0 ? 'Pick a victor...' : 'No second Mockingjay'}</option>
                {victors.filter(v => i === 0 || vkey(v) !== pick[0]).map(v => <option key={vkey(v)} value={vkey(v)}>{v.name} (D{v.district}, {v.year})</option>)}
              </select>
            ))}
            <div className="tiny text-muted-capitol mb-3">{mode === 'fate' ? 'Usually the newest victor, sometimes an older victor the Capitol thought it had broken.' : mode === 'year' ? 'Whoever wins the Games the rebellion follows becomes the Mockingjay.' : 'Pick up to two victors from your timeline. Win more Games to unlock more.'}</div>

            <div className="panel-title mb-2">Start a new timeline</div>
            <div className="d-flex gap-2">
              <button className="btn btn-sm btn-outline-gold flex-fill" onClick={() => { if (c.history.length <= 2 || window.confirm('Erase this timeline and start at the 50th Games?')) setChronicle(resetChronicle(50)); }}>From the 50th</button>
              <button className="btn btn-sm btn-outline-gold flex-fill" onClick={() => { if (c.history.length <= 2 || window.confirm('Erase this timeline and start at the 76th Games?')) setChronicle(resetChronicle(76)); }}>From the 76th</button>
            </div>
            <div className="tiny text-muted-capitol mt-1">From the 50th: replay Haymitch's Quell, the 74th and the 75th with their canon casts (or your own), then carry on.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const WAR_STEPS = [['rise', 'The Mockingjay'], ['war', 'The Districts'], ['capitol', 'The Capitol'], ['execution', 'The Execution'], ['after', 'After']];

function RebellionEnding({ c, onReset }) {
  const mj = c.mockingjays || [];
  const war = useMemo(() => c.war || buildWar(c), [c]);
  const year = war.year;
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(null);
  // The rebellion's theme: a slow build that swells as the districts rise.
  useEffect(() => { audio.playMusic('rebellion', { fadeMs: 2500 }); return () => audio.stopMusic(2000); }, []);
  const key = WAR_STEPS[step][0];
  const top = useRef(null);
  const go = i => { setStep(i); setOpen(null); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const pres = (c.president || 'Coriolanus Snow').split(' ').slice(-1)[0];
  return (
    <div ref={top} className="capitol-panel p-3 p-md-4 mb-4 rebellion-end" style={{ borderColor: '#e2b13c', background: 'linear-gradient(180deg, rgba(226,177,60,.16), rgba(0,0,0,.6))' }}>
      <div className="text-center">
        <div style={{ fontSize: '2.2rem', lineHeight: 1 }}>🕊</div>
        <h2 className="font-display text-gold mb-1 fs-3">THE MOCKINGJAY RISES</h2>
        <div className="war-steps">
          {WAR_STEPS.map(([k, l], i) => <button key={k} className={`war-step ${i === step ? 'on' : i < step ? 'done' : ''}`} onClick={() => go(i)}>{l}</button>)}
        </div>
      </div>
      <div key={key} className="reb-in mt-3">
        {key === 'rise' && (
          <div className="text-center">
            <div className="d-flex justify-content-center gap-3 my-2 flex-wrap">
              {mj.map((v, i) => (
                <div key={i}><Portrait t={{ ...v, id: i }} size={110} round className="victor-portrait" /><div className="font-display text-gold-pale mt-1">{v.name}</div><div className="tiny text-muted-capitol">District {v.district}</div></div>
              ))}
            </div>
            <p className="font-serif fs-5">After the {ordinal(year)} Games, {mj.map(v => v.name).join(' and ')} would not play the Capitol's part any longer. On the Victory Tour a crowd in District {mj[0]?.district} raised three fingers, and this time the Peacekeepers could not stop it.</p>
            <p className="font-serif">{war.coinIntro}</p>
          </div>
        )}
        {key === 'war' && (
          <>
            <p className="font-serif text-center text-gold-pale fst-italic mb-2">One by one, the districts rose. Tap a district to read its part.</p>
            <div className="war-grid">
              {war.districts.map((d, i) => (
                <button key={d.district} className={`war-card ${open === i ? 'open' : ''}`} style={{ '--dc': DISTRICTS[d.district]?.color, animationDelay: `${i * 0.12}s` }} onClick={() => setOpen(open === i ? null : i)}>
                  <div className="wc-head"><span className="wc-icon">{d.icon}</span><span className="wc-d">D{d.district}</span><span className="wc-role">{d.role}</span>{i === 0 && <span className="wc-first">first</span>}</div>
                  {open === i && <div className="wc-text font-serif">{d.text}</div>}
                </button>
              ))}
            </div>
          </>
        )}
        {key === 'capitol' && war.capitol.map((t, i) => <p key={i} className="font-serif fs-5 reb-in" style={{ animationDelay: `${i * 1.2}s` }}>{t}</p>)}
        {key === 'execution' && (
          <div className="execution">
            {war.execution.map((t, i) => <p key={i} className={`font-serif reb-in ${i === 3 ? 'fs-5 text-gold' : ''}`} style={{ animationDelay: `${i * 1.4}s` }}>{i === 3 ? '🏹 ' : ''}{t}</p>)}
          </div>
        )}
        {key === 'after' && (
          <div className="text-center">
            {war.after.map((t, i) => <p key={i} className="font-serif fs-5 reb-in" style={{ animationDelay: `${i * 1.2}s` }}>{t}</p>)}
            <p className="font-serif fs-5">There would be no {ordinal(year + 1)} Hunger Games. President {pres} was the last to rule over them.</p>
            <p className="font-display text-gold">THE GAMES ARE OVER. THIS IS THE ONLY GOOD ENDING.</p>
            <button className="btn btn-gold mt-1" onClick={onReset}>Begin a new timeline</button>
          </div>
        )}
      </div>
      <div className="d-flex justify-content-between align-items-center gap-2 mt-3 flex-wrap">
        <button className="btn btn-sm btn-outline-gold" disabled={step === 0} onClick={() => go(step - 1)}>← Back</button>
        <div className="d-flex gap-1">
          <button className="btn btn-sm btn-outline-gold" title="Play the song from the start" onClick={() => { audio.stopMusic(200); setTimeout(() => audio.playMusic('rebellion', { fadeMs: 800 }), 350); }}>🎵</button>
          <button className="btn btn-sm btn-outline-gold" title="Jump to the uprising" onClick={() => { audio.stopMusic(200); setTimeout(() => audio.playMusic('rebellion', { fadeMs: 800, start: 118 }), 350); }}>🔥</button>
        </div>
        {step < WAR_STEPS.length - 1 ? <button className="btn btn-sm btn-gold" onClick={() => go(step + 1)}>Next: {WAR_STEPS[step + 1][1]} →</button> : <span />}
      </div>
    </div>
  );
}
