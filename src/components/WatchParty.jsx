import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Header } from './common.jsx';
const PrequelScreen = lazy(() => import('./PrequelScreen.jsx'));
const ArenaScreen = lazy(() => import('./ArenaScreen.jsx'));
const EpilogueScreen = lazy(() => import('./EpilogueScreen.jsx'));
import { joinWatch } from '../net/watch.js';
import { deserialize } from '../engine/save.js';
import { audio } from '../audio/audio.js';

// The host's panel: start a watch party and share the link.
export function WatchPanel({ party, onStart, onStop, onClose, scores = [] }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(party.link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt('Copy this link:', party.link); }
  };
  const share = () => navigator.share?.({ title: 'Watch my Hunger Games', text: 'Watch my Hunger Games live:', url: party.link }).catch(() => {});
  return (
    <div className="watch-panel capitol-panel p-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="panel-title">📡 Watch party</div>
        <button className="btn btn-sm btn-link text-muted-capitol p-0" onClick={onClose} aria-label="Close">✕</button>
      </div>
      {!party ? (
        <>
          <p className="small mb-2">Friends open your link and follow your Games live on their own phone or PC, with every card, fight scene and cannon as you reach it. You stay in control; they just watch.</p>
          <button className="btn btn-gold w-100" onClick={onStart}>Start a watch party</button>
          <div className="tiny text-muted-capitol mt-2">Works browser to browser. Keep this tab open while friends are watching.</div>
        </>
      ) : party.error ? (
        <>
          <div className="small text-crimson mb-2">{party.error}</div>
          <button className="btn btn-outline-gold btn-sm" onClick={() => { onStop(); onStart(); }}>Try again</button>
        </>
      ) : !party.ready ? (
        <div className="small text-muted-capitol">Opening the broadcast…</div>
      ) : (
        <>
          <div className="small mb-1">Send this link to your friends:</div>
          <div className="watch-link">{party.link}</div>
          <div className="d-flex gap-2 mt-2">
            <button className="btn btn-gold btn-sm flex-fill" onClick={copy}>{copied ? 'Copied ✓' : 'Copy link'}</button>
            {navigator.share && <button className="btn btn-outline-gold btn-sm flex-fill" onClick={share}>Share…</button>}
          </div>
          <div className="d-flex justify-content-between align-items-center mt-2">
            <span className="small">👀 {party.viewers} watching</span>
            <button className="btn btn-sm btn-outline-secondary" onClick={onStop}>End the party</button>
          </div>
          <div className="tiny text-muted-capitol mt-2">Friends can guess who dies in each next phase and score points.</div>
          {scores.length > 0 && <Scoreboard scores={scores} />}
        </>
      )}
    </div>
  );
}

function Scoreboard({ scores }) {
  return (
    <div className="scoreboard mt-2">
      <div className="tiny text-gold" style={{ letterSpacing: '.15em' }}>🔮 PREDICTIONS</div>
      {scores.slice(0, 8).map((x, i) => <div key={x.name} className="d-flex justify-content-between small"><span>{i + 1}. {x.name}</span><span className="text-gold">{x.pts}</span></div>)}
    </div>
  );
}

// Who dies next? Friends lock in a guess between phases.
function PredictBox({ g, ui, send }) {
  const [name, setName] = useState(() => localStorage.getItem('hg-watch-name') || '');
  const [mine, setMine] = useState({});
  const [pick, setPick] = useState('');
  const p = ui?.predict;
  const rv = ui?.arena?.revealed;
  if (!p || p.phase == null || !g || g.finished) return p?.scores?.length ? <div className="capitol-panel p-2 predict-box"><Scoreboard scores={p.scores} /></div> : null;
  // Only between phases, so the list of the living gives nothing away.
  const between = g.phases.length === 0 || (rv && rv.phase === g.phases.length - 1 && rv.count >= g.phases[rv.phase].events.length);
  const live = g.tributes.filter(t => t.alive);
  const locked = mine[p.phase];
  const lock = () => {
    if (pick === '' || !name.trim()) return;
    localStorage.setItem('hg-watch-name', name.trim());
    send({ t: 'predict', name: name.trim(), pick: Number(pick), phase: p.phase });
    setMine(m => ({ ...m, [p.phase]: Number(pick) }));
  };
  return (
    <div className="capitol-panel p-2 predict-box">
      <div className="d-flex justify-content-between align-items-center"><span className="panel-title">🔮 Who dies next?</span><span className="tiny text-muted-capitol">{p.made} guess{p.made === 1 ? '' : 'es'} in</span></div>
      {locked != null ? <div className="small mt-1">Locked in: <b>{g.tributes[locked]?.name}</b>. 3 points if they fall in the next phase.</div>
        : !between ? <div className="tiny text-muted-capitol mt-1">Guesses open when this phase is over.</div>
          : (
            <div className="d-flex gap-2 flex-wrap mt-1">
              {!localStorage.getItem('hg-watch-name') && <input className="form-control form-control-sm" style={{ maxWidth: 140 }} aria-label="Your name" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} maxLength={20} />}
              <select className="form-select form-select-sm" style={{ flex: '1 1 160px', minWidth: 0 }} value={pick} onChange={e => setPick(e.target.value)} aria-label="Who dies next">
                <option value="">Pick a tribute…</option>
                {live.map(t => <option key={t.id} value={t.id}>{t.name} (D{t.district})</option>)}
              </select>
              <button className="btn btn-sm btn-gold" disabled={pick === '' || !name.trim()} onClick={lock}>Lock it in</button>
            </div>
          )}
      {p.scores?.length > 0 && <Scoreboard scores={p.scores} />}
    </div>
  );
}

// A friend's view: follows the host, read-only.
export function WatchView({ room }) {
  const [data, setData] = useState(null);
  const [ui, setUi] = useState(null);
  const [status, setStatus] = useState({ state: 'connecting' });
  const [sound, setSound] = useState(false);
  const link = React.useRef(null);
  useEffect(() => {
    const w = link.current = joinWatch(room, {
      onSnap: text => { const d = deserialize(text); if (d) setData(d); },
      onUi: setUi,
      onStatus: setStatus,
    });
    return () => w.close();
  }, [room]);
  const leave = () => { window.location.href = window.location.pathname; };
  const screen = ui?.screen || data?.screen;
  const g = data?.game;
  const label = { connecting: 'Connecting…', live: 'Live', waiting: 'Waiting for the host…', lost: 'Reconnecting…', ended: 'The host ended the watch party', notfound: 'This watch party is not running', error: `Connection problem (${status.error})` }[status.state] || status.state;

  return (
    <>
      <Header onHome={leave} onChronicle={leave} />
      <div className="watch-banner">
        <span className={`watch-dot ${status.state === 'live' ? 'on' : ''}`} /> 📡 Watch party <b>{room}</b> · {label}
        {!sound && <button className="btn btn-sm btn-gold ms-2" onClick={() => { audio.unlock(); setSound(true); }}>🔊 Tap for sound</button>}
      </div>
      <main id="main"><Suspense fallback={<div className="text-center text-muted-capitol py-5">Loading…</div>}>
      {!g || !['prequel', 'arena', 'epilogue'].includes(screen) ? (
        <div className="container-xl py-5 text-center">
          <div className="capitol-panel p-4 d-inline-block">
            <div className="font-display text-gold fs-5 mb-2">{status.state === 'live' ? 'The host is setting up the Games' : label}</div>
            <div className="small text-muted-capitol">Keep this page open. The story will appear here as soon as the host begins.</div>
          </div>
        </div>
      ) : screen === 'prequel' ? (
        <PrequelScreen key={`p${g.seed}`} game={g} stages={data.stages || []} readOnly remoteIdx={ui?.prequelIdx ?? data.prequelIdx ?? 0} onEnterArena={() => {}} />
      ) : screen === 'arena' ? (
        <>
        <div className="container-xxl pt-2"><PredictBox g={g} ui={ui} send={m => link.current?.send(m)} /></div>
        <ArenaScreen key={`a${g.seed}`} game={g} remote={ui?.arena || { revealed: { phase: -1, count: 0 } }} onFinish={() => {}} />
        </>
      ) : (
        <EpilogueScreen key={`e${g.seed}`} game={g} readOnly />
      )}
      </Suspense></main>
    </>
  );
}
