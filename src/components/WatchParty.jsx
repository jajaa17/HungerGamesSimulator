import React, { useEffect, useState } from 'react';
import { Header } from './common.jsx';
import PrequelScreen from './PrequelScreen.jsx';
import ArenaScreen from './ArenaScreen.jsx';
import EpilogueScreen from './EpilogueScreen.jsx';
import { joinWatch } from '../net/watch.js';
import { deserialize } from '../engine/save.js';
import { audio } from '../audio/audio.js';

// The host's panel: start a watch party and share the link.
export function WatchPanel({ party, onStart, onStop, onClose }) {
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
        </>
      )}
    </div>
  );
}

// A friend's view: follows the host, read-only.
export function WatchView({ room }) {
  const [data, setData] = useState(null);
  const [ui, setUi] = useState(null);
  const [status, setStatus] = useState({ state: 'connecting' });
  const [sound, setSound] = useState(false);
  useEffect(() => {
    const w = joinWatch(room, {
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
        <ArenaScreen key={`a${g.seed}`} game={g} remote={ui?.arena || { revealed: { phase: -1, count: 0 } }} onFinish={() => {}} />
      ) : (
        <EpilogueScreen key={`e${g.seed}`} game={g} readOnly />
      )}
    </>
  );
}
