import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Portrait, fallbackSvg } from './common.jsx';
import { DISTRICTS } from '../data/districts.js';
import { sendGift } from '../engine/simulation.js';
import { plain } from '../engine/text.js';
import {
  oddsFor, placeBet, betsFor, GIFT_COST, spend, COSMETICS, cosmetic, buyCosmetic, equip,
  ACHIEVEMENTS, todayKey, dailyPreset, dailyShareText,
} from '../engine/profile.js';
import { PRESETS } from '../data/presets.js';

// A portrait in the player's equipped frame (cosmetic).
export function Framed({ frame, children }) {
  if (!frame) return children;
  const badge = { 'gold-mockingjay': '🐦', 'white-rose': '🌹', 'on-fire': '🔥', pearl: '🦪', nightlock: '🫐' }[frame];
  return <span className={`framed frame-${frame}`}>{children}{badge && <span className="frame-badge">{badge}</span>}</span>;
}

export const Coins = ({ n }) => <span className="coins">🪙 {n}</span>;

// Before the gong: bet sponsor coins on who comes home.
export function BetPanel({ game, profile, onProfile }) {
  const g = game;
  const live = g.tributes.filter(t => t.alive);
  const [pick, setPick] = useState(live[0]?.id ?? 0);
  const [stake, setStake] = useState(25);
  const mine = betsFor(profile, g);
  const t = g.tributes[pick];
  const odds = t ? oddsFor(g, t) : 0;
  const sorted = [...live].sort((a, b) => oddsFor(g, a) - oddsFor(g, b));
  return (
    <div className="bet-panel capitol-panel p-3 text-start mt-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="panel-title">🪙 Place your bets</div><Coins n={profile.coins} />
      </div>
      <div className="d-flex gap-2 flex-wrap align-items-center">
        <select className="form-select form-select-sm bet-select" value={pick} onChange={e => setPick(Number(e.target.value))} aria-label="Bet on">
          {sorted.map(x => <option key={x.id} value={x.id}>{x.name} (D{x.district}) · {oddsFor(g, x)} to 1</option>)}
        </select>
        <div className="btn-group btn-group-sm" role="group" aria-label="Stake">
          {[10, 25, 50, 100].map(n => <button key={n} className={`btn ${stake === n ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setStake(n)}>{n}</button>)}
        </div>
        <button className="btn btn-sm btn-crimson" disabled={profile.coins < 1} onClick={() => { placeBet(profile, g, pick, stake); onProfile(); }}>Bet {Math.min(stake, profile.coins)}</button>
      </div>
      <div className="tiny text-muted-capitol mt-1">Pays {Math.round(Math.min(stake, profile.coins) * odds)} if {t?.name} wins. Odds come from training scores, sponsors and the Careers.</div>
      {mine.length > 0 && <div className="mt-2 d-flex flex-wrap gap-1">{mine.map(b => <span key={b.tribute} className="chip">🎟 {b.name}: {b.stake} at {b.odds}:1</span>)}</div>}
    </div>
  );
}

// During the Games: spend coins on a parachute for any tribute still alive.
export function GiftPanel({ game, view, profile, onProfile, onClose }) {
  const g = game;
  const live = view.filter(t => t.alive);
  const [pick, setPick] = useState(live[0]?.id ?? 0);
  const [sent, setSent] = useState('');
  const send = kind => {
    if (!spend(profile, GIFT_COST[kind])) { setSent('Not enough coins.'); return; }
    sendGift(g, pick, kind); onProfile();
    setSent(`A parachute for ${g.tributes[pick].name} lands at the start of the next phase.`);
  };
  return (
    <div className="capitol-panel p-3 mb-3 gift-panel">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="panel-title">🪂 Sponsor a tribute</div>
        <div className="d-flex gap-2 align-items-center"><Coins n={profile.coins} /><button className="btn btn-sm btn-link text-muted-capitol p-0" onClick={onClose} aria-label="Close">✕</button></div>
      </div>
      <select className="form-select form-select-sm mb-2" value={pick} onChange={e => setPick(Number(e.target.value))} aria-label="Send a gift to">
        {live.map(t => <option key={t.id} value={t.id}>{t.name} (D{t.district})</option>)}
      </select>
      <div className="gift-grid">
        {[['food', '🍞 Food'], ['water', '💧 Water'], ['medicine', '💊 Medicine'], ['weapon', '🗡 Weapon']].map(([k, l]) => (
          <button key={k} className="btn btn-sm btn-outline-gold" disabled={profile.coins < GIFT_COST[k]} onClick={() => send(k)}>{l} · {GIFT_COST[k]}</button>
        ))}
      </div>
      {sent && <div className="tiny text-gold-pale mt-2">{sent}</div>}
    </div>
  );
}

// What the Games earned you: bets, achievements, a cosmetic drop.
export function RewardsPanel({ result, profile }) {
  if (!result) return null;
  const { bets, coins, achievements, drop } = result;
  if (!bets.length && !achievements.length && !drop) return null;
  return (
    <div className="capitol-panel p-3 mb-3 rewards">
      <div className="panel-title mb-2">🎁 Your rewards · <Coins n={profile.coins} /></div>
      {bets.map(b => <div key={b.tribute} className="small">{b.won ? `🎉 Your bet on ${b.name} paid ${b.paid} coins (${b.odds} to 1).` : `💸 Your ${b.stake} on ${b.name} is gone.`}</div>)}
      {coins > 0 && bets.length > 1 && <div className="small text-gold">Total winnings: {coins}</div>}
      {achievements.length > 0 && <div className="d-flex flex-wrap gap-2 mt-2">{achievements.map(id => { const a = ACHIEVEMENTS.find(x => x.id === id); return <span key={id} className="ach-chip unlocked">{a.icon} {a.name}</span>; })}</div>}
      {drop && <div className={`drop mt-2 rarity-${drop.rarity}`}>✨ Rare drop: <b>{drop.name}</b> ({drop.kind}, {drop.rarity}). Equip it in the Hall of Fame.</div>}
    </div>
  );
}

// ---------------- Share card: an image for Discord or TikTok ----------------
function loadImg(src) {
  return new Promise(res => {
    const i = new Image(); i.crossOrigin = 'anonymous';
    i.onload = () => res(i); i.onerror = () => res(null);
    i.src = src;
  });
}
function wrap(ctx, text, x, y, maxW, lh, maxLines) {
  const words = text.split(/\s+/); let line = ''; let n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      if (++n >= maxLines) { ctx.fillText(`${line}…`, x, y); return y + lh; }
      ctx.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
export async function drawShareCard(g, { tall = false, frame = '', outfit = '' } = {}) {
  const W = 1080, H = tall ? 1920 : 1080;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const T = g.tributes;
  const vs = g.victors.map(id => T[id]);
  const col = DISTRICTS[vs[0].district]?.color || '#d4af37';
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  const outfitBg = { 'capitol-gala': ['#3a0f3f', '#0b2f3a'], 'chariot-gold': ['#3a2c08', '#0d0b06'], 'mockingjay-suit': ['#1d1f24', '#050506'], seam: ['#2a2c30', '#101114'] }[outfit] || ['#1a1016', '#07070a'];
  bg.addColorStop(0, outfitBg[0]); bg.addColorStop(1, outfitBg[1]);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 6; ctx.strokeRect(30, 30, W - 60, H - 60);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9d9a6'; ctx.font = '600 34px Georgia, serif';
  ctx.fillText('A CAPITOL BROADCAST', W / 2, 110);
  ctx.fillStyle = '#d4af37'; ctx.font = '700 54px Georgia, serif';
  wrap(ctx, (g.settings.title || 'The Hunger Games').replace(/ · Daily Reaping$/, '').replace(/\s*\(.*\)$/, '').toUpperCase(), W / 2, 180, W - 160, 60, 2);
  const top = tall ? 420 : 240;
  const size = vs.length > 1 ? (tall ? 360 : 270) : (tall ? 480 : 330);
  for (let i = 0; i < vs.length; i++) {
    const v = vs[i];
    const cx = vs.length > 1 ? W / 2 + (i ? 1 : -1) * (size / 2 + 20) : W / 2;
    const img = (v.portrait && await loadImg(v.portrait)) || await loadImg(fallbackSvg(v, true));
    ctx.save(); ctx.beginPath(); ctx.arc(cx, top + size / 2, size / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    ctx.fillStyle = col; ctx.fillRect(cx - size / 2, top, size, size);
    if (img) { try { ctx.drawImage(img, cx - size / 2, top, size, size); } catch { /* */ } }
    ctx.restore();
    ctx.lineWidth = frame ? 16 : 10;
    ctx.strokeStyle = { 'gold-mockingjay': '#f3d36b', 'white-rose': '#f4f1ea', 'on-fire': '#ff7a2a', pearl: '#e8eef2', nightlock: '#5a2a6e' }[frame] || '#d4af37';
    ctx.beginPath(); ctx.arc(cx, top + size / 2, size / 2, 0, Math.PI * 2); ctx.stroke();
  }
  let y = top + size + 90;
  ctx.fillStyle = '#f6edd0'; ctx.font = '700 64px Georgia, serif';
  y = wrap(ctx, vs.map(v => v.name).join(' & '), W / 2, y, W - 140, 72, 2);
  ctx.fillStyle = '#c9b98a'; ctx.font = '400 36px Georgia, serif';
  ctx.fillText(`District ${[...new Set(vs.map(v => v.district))].join(' & ')} · ${vs.reduce((n, v) => n + v.kills.length, 0)} kill${vs.reduce((n, v) => n + v.kills.length, 0) === 1 ? '' : 's'} · ${g.day} day${g.day === 1 ? '' : 's'}`, W / 2, y + 10);
  y += 80;
  // The best moment: a rescue, a goodbye, or the victor's last kill
  const evs = g.phases.flatMap(p => p.events);
  const best = evs.filter(e => e.goodbye && vs.some(v => e.ids?.includes(v.id))).at(-1)
    || evs.filter(e => / saved /.test(e.text) || (e.deaths.length && vs.some(v => e.ids?.[0] === v.id))).at(-1)
    || evs.filter(e => e.deaths.length).at(-1);
  if (best) {
    ctx.fillStyle = '#d4af37'; ctx.font = '600 30px Georgia, serif'; ctx.fillText('BEST MOMENT', W / 2, y); y += 52;
    ctx.fillStyle = '#efe6cf'; ctx.font = 'italic 36px Georgia, serif';
    y = wrap(ctx, `“${plain(best.text, id => T[id]?.name || '')}”`, W / 2, y, W - 180, 48, Math.max(1, Math.floor((H - 130 - y) / 48)));
  }
  ctx.fillStyle = '#8f8670'; ctx.font = '400 28px Georgia, serif';
  ctx.fillText(`${T.length} tributes · ${g.settings.daily ? `Daily Reaping ${g.settings.daily}` : 'May the odds be ever in your favour'}`, W / 2, H - 70);
  return c;
}
export function ShareCardButton({ game, profile }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const blobRef = useRef(null);
  const make = async tall => {
    setBusy(true);
    const c = await drawShareCard(game, { tall, frame: profile?.equipped.frame, outfit: profile?.equipped.outfit });
    c.toBlob(b => { blobRef.current = b; setUrl(URL.createObjectURL(b)); setBusy(false); }, 'image/png');
  };
  const name = `${game.settings.title.replace(/\W+/g, '-')}-victor.png`;
  const share = async () => {
    const f = new File([blobRef.current], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f], title: game.settings.title }).catch(() => {});
  };
  return (
    <div className="share-card text-center">
      <div className="d-flex gap-2 justify-content-center flex-wrap">
        <button className="btn btn-outline-gold" disabled={busy} onClick={() => make(false)}>🖼 Recap card (square, Discord)</button>
        <button className="btn btn-outline-gold" disabled={busy} onClick={() => make(true)}>📱 Recap card (tall, TikTok)</button>
      </div>
      {url && (
        <div className="mt-3">
          <img src={url} alt="Recap card" className="share-preview" />
          <div className="d-flex gap-2 justify-content-center mt-2">
            <a className="btn btn-gold btn-sm" href={url} download={name}>⬇ Download</a>
            {navigator.canShare && <button className="btn btn-outline-gold btn-sm" onClick={share}>Share…</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- The Hall: victors, achievements, wardrobe, Daily Reaping ----------------
export function HallScreen({ profile, onProfile, onDaily }) {
  const [tab, setTab] = useState('hall');
  const p = profile;
  const hall = [...p.hall].reverse();
  const got = Object.keys(p.achievements).length;
  const date = todayKey();
  const daily = p.daily[date];
  const [copied, setCopied] = useState(false);
  return (
    <div className="container-xl py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="font-display text-gold mb-0 h2">The Hall of Victors</h1>
        <Coins n={p.coins} />
      </div>
      <div className="capitol-panel p-3 mb-3 daily-card d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <div className="panel-title">📅 Daily Reaping · {date}</div>
          <div className="small">{daily ? `Done. Victor: ${daily.victor}. ${daily.called ? 'You called it.' : 'You didn\'t call it.'}` : `Today: ${PRESETS[dailyPreset(date)].title}. Same Games for everyone today. Bet, then watch.`}</div>
        </div>
        <div className="d-flex gap-2">
          {daily && <button className="btn btn-sm btn-outline-gold" onClick={() => { navigator.clipboard?.writeText(dailyShareText(p, date)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {}); }}>{copied ? 'Copied ✓' : 'Copy result'}</button>}
          <button className="btn btn-sm btn-gold" onClick={onDaily}>{daily ? 'Watch it again' : 'Play today\'s Reaping'}</button>
        </div>
      </div>
      <ul className="nav nav-pills gap-2 mb-3">
        {[['hall', `👑 Victors (${p.hall.length})`], ['ach', `🏅 Achievements (${got}/${ACHIEVEMENTS.length})`], ['wardrobe', '🎭 Wardrobe']].map(([k, l]) => <li key={k}><button className={`btn btn-sm ${tab === k ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setTab(k)}>{l}</button></li>)}
      </ul>
      {tab === 'hall' && (hall.length ? (
        <div className="hall-grid">
          {hall.map((h, i) => (
            <div key={i} className="capitol-panel p-2 hall-card text-center">
              <Framed frame={p.equipped.frame}><Portrait t={{ ...h, id: i }} size={84} round /></Framed>
              <div className="fw-semibold small mt-1">{h.name}</div>
              <div className="tiny text-muted-capitol">D{h.district} · {h.kills} kill{h.kills === 1 ? '' : 's'}{h.partner ? ` · with ${h.partner}` : ''}</div>
              <div className="tiny text-gold-pale">{h.daily ? `Daily ${h.daily}` : h.title}</div>
              {(h.defiant || h.career) && <div className="tiny">{h.defiant ? '🌹 marked' : ''}{h.career ? ' 🗡 Career' : ''}</div>}
            </div>
          ))}
        </div>
      ) : <div className="text-muted-capitol">No victors yet. Crown one and they'll be remembered here.</div>)}
      {tab === 'ach' && (
        <div className="ach-grid">
          {ACHIEVEMENTS.map(a => (
            <div key={a.id} className={`capitol-panel p-2 ach ${p.achievements[a.id] ? 'unlocked' : 'locked'}`}>
              <div className="ach-icon">{p.achievements[a.id] ? a.icon : '🔒'}</div>
              <div className="small fw-semibold">{a.name}</div>
              <div className="tiny text-muted-capitol">{a.desc}</div>
              {p.achievements[a.id] && <div className="tiny text-gold-pale">{p.achievements[a.id]}</div>}
            </div>
          ))}
        </div>
      )}
      {tab === 'wardrobe' && (
        <>
          <div className="small text-muted-capitol mb-2">Frames go around your victors' portraits; outfits change the victor's broadcast and recap card. Win them as rare drops after a Games, or buy them with sponsor coins.</div>
          <div className="ach-grid">
            {COSMETICS.map(c => {
              const owned = p.owned.includes(c.id);
              const on = p.equipped[c.kind] === c.id;
              return (
                <div key={c.id} className={`capitol-panel p-2 ach cosmetic rarity-${c.rarity} ${owned ? 'unlocked' : 'locked'}`}>
                  <div className={`cos-swatch ${c.kind}-${c.id}`}>{c.kind === 'frame' ? <Framed frame={c.id}><span className="cos-dot" /></Framed> : <span className={`outfit-swatch outfit-${c.id}`} />}</div>
                  <div className="small fw-semibold">{c.name}</div>
                  <div className="tiny text-muted-capitol">{c.kind} · {c.rarity}</div>
                  {owned
                    ? <button className={`btn btn-sm mt-1 ${on ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => { equip(p, c.id); onProfile(); }}>{on ? 'Equipped' : 'Equip'}</button>
                    : <button className="btn btn-sm btn-outline-gold mt-1" disabled={p.coins < c.price} onClick={() => { if (buyCosmetic(p, c.id)) onProfile(); }}>Buy · 🪙 {c.price}</button>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
export { cosmetic };
