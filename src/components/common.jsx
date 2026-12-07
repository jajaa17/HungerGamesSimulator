import React, { useEffect, useState } from 'react';
import { DISTRICTS } from '../data/districts.js';
import { audio } from '../audio/audio.js';

const initials = name => name.replace(/\(.*\)/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase() || '?';

function fallbackSvg(t) {
  const color = DISTRICTS[t?.district]?.color || '#777';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${color}'/><stop offset='1' stop-color='#111'/></linearGradient></defs><rect width='100' height='100' fill='url(#g)'/><circle cx='50' cy='40' r='17' fill='rgba(0,0,0,.35)'/><path d='M18 100c4-22 18-32 32-32s28 10 32 32z' fill='rgba(0,0,0,.35)'/><text x='50' y='94' text-anchor='middle' font-family='Georgia' font-size='16' fill='#fff' opacity='.85'>${initials(t?.name || '')}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function Portrait({ t, size = 48, className = '', round = false, dead = false }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [t?.portrait]);
  const src = !t?.portrait || broken ? fallbackSvg(t) : t.portrait;
  return (
    <img src={src} alt={t?.name || ''} width={size} height={size} loading="lazy" referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`portrait ${round ? 'round' : ''} ${dead ? 'dead' : ''} ${className}`}
      style={{ width: size, height: size }} />
  );
}

// Renders text with @{id} tokens as name chips.
export function StoryText({ text, tributes, className = '' }) {
  const parts = String(text).split(/(@\{\d+\})/g);
  return (
    <span className={className}>
      {parts.map((p, i) => {
        const m = p.match(/^@\{(\d+)\}$/);
        if (!m) return <React.Fragment key={i}>{p}</React.Fragment>;
        const t = tributes[Number(m[1])];
        if (!t) return null;
        return (
          <span key={i} className={`name-chip ${t.alive === false ? 'dead' : ''}`} title={`District ${t.district}`}>
            <Portrait t={t} size={18} round />{t.name.replace(/ \(unnamed\)$/, '')}
          </span>
        );
      })}
    </span>
  );
}

export function Seal({ size = 160, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 200 200" aria-label="Seal of Panem">
      <defs>
        <linearGradient id="sealGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3a0" /><stop offset=".5" stopColor="#d4af37" /><stop offset="1" stopColor="#8a6a1d" />
        </linearGradient>
        <path id="sealArc" d="M30,100 a70,70 0 1,1 140,0" />
      </defs>
      <circle cx="100" cy="100" r="94" fill="none" stroke="url(#sealGold)" strokeWidth="4" />
      <circle cx="100" cy="100" r="84" fill="none" stroke="url(#sealGold)" strokeWidth="1.5" strokeDasharray="2 4" />
      <text fill="url(#sealGold)" fontFamily="Cinzel, Georgia, serif" fontSize="15" fontWeight="700" letterSpacing="6">
        <textPath href="#sealArc" startOffset="50%" textAnchor="middle">CAPITOL OF PANEM</textPath>
      </text>
      {/* stylised eagle */}
      <g fill="url(#sealGold)">
        <path d="M100 62 l8 14 -8 6 -8 -6z" />
        <path d="M100 84 c-6 10 -6 30 0 48 c6 -18 6 -38 0 -48z" />
        <path d="M94 88 C70 80 50 84 38 98 c18 -4 34 -2 52 8z" />
        <path d="M106 88 C130 80 150 84 162 98 c-18 -4 -34 -2 -52 8z" />
        <path d="M92 104 C74 104 58 112 50 124 c14 -6 28 -8 42 -6z" />
        <path d="M108 104 C126 104 142 112 150 124 c-14 -6 -28 -8 -42 -6z" />
        <path d="M100 132 l-10 18 10 -6 10 6z" />
      </g>
      {Array.from({ length: 13 }).map((_, i) => {
        const a = Math.PI * (0.18 + (i / 12) * 0.64);
        return <circle key={i} cx={100 - Math.cos(a) * 70} cy={100 + Math.sin(a) * 70} r={i === 6 ? 4 : 2.6} fill="url(#sealGold)" />;
      })}
    </svg>
  );
}

export function useAudioState() {
  const [, set] = useState(0);
  useEffect(() => audio.subscribe(() => set(x => x + 1)), []);
  return audio;
}

export function AudioControls() {
  const a = useAudioState();
  return (
    <div className="audio-ctl d-flex align-items-center gap-2">
      <button className={`btn btn-sm ${a.enabled ? 'btn-outline-gold' : 'btn-outline-secondary'}`} onClick={() => { a.unlock(); a.setEnabled(!a.enabled); }}
        title={a.enabled ? 'Mute all sound' : 'Turn sound on'}>
        {a.enabled ? '🔊' : '🔇'}<span className="d-none d-sm-inline">{a.enabled ? ' Sound on' : ' Muted'}</span>
      </button>
      <input type="range" className="form-range" min="0" max="1" step="0.05" value={a.volume}
        onChange={e => a.setVolume(Number(e.target.value))} aria-label="Volume" />
      {!a.unlocked && a.enabled && <span className="tiny text-muted-capitol d-none d-lg-inline">Click anywhere to enable audio</span>}
    </div>
  );
}

const TICKER = 'PANEM TODAY · PANEM TOMORROW · PANEM FOREVER · MAY THE ODDS BE EVER IN YOUR FAVOUR · THE CAPITOL REMEMBERS THE DARK DAYS · THE HUNGER GAMES: A REMINDER, A TRIBUTE, A CELEBRATION · ';

export function Header({ onHome, onChronicle, right }) {
  return (
    <header className="capitol-header">
      <div className="container-xxl d-flex align-items-center justify-content-between py-2 gap-3 flex-wrap">
        <a href="#" className="capitol-brand d-flex align-items-center gap-2" onClick={e => { e.preventDefault(); onHome?.(); }}>
          <Seal size={38} />
          <span>THE HUNGER GAMES<small>A CAPITOL PRODUCTION</small></span>
        </a>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          {right}
          <button className="btn btn-sm btn-outline-gold" onClick={onChronicle}>📜 <span className="d-none d-sm-inline">Chronicle</span></button>
          <AudioControls />
        </div>
      </div>
      <div className="ticker"><div className="live-bug">LIVE</div><span style={{ paddingLeft: 64 }}>{TICKER.repeat(6)}</span></div>
    </header>
  );
}

export const BADGE_LABEL = {
  bloodbath: 'Bloodbath', combat: 'Combat', survival: 'Survival', sponsor: 'Sponsor', hazard: 'Arena Hazard',
  gamemaker: 'Gamemakers', alliance: 'Alliance', feast: 'Feast', defiance: 'Defiance', fatal: 'Fatal', rivalry: 'Rivalry',
};
