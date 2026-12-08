import React, { useEffect, useState } from 'react';
import { DISTRICTS } from '../data/districts.js';
import { audio } from '../audio/audio.js';

// No portrait (or a broken link): the Capitol seal over the tribute's district colour,
// with the district number on a ribbon.
const fallbackCache = new Map();
export function fallbackSvg(t, round = false) {
  const d = t?.district || '?';
  const color = DISTRICTS[t?.district]?.color || '#777';
  const key = `${d}|${color}|${round}`;
  if (fallbackCache.has(key)) return fallbackCache.get(key);
  const wings = 'M50 33l4 7-4 3-4-3z M50 44c-3 5-3 15 0 24c3-9 3-19 0-24z M47 46C35 42 25 44 19 51c9-2 17-1 26 4z M53 46C65 42 75 44 81 51c-9-2-17-1-26 4z M46 54C37 54 29 58 25 64c7-3 14-4 21-3z M54 54C63 54 71 58 75 64c-7-3-14-4-21-3z M50 68l-5 9 5-3 5 3z';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><radialGradient id='b' cx='.5' cy='.35' r='.8'><stop offset='0' stop-color='${color}' stop-opacity='.55'/><stop offset='1' stop-color='#0b0a0e'/></radialGradient><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f6e3a0'/><stop offset='.5' stop-color='#d4af37'/><stop offset='1' stop-color='#8a6a1d'/></linearGradient></defs><rect width='100' height='100' fill='url(#b)'/><g transform='${round ? 'translate(14 8) scale(.72)' : ''}'><circle cx='50' cy='52' r='34' fill='none' stroke='url(#g)' stroke-width='2.4'/><circle cx='50' cy='52' r='29' fill='none' stroke='url(#g)' stroke-width='.8' stroke-dasharray='1.5 2.5'/><path d='${wings}' fill='url(#g)' transform='translate(0 2)'/></g>${round ? `<rect x='24' y='66' width='52' height='17' rx='2' fill='${color}' stroke='url(#g)' stroke-width='1'/><text x='50' y='79' text-anchor='middle' font-family='Georgia,serif' font-weight='700' font-size='13' fill='#fff' stroke='#000' stroke-width='1.6' paint-order='stroke' stroke-linejoin='round'>D${d}</text>` : `<rect x='5' y='79' width='90' height='17' rx='2' fill='${color}' stroke='url(#g)' stroke-width='1'/><text x='50' y='92' text-anchor='middle' font-family='Georgia,serif' font-weight='700' font-size='12' letter-spacing='.5' fill='#fff' stroke='#000' stroke-width='1.6' paint-order='stroke' stroke-linejoin='round'>DISTRICT ${d}</text>`}</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  fallbackCache.set(key, url);
  return url;
}

export function Portrait({ t, size = 48, className = '', round = false, dead = false }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [t?.portrait]);
  const src = !t?.portrait || broken ? fallbackSvg(t, round || className.includes('interview-portrait')) : t.portrait;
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
      <input type="range" className="form-range d-none d-sm-block" aria-label="Volume" min="0" max="1" step="0.05" value={a.volume}
        onChange={e => a.setVolume(Number(e.target.value))} aria-label="Volume" />
      {!a.unlocked && a.enabled && <span className="tiny text-muted-capitol d-none d-lg-inline">Click anywhere to enable audio</span>}
    </div>
  );
}

const TICKER = 'PANEM TODAY · PANEM TOMORROW · PANEM FOREVER · MAY THE ODDS BE EVER IN YOUR FAVOUR · THE CAPITOL REMEMBERS THE DARK DAYS · THE HUNGER GAMES: A REMINDER, A TRIBUTE, A CELEBRATION · ';

// Makes a clickable div work from the keyboard too (Tab to it, Enter or Space to press).
export const pressable = (fn, enabled = true) => (enabled ? {
  role: 'button', tabIndex: 0, onClick: fn,
  onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } },
} : {});

export function Header({ onHome, onChronicle, right }) {
  return (
    <header className="capitol-header">
      <div className="container-xxl d-flex align-items-center justify-content-between py-2 gap-2 header-row">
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
