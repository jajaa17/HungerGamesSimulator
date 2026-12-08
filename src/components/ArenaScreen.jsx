import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { runNextPhase, nextStageLabel, presidentize } from '../engine/simulation.js';
import { ARENAS } from '../engine/hazards.js';
import { DISTRICTS } from '../data/districts.js';
import { WEAPONS } from '../engine/weapons.js';
import { Portrait, StoryText, BADGE_LABEL } from './common.jsx';
import FallenCeremony from './FallenCeremony.jsx';
import ControlRoom from './ControlRoom.jsx';
import HScroll from './HScroll.jsx';
import FocusFight from './FocusFight.jsx';
import DirectorPanel from './DirectorPanel.jsx';
import LaunchCountdown from './LaunchCountdown.jsx';
import { BetPanel, GiftPanel } from './Capitol.jsx';
import { audio } from '../audio/audio.js';

const SPEEDS = [1600, 1000, 650, 380, 160];
// Slower speeds also wait a little longer for long cards, so there is time to read them.
const readDelay = (ev, speed) => SPEEDS[speed] + (speed <= 2 && ev ? String(ev.text).split(/\s+/).length * (3 - speed) * 18 : 0);

const ARC_LABEL = { lovers: '💞 Lovers', leftBehind: '💌 Waiting at home', protector: '🛡 A promise', siblings: '🫂 Family', feud: '⚔ Feud', crush: '💗 Secret love' };

export default function ArenaScreen({ game, onFinish, onPhase, onSave, onUi, remote = null, profile = null, onProfile }) {
  const watching = !!remote; // a friend following the host's Games: everything comes from the host
  const g = game;
  const [, force] = useState(0);
  const rerender = () => force(x => x + 1);
  const [revealed, setRevealed] = useState(() => g.phases.length ? { phase: g.phases.length - 1, count: g.phases[g.phases.length - 1].events.length } : { phase: -1, count: 0 });
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [ceremony, setCeremony] = useState(null);
  const [flash, setFlash] = useState(0);
  const [showTracker, setShowTracker] = useState(() => window.innerWidth >= 992);
  const [filter, setFilter] = useState('all');
  const [showControl, setShowControl] = useState(!remote && g.control?.role !== 'observer');
  const feedEnd = useRef(null);
  const touchX = useRef(null);
  const [viewPhase, setViewPhase] = useState(null); // null = follow the live phase
  const [focus, setFocus] = useState(null); // a main character's 1v1, shown on its own
  const [fightScenes, setFightScenes] = useState(true);
  const [showDirector, setShowDirector] = useState(false);
  const [launch, setLaunch] = useState(null); // the bloodbath, held back while the countdown runs
  const [launchLeft, setLaunchLeft] = useState(null);
  const [launchStep, setLaunchStep] = useState(-2);
  const [showGift, setShowGift] = useState(false);
  const [replayScene, setReplayScene] = useState(false);
  const lastFocus = useRef(null);
  const T = g.tributes;

  const current = g.phases[revealed.phase];
  const revealing = current && revealed.count < current.events.length;

  // Deaths the viewer has already seen (so the tracker never spoils what is coming).
  const seenDead = useMemo(() => {
    const s = new Set(T.filter(t => t.death && t.death.day === 0).map(t => t.id)); // died before the Games
    g.phases.forEach((p, pi) => {
      const evs = pi < revealed.phase ? p.events : pi === revealed.phase ? p.events.slice(0, revealed.count) : [];
      evs.forEach(e => e.deaths.forEach(id => s.add(id)));
    });
    return s;
  }, [revealed, g.phases.length]);
  const view = useMemo(() => T.map(t => ({ ...t, alive: !seenDead.has(t.id) })), [seenDead, T]);
  const aliveCount = view.filter(t => t.alive).length;

  // Sixty seconds on the plates, then the gong: the bloodbath is worked out first and shown after.
  const startLaunch = () => {
    audio.unlock();
    if (watching) return;
    if (launch || g.phases.length) return;
    const p = runNextPhase(g);
    if (!p) return;
    setLaunch(p);
    onPhase?.();
  };
  // The scene has already told the bloodbath, so its cards all land at once, and then the
  // cannons fire, one for each of the dead, the way they do when the bloodbath is over.
  const endLaunch = () => {
    const p = g.phases[g.phases.length - 1];
    setLaunch(null);
    setRevealed({ phase: g.phases.length - 1, count: p.events.length });
    const d = p.events.reduce((n, e) => n + e.deaths.length, 0);
    if (d) { audio.cannons(d, 900); setFlash(f => f + 1); }
    rerender();
  };

  const advance = useCallback(() => {
    if (watching || ceremony || focus || launch) return;
    if (revealed.phase < 0 && !g.phases.length) { startLaunch(); return; }
    if (revealing) { // finish this phase immediately, still firing a cannon per death
      const rest = current.events.slice(revealed.count);
      const deaths = rest.reduce((n, e) => n + e.deaths.length, 0);
      if (deaths) { audio.cannons(deaths, 650); setFlash(f => f + 1); }
      setRevealed({ phase: revealed.phase, count: current.events.length });
      return;
    }
    if (current?.ceremony?.fallen?.length && !current.ceremonyShown) { current.ceremonyShown = true; setCeremony(current.ceremony); return; }
    if (g.finished) { onFinish(); return; }
    const p = runNextPhase(g);
    if (!p) return;
    setRevealed({ phase: g.phases.length - 1, count: 0 });
    rerender();
    onPhase?.();
  }, [ceremony, focus, launch, revealing, current, revealed, g, onFinish]);

  // Reveal one event at a time; each death fires the cannon and flashes the card.
  useEffect(() => { audio.preload('fallen'); }, []);
  useEffect(() => {
    if (watching || !revealing || focus) return;
    const id = setTimeout(() => {
      const ev = current.events[revealed.count];
      if (ev.spotlight && fightScenes && !ev.spotlightShown) { ev.spotlightShown = true; setFocus(ev); return; }
      if (ev.deaths.length) { audio.cannons(ev.deaths.length, 900); setFlash(f => f + 1); }
      setRevealed(r => ({ ...r, count: r.count + 1 }));
    }, revealed.count === 0 ? 350 : readDelay(current.events[revealed.count - 1], speed));
    return () => clearTimeout(id);
  }, [revealing, revealed, speed, focus, fightScenes]);

  // When a phase finishes revealing: open the ceremony if one is due, or keep auto-playing.
  useEffect(() => {
    if (watching || revealing || ceremony || focus || !current) return;
    if (current.ceremony?.fallen?.length && !current.ceremonyShown) {
      const id = setTimeout(() => { current.ceremonyShown = true; setCeremony(current.ceremony); }, 900);
      return () => clearTimeout(id);
    }
    if (g.finished) { const id = setTimeout(onFinish, 2500); return () => clearTimeout(id); }
    if (auto) {
      // Give the reader time with the last card, longer if a featured fight just ended.
      const fought = current.events.some(e => e.spotlight);
      const id = setTimeout(advance, Math.max(SPEEDS[speed] * 2 + 400, speed <= 2 ? 2600 : 0) + (fought && speed <= 3 ? 2500 : 0));
      return () => clearTimeout(id);
    }
  }, [revealing, ceremony, focus, current, auto, speed, advance]);

  useEffect(() => { setViewPhase(null); }, [revealed.phase]);

  // Host: tell anyone watching what is on screen.
  useEffect(() => {
    if (watching || !onUi) return;
    onUi({ revealed, focusId: focus?.id ?? null, launch: launch ? { left: launchLeft, step: launchStep, short: speed >= 3 } : null, ceremony: ceremony ? g.phases.findIndex(p => p.ceremony === ceremony) : null, finished: !!g.finished });
  }, [revealed, focus, launch, launchLeft, launchStep, ceremony]);

  // Watching: follow the host. Cannons fire here as cards appear, just as they do for the host.
  useEffect(() => {
    if (!watching) return;
    const rv = remote.revealed;
    if (rv && rv.phase < g.phases.length && (rv.phase !== revealed.phase || rv.count !== revealed.count)) {
      let deaths = 0;
      const sum = evs => evs.filter(e => e.id !== lastFocus.current).reduce((n, e) => n + e.deaths.length, 0);
      if (rv.phase === revealed.phase && rv.count > revealed.count) deaths = sum(g.phases[rv.phase].events.slice(revealed.count, rv.count));
      else if (rv.phase > revealed.phase && rv.phase >= 0) deaths = sum(g.phases[rv.phase].events.slice(0, rv.count)) + (revealed.phase >= 0 && g.phases[revealed.phase] ? sum(g.phases[revealed.phase].events.slice(revealed.count)) : 0);
      if (deaths) { audio.cannons(deaths, 900); setFlash(f => f + 1); }
      setRevealed(rv);
    }
    const fid = remote.focusId;
    if (fid != null && focus?.id !== fid) { const ev = g.phases.flatMap(p => p.events).find(e => e.id === fid); if (ev) { lastFocus.current = fid; setFocus(ev); } }
    else if (fid == null && focus) setFocus(null);
    if (remote.launch && !launch && g.phases[0]) setLaunch(g.phases[0]);
    if (!remote.launch && launch) setLaunch(null);
    const ci = remote.ceremony;
    if (ci != null && ci >= 0 && g.phases[ci]?.ceremony) { if (!ceremony) setCeremony(g.phases[ci].ceremony); }
    else if (ceremony) setCeremony(null);
  }, [remote, g]);
  useEffect(() => { if (viewPhase == null && revealed.count > 1) feedEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [revealed]);
  const shownPhase = viewPhase ?? revealed.phase;

  const statusLabel = current ? current.label : 'The plates are rising';
  const isNight = current?.kind === 'night';
  const nextLabel = revealing ? 'Reveal the rest' : current?.ceremony?.fallen?.length && !current.ceremonyShown ? 'The Fallen' : g.finished ? 'Crown the Victor' : `Next: ${nextStageLabel(g)}`;

  return (
    <div className="container-xxl py-3">
      {flash > 0 && <div key={flash} className="screen-flash" />}
      {focus && <FocusFight game={g} view={view} ev={focus} auto={auto} readOnly={watching}
        onDone={() => { if (watching) return; setFocus(null); setRevealed(r => ({ ...r, count: r.count + 1 })); }}
        onDisable={() => { if (watching) return; setFightScenes(false); if (focus.deaths.length) audio.cannons(focus.deaths.length, 900); setFocus(null); setRevealed(r => ({ ...r, count: r.count + 1 })); }} />}
      {replayScene && g.phases[0] && <LaunchCountdown game={g} phase={g.phases[0]} replay short={speed >= 3} onDone={() => setReplayScene(false)} />}
      {launch && <LaunchCountdown game={g} phase={launch} short={watching ? !!remote.launch?.short : speed >= 3} onDone={watching ? null : endLaunch} onTick={setLaunchLeft} onStep={setLaunchStep} readOnly={watching} remoteLeft={watching ? remote.launch?.left ?? null : null} remoteStep={watching ? remote.launch?.step ?? null : null} />}
      {ceremony && <FallenCeremony game={g} ceremony={ceremony} onDone={watching ? null : () => { setCeremony(null); if (g.finished) onFinish(); }} speed={speed} />}

      <h1 className="visually-hidden">{g.settings.title}: {statusLabel}</h1>
      <div className="capitol-panel p-3 mb-3">
        <div className="status-bar justify-content-between">
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <span className={`status-pill ${isNight ? 'night' : 'day'}`}>{isNight ? '☾' : '☀'} {statusLabel}</span>
            <span className="status-pill">🏟 {ARENAS[g.settings.arena]?.name}</span>
            <span className="status-pill">❤ {aliveCount} of {T.length} alive</span>
            {g.settings.fatedVictors.length > 0 && <span className="status-pill text-gold">✦ Fated: {g.settings.fatedVictors.map(id => T[id]?.name).join(' & ')}</span>}
          </div>
          {watching ? <div className="d-flex flex-wrap gap-2 align-items-center">
            <span className="status-pill text-gold">📡 Watching live</span>
            <button className="btn btn-outline-gold d-lg-none" onClick={() => setShowTracker(s => !s)}>Tributes</button>
          </div> : <div className="d-flex flex-wrap gap-2 align-items-center">
            <label className="tiny text-muted-capitol">Speed</label>
            <input type="range" className="form-range" style={{ width: 110 }} aria-label="Playback speed" min="0" max="4" value={speed} onChange={e => setSpeed(Number(e.target.value))} />
            <button className={`btn ${auto ? 'btn-crimson' : 'btn-outline-gold'}`} onClick={() => { audio.unlock(); setAuto(a => !a); }}>{auto ? '❚❚ Pause' : '▶ Auto-play'}</button>
            <button className="btn btn-gold" onClick={() => { audio.unlock(); advance(); }}>{nextLabel}</button>
            {g.control?.role !== 'observer' && <button className={`btn ${showControl ? 'btn-crimson' : 'btn-outline-gold'}`} onClick={() => setShowControl(s => !s)}>{g.control.role === 'president' ? '🌹 Act as President' : '🎛 Act as Gamemaker'}{g.control.queue.length ? ` (${g.control.queue.length})` : ''}</button>}
            <button className="btn btn-outline-gold d-lg-none" onClick={() => setShowTracker(s => !s)}>Tributes</button>
            {g.settings.director && !g.finished && <button className={`btn ${showDirector ? 'btn-crimson' : 'btn-outline-gold'}`} onClick={() => setShowDirector(s => !s)}>🎬<span className="d-none d-md-inline"> Director</span>{g.doomed?.length ? ` (${g.doomed.length})` : ''}</button>}
            {profile && !g.finished && !g.settings.daily && revealed.phase >= 0 && <button className={`btn ${showGift ? 'btn-crimson' : 'btn-outline-gold'}`} title="Spend sponsor coins on a parachute" onClick={() => setShowGift(s => !s)}>🪂<span className="d-none d-md-inline"> Sponsor</span></button>}
            {onSave && <button className="btn btn-outline-gold" title="Save and continue later" onClick={onSave}>💾<span className="d-none d-md-inline"> Save</span></button>}
          </div>}
        </div>
      </div>

      <div className="row g-3">
        <div className={showTracker ? 'col-lg-8' : 'col-12'}>
          {showGift && profile && !watching && !g.finished && <GiftPanel game={g} view={view} profile={profile} onProfile={onProfile} onClose={() => setShowGift(false)} />}
          {showDirector && g.settings.director && !g.finished && <DirectorPanel game={g} view={view} onClose={() => setShowDirector(false)} onChange={rerender} />}
          {showControl && g.control?.role !== 'observer' && !g.finished && <ControlRoom game={g} view={view} onClose={() => setShowControl(false)} onChange={rerender} />}
          {revealed.phase < 0 && (
            <div className="capitol-panel p-5 text-center">
              <div className="font-display text-gold fs-4 mb-2">{view.filter(t => t.alive).length} tributes stand on their plates.</div>
              {T.some(t => t.death?.day === 0) && <div className="tiny text-muted-capitol mb-2">Never reached the arena: {T.filter(t => t.death?.day === 0).map(t => `${t.name} (D${t.district})`).join(', ')}</div>}
              <div className="font-serif fs-5 text-gold-pale fst-italic mb-3">“Ladies and gentlemen, let the {g.settings.title.replace(/^The /, '')} begin!”</div>
              {watching ? <div className="tiny text-muted-capitol">Waiting for the host to start the countdown…</div> : <button className="btn btn-crimson btn-lg" onClick={startLaunch}>Start the countdown</button>}
              {profile && !watching && <BetPanel game={g} profile={profile} onProfile={onProfile} />}
            </div>
          )}
          {revealed.phase >= 0 && (
            <HScroll className="phase-bar mb-2" hint={false} label="Days and nights">
              {g.phases.slice(0, revealed.phase + 1).map((p, pi) => {
                const evs = pi === revealed.phase ? p.events.slice(0, revealed.count) : p.events;
                const deaths = evs.reduce((n, e) => n + e.deaths.length, 0);
                return (
                  <button key={pi} className={`btn btn-sm ${pi === shownPhase ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setViewPhase(pi === revealed.phase ? null : pi)}>
                    {p.kind === 'night' ? '☾' : p.kind === 'bloodbath' ? '⚔' : '☀'} {p.label}{deaths ? <span className="dot">{deaths}</span> : null}
                  </button>
                );
              })}
            </HScroll>
          )}
          {revealed.phase >= 0 && !showTracker && <TributeStrip view={view} g={g} />}
          {(() => {
            const p = g.phases[shownPhase];
            if (!p) return null;
            const live = shownPhase === revealed.phase;
            const evs = live ? p.events.slice(0, revealed.count) : p.events;
            const deaths = evs.reduce((n, e) => n + e.deaths.length, 0);
            const go = d => { const n = Math.max(0, Math.min(revealed.phase, shownPhase + d)); setViewPhase(n === revealed.phase ? null : n); };
            return (
              <section onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
                onTouchEnd={e => { const dx = e.changedTouches[0].clientX - (touchX.current ?? e.changedTouches[0].clientX); if (Math.abs(dx) > 70) go(dx < 0 ? 1 : -1); touchX.current = null; }}>
                <div className="d-flex justify-content-between align-items-center mt-2 gap-2">
                  <button className="btn btn-sm btn-outline-gold" disabled={shownPhase <= 0} onClick={() => go(-1)}>‹ {g.phases[shownPhase - 1]?.label || ''}</button>
                  <span className="tiny text-muted-capitol d-md-none">swipe for other days</span>
                  <button className="btn btn-sm btn-outline-gold" disabled={shownPhase >= revealed.phase} onClick={() => go(1)}>{shownPhase < revealed.phase ? g.phases[shownPhase + 1]?.label : ''} ›</button>
                </div>
                <div className="phase-head mt-2"><span>{p.kind === 'night' ? '☾' : p.kind === 'bloodbath' ? '⚔' : '☀'} {p.label.toUpperCase()}{!live && <button className="btn btn-link btn-sm text-gold ms-2 p-0" onClick={() => setViewPhase(null)}>back to live ›</button>}{p.kind === 'bloodbath' && !watching && !launch && <button className="btn btn-sm btn-outline-gold ms-2 py-0" onClick={() => setReplayScene(true)}>🎬 Watch the Cornucopia</button>}</span><span className="count">{deaths ? `${deaths} cannon${deaths > 1 ? 's' : ''}` : 'no cannons'}</span></div>
                <div className={`feed-grid ${showTracker ? '' : 'wide'}`}>
                  {evs.map((e, ei) => <EventCard key={e.id} e={e} view={view} g={g} fresh={live && ei === revealed.count - 1} />)}
                </div>
              </section>
            );
          })()}
          <div ref={feedEnd} />
        </div>
        {showTracker && (
          <div className="col-lg-4">
            <div className="capitol-panel p-3 tracker scroll-thin">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="panel-title">Tribute Tracker</div>
                <div className="btn-group btn-group-sm">
                  {['all', 'alive', 'fallen'].map(f => <button key={f} className={`btn ${filter === f ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setFilter(f)}>{f}</button>)}
                </div>
              </div>
              <Tracker g={g} view={view} filter={filter} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function EventCard({ e, view, g, fresh }) {
  const type = e.deaths.length ? 'fatal' : e.type;
  const people = [...new Set(e.ids)].map(id => view[id]).filter(Boolean).slice(0, 4);
  return (
    <div className={`event-card ${e.deaths.length ? 'fatal' : ''} ${fresh && e.deaths.length ? 'flash' : ''}`}>
      {people.length > 0 && (
        <div className="portraits">
          <div className="row-p">{people.slice(0, 2).map(t => <Portrait key={t.id} t={t} size={46} dead={!t.alive} />)}</div>
          {people.length > 2 && <div className="row-p">{people.slice(2, 4).map(t => <Portrait key={t.id} t={t} size={46} dead={!t.alive} />)}</div>}
        </div>
      )}
      <div className="flex-fill">
        <div className="d-flex gap-2 align-items-center mb-1 flex-wrap">
          <span className={`ev-badge ev-${e.type}`}>{BADGE_LABEL[e.type] || e.type}</span>
          {type === 'fatal' && <span className="ev-badge ev-fatal">Fatal</span>}
          {e.arc && <span className="ev-badge ev-story">{ARC_LABEL[e.arc] || 'Story'}</span>}
          {e.hazard && <span className="tiny text-muted-capitol">{e.hazard}</span>}
        </div>
        <div className="story-line"><StoryText text={presidentize(g, e.text)} tributes={view} /></div>
        {e.deaths.length > 0 && <div className="cannon-mark mt-1">{'💥 '.repeat(e.deaths.length)}BOOM. {e.deaths.map(id => view[id]?.name).join(', ')} {e.deaths.length > 1 ? 'have' : 'has'} fallen.</div>}
      </div>
    </div>
  );
}

function Tracker({ g, view, filter }) {
  const list = view.filter(t => filter === 'all' || (filter === 'alive' ? t.alive : !t.alive))
    .sort((a, b) => (b.alive - a.alive) || a.district - b.district);
  const allianceName = t => {
    if (!t.alive || t.alliance == null) return null;
    const a = g.alliances.find(x => x.id === t.alliance);
    return a && a.members.filter(id => g.tributes[id].alive).length > 1 ? a.name : null;
  };
  return (
    <div>
      {list.map(t => {
        const real = g.tributes[t.id];
        const health = t.alive ? real.health : 0;
        return (
          <div key={t.id} className={`tracker-row ${t.alive ? '' : 'dead'}`}>
            <Portrait t={t} size={38} dead={!t.alive} round />
            <div className="flex-fill min-w-0">
              <div className="d-flex justify-content-between">
                <span className="small fw-semibold text-truncate" style={{ color: t.alive ? 'var(--text)' : '#c9a3a3' }}>{t.name.replace(/ \(unnamed\)$/, '')}</span>
                <span className="mini-stat">D{t.district}{t.career ? ' · Career' : ''}</span>
              </div>
              {t.alive ? (
                <>
                  <div className="bar my-1"><span style={{ width: `${health}%`, background: health > 60 ? '#4caf50' : health > 30 ? '#e0a526' : '#d33535' }} /></div>
                  <div className="d-flex flex-wrap gap-1 align-items-center">
                    <span className="mini-stat">⚔ {real.kills.length}</span>
                    <span className="mini-stat">🍖 {100 - real.hunger}</span>
                    <span className="mini-stat">💧 {100 - real.thirst}</span>
                    <span className="mini-stat">🧠 {real.sanity}</span>
                    {real.weapon && <span className="status-tag">{WEAPONS[real.weapon].name}</span>}
                    {real.status.map(s => <span key={s} className="status-tag text-warning">{s}</span>)}
                    {real.defiance > 0 && <span className="status-tag text-gold">defiant</span>}
                    {allianceName(real) && <span className="status-tag text-info">{allianceName(real)}</span>}
                  </div>
                </>
              ) : (
                <div className="mini-stat">Fallen · {real.death?.phaseLabel} · {real.death?.cause}{real.kills.length ? ` · ${real.kills.length} kills` : ''}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Phones: a side-scrolling strip of every tribute instead of the long tracker.
function TributeStrip({ view, g }) {
  const list = [...view].sort((a, b) => (b.alive - a.alive) || a.district - b.district);
  return (
    <HScroll className="tribute-strip mb-2" hint={false} label="Tributes">
      {list.map(t => {
        const h = t.alive ? g.tributes[t.id].health : 0;
        return (
          <div key={t.id} className="ts" title={`${t.name} · D${t.district}`}>
            <Portrait t={t} size={46} round dead={!t.alive} />
            <span className="nm" style={{ color: t.alive ? 'var(--text)' : '#c9a3a3' }}>{t.name.replace(/ \(unnamed\)$/, '').split(' ')[0]}</span>
            <span className="d-block text-muted-capitol">D{t.district}{t.alive && g.tributes[t.id].kills.length ? ` · ⚔${g.tributes[t.id].kills.length}` : ''}</span>
            <div className="hb"><span style={{ width: `${h}%`, background: h > 60 ? '#4caf50' : h > 30 ? '#e0a526' : '#d33535' }} /></div>
          </div>
        );
      })}
    </HScroll>
  );
}
