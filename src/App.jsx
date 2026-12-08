import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Header } from './components/common.jsx';
import SetupScreen, { cloneRoster } from './components/SetupScreen.jsx';
const PrequelScreen = lazy(() => import('./components/PrequelScreen.jsx'));
// Later screens load on demand so the first visit downloads less.
const ArenaScreen = lazy(() => import('./components/ArenaScreen.jsx'));
const EpilogueScreen = lazy(() => import('./components/EpilogueScreen.jsx'));
const ChronicleScreen = lazy(() => import('./components/ChronicleScreen.jsx'));
import { createGame } from './engine/simulation.js';
import { runPrequel } from './engine/prequel.js';
import { loadChronicle, recordYear, saveChronicle, applyVeterans } from './engine/chronicle.js';
import { audio } from './audio/audio.js';
import { saveGame, loadSave, saveSummary, clearSave, serialize } from './engine/save.js';
import { WatchHost, roomFromUrl } from './net/watch.js';
import { WatchPanel, WatchView } from './components/WatchParty.jsx';
import { HallScreen, Coins } from './components/Capitol.jsx';
import { loadProfile, dailyBonus, unlock, dailySeed, dailyPreset, todayKey } from './engine/profile.js';
import { PRESETS } from './data/presets.js';

export default function App() {
  const room = React.useMemo(roomFromUrl, []);
  return room ? <WatchView room={room} /> : <HostApp />;
}

function HostApp() {
  const [screen, setScreen] = useState('setup');
  const [setup, setSetup] = useState(null); // last setup, for replays
  const [game, setGame] = useState(null);
  const [stages, setStages] = useState([]);
  const [chronicle, setChronicleState] = useState(() => loadChronicle());
  const [yearMode, setYearMode] = useState(null); // settings of the Chronicle year being played
  const recorded = useRef(false);
  const [prequelIdx, setPrequelIdx] = useState(0);
  const [saved, setSaved] = useState(() => saveSummary());
  const [toast, setToast] = useState('');
  // A phone showing the desktop layout (Chrome's "Desktop site" is on): suggest the phone layout.
  const [desktopOnPhone, setDesktopOnPhone] = useState(() => {
    try { return !sessionStorage.getItem('hg-desktop-tip') && window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600 && window.innerWidth > 800; } catch { return false; }
  });
  // Sponsor coins, achievements, the Hall of Fame and cosmetics (this browser only).
  const [profile, setProfile] = useState(() => { const p = loadProfile(); dailyBonus(p); return p; });
  const bumpProfile = () => setProfile(p => ({ ...p }));

  // Save & continue. Saved automatically at every step, and by the Save button.
  // Watch party: friends follow along. The story goes out as a snapshot whenever it moves on.
  const hostRef = useRef(null);
  const [party, setParty] = useState(null);
  const [showParty, setShowParty] = useState(false);
  const [arenaUi, setArenaUi] = useState(null);
  const shareSnap = st => { if (hostRef.current && st.game) hostRef.current.setSnap(serialize({ game: st.game, stages: st.stages, screen: st.screen, prequelIdx: st.prequelIdx })); };
  // Friends' predictions: who dies in the next phase. 3 points for a hit, 1 more if they died first.
  const pred = useRef({ picks: {}, scores: {}, scored: new Set() });
  const [predTick, setPredTick] = useState(0);
  const gameRef = useRef(null); gameRef.current = game;
  const onViewerData = (peerId, m) => {
    const g = gameRef.current;
    if (m.t !== 'predict' || !g || g.finished) return;
    const name = String(m.name || 'Viewer').slice(0, 20);
    if (m.phase !== g.phases.length || !g.tributes[m.pick]?.alive) return; // only the phase nobody has seen yet
    pred.current.picks[peerId] = { name, pick: m.pick, phase: m.phase };
    pred.current.scores[name] ??= 0;
    setPredTick(x => x + 1);
  };
  const scoreboard = () => Object.entries(pred.current.scores).sort((a, b) => b[1] - a[1]).map(([name, pts]) => ({ name, pts }));
  useEffect(() => {
    const rv = arenaUi?.revealed; const g = game;
    if (!rv || !g || rv.phase < 0 || pred.current.scored.has(rv.phase)) return;
    const ph = g.phases[rv.phase];
    if (!ph || rv.count < ph.events.length) return;
    pred.current.scored.add(rv.phase);
    const first = ph.events.flatMap(e => e.deaths)[0];
    Object.values(pred.current.picks).filter(x => x.phase === rv.phase).forEach(x => {
      if (ph.deaths.includes(x.pick)) pred.current.scores[x.name] = (pred.current.scores[x.name] || 0) + 3 + (x.pick === first ? 1 : 0);
    });
    setPredTick(x => x + 1);
  }, [arenaUi]);
  const startParty = () => {
    hostRef.current?.close();
    pred.current = { picks: {}, scores: {}, scored: new Set() };
    hostRef.current = new WatchHost(st => setParty({ ...st }), onViewerData);
    setParty({ ready: false, viewers: 0 });
    if (game) shareSnap({ game, stages, screen, prequelIdx });
    hostRef.current.setUi({ screen, prequelIdx, arena: arenaUi });
  };
  const stopParty = () => { hostRef.current?.close(); hostRef.current = null; setParty(null); };
  useEffect(() => {
    hostRef.current?.setUi({
      screen, prequelIdx, arena: screen === 'arena' ? arenaUi : null,
      predict: game && screen === 'arena' && !game.finished ? { phase: game.phases.length, scores: scoreboard(), made: Object.values(pred.current.picks).filter(x => x.phase === game.phases.length).length } : { scores: scoreboard() },
    });
  }, [screen, prequelIdx, arenaUi, predTick]);
  useEffect(() => () => hostRef.current?.close(), []);
  useEffect(() => { if (party?.viewers > 0 && unlock(profile, 'party')) bumpProfile(); }, [party?.viewers]);

  const persist = (over = {}, manual = false) => {
    if (!game && !over.game) return;
    const state = { game, stages, screen, setup, yearMode, prequelIdx, recorded: recorded.current, ...over };
    shareSnap(state);
    const ok = saveGame(state);
    setSaved(saveSummary());
    if (manual) { setToast(ok ? 'Saved in this browser. Continue any time from the home screen.' : 'Could not save: this browser\'s storage is full.'); setTimeout(() => setToast(''), 3500); }
  };
  const resume = () => {
    const d = loadSave();
    if (!d) { setSaved(null); return; }
    setGame(d.game); setStages(d.stages || []); setSetup(d.setup || null); setYearMode(d.yearMode || null);
    setPrequelIdx(d.prequelIdx || 0); recorded.current = !!d.recorded;
    setScreen(d.screen === 'epilogue' && !d.game.finished ? 'arena' : d.screen || 'arena');
  };
  useEffect(() => { if (game && ['prequel', 'arena', 'epilogue'].includes(screen)) persist(); }, [screen, prequelIdx]);

  const setChronicle = c => { saveChronicle(c); setChronicleState({ ...c }); };

  // Browsers block audio until the first click: unlock on any interaction.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [screen]);

  const start = cfg => {
    setSetup(cfg);
    const ym = cfg.settings.daily ? null : yearMode;
    const meta = { ...(cfg.preset || {}), ...(ym || {}) };
    const g = createGame(ym ? applyVeterans(chronicle, cloneRoster(cfg.roster)) : cloneRoster(cfg.roster), {
      ...cfg.settings,
      bonds: structuredClone(cfg.presetId && cfg.preset?.bonds ? cfg.preset.bonds.filter(b => b.names.every(n => cfg.roster.some(t => t.name === n))) : []),
      president: ym?.president || cfg.settings.president || 'Coriolanus Snow',
      headGamemaker: cfg.settings.headGamemaker || '',
      controlRole: cfg.settings.controlRole || 'observer',
    }, cfg.seed ?? Math.floor(Math.random() * 1e9));
    const st = runPrequel(g, meta, { interactive: !cfg.settings.daily }); // the Daily Reaping plays the same for everyone
    recorded.current = false;
    setPrequelIdx(0);
    setGame(g); setStages(st); setScreen('prequel');
  };

  const playDaily = () => {
    const date = todayKey();
    const preset = PRESETS[dailyPreset(date)];
    setYearMode(null);
    start({
      roster: preset.tributes, presetId: preset.id, preset, seed: dailySeed(date), fated: [],
      settings: { title: `${preset.title} · Daily Reaping`, gameNumber: preset.gameNumber, arena: preset.arena, intensity: 'standard', ruleChange: !!preset.ruleChange, sponsors: true, headGamemaker: preset.headGamemaker || '', controlRole: 'observer', daily: date },
    });
  };

  const finish = () => {
    if (yearMode && game && !recorded.current) {
      recorded.current = true;
      const c = recordYear(chronicle, game);
      if (c.ended === 'rebellion' && unlock(profile, 'mockingjay')) bumpProfile();
      if (c.complete && unlock(profile, 'century')) bumpProfile();
      setChronicle(c);
    }
    setScreen('epilogue');
  };

  const playYear = s => {
    setYearMode(s);
    setSetup({
      roster: s.roster,
      settings: { title: s.title, gameNumber: s.gameNumber, arena: s.arena, hazardSets: s.hazardSets, intensity: 'standard', ruleChange: !!s.preset?.ruleChange, sponsors: true, president: s.president, headGamemaker: s.preset?.headGamemaker || '', controlRole: 'observer' },
      presetId: s.presetId || 'custom', preset: s.preset || null, fated: [],
    });
    setScreen('setup-year');
  };

  const home = () => { audio.stopMusic(400); setYearMode(null); setScreen('setup'); };

  return (
    <>
      <Header onHome={home} onChronicle={() => { audio.stopMusic(400); setScreen('chronicle'); }}
        right={<><button className="btn btn-sm btn-outline-gold" title="Hall of Victors, achievements, wardrobe and the Daily Reaping" onClick={() => { audio.stopMusic(400); setScreen('hall'); }}>🏆 <span className="d-none d-sm-inline"><Coins n={profile.coins} /></span></button><button className={`btn btn-sm ${party ? 'btn-crimson' : 'btn-outline-gold'}`} title="Watch party: friends follow your Games live" onClick={() => setShowParty(x => !x)}>📡{party?.ready ? ` ${party.viewers}` : ''}<span className="d-none d-md-inline">{party ? '' : ' Watch party'}</span></button></>} />
      {showParty && <WatchPanel party={party} onStart={startParty} onStop={stopParty} onClose={() => setShowParty(false)} scores={scoreboard()} />}
      {toast && <div className="save-toast">{toast}</div>}
      {desktopOnPhone && (
        <div className="container-xl pt-2">
          <div className="capitol-panel p-2 px-3 d-flex align-items-center gap-2 small">
            <span className="flex-fill">📱 This phone is showing the desktop layout. For the phone layout, open Chrome's ⋮ menu and untick <b>Desktop site</b>.</span>
            <button type="button" className="btn btn-sm btn-outline-gold" onClick={() => { sessionStorage.setItem('hg-desktop-tip', '1'); setDesktopOnPhone(false); }}>OK</button>
          </div>
        </div>
      )}
      <main id="main"><Suspense fallback={<div className="text-center text-muted-capitol py-5">Loading…</div>}>
      {screen === 'hall' && <HallScreen profile={profile} onProfile={bumpProfile} onDaily={playDaily} />}
      {screen === 'setup' && !profile.daily[todayKey()] && (
        <div className="container-xl pt-3">
          <div className="capitol-panel p-3 d-flex flex-wrap align-items-center justify-content-between gap-2 daily-card">
            <div>
              <div className="panel-title">📅 Today's Daily Reaping</div>
              <div className="small">{PRESETS[dailyPreset()].title}: the same Games for everyone today. Place a bet and see if you call the winner.</div>
            </div>
            <button className="btn btn-gold" onClick={playDaily}>Play today's Reaping</button>
          </div>
        </div>
      )}
      {screen === 'setup' && saved && (
        <div className="container-xl pt-3">
          <div className="capitol-panel p-3 d-flex flex-wrap align-items-center justify-content-between gap-2 continue-card">
            <div>
              <div className="panel-title">💾 Continue your saved Games</div>
              <div className="small">{saved.title} · {saved.screen === 'prequel' ? 'before the arena' : saved.finished ? 'finished' : `day ${saved.day}, ${saved.alive} of ${saved.total} alive`}</div>
              <div className="tiny text-muted-capitol">Saved {new Date(saved.savedAt).toLocaleString()}</div>
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-gold" onClick={resume}>Continue</button>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => { if (window.confirm('Delete this saved Games?')) { clearSave(); setSaved(null); } }}>Delete</button>
            </div>
          </div>
        </div>
      )}
      {screen === 'setup' && <SetupScreen key="setup" initial={setup && !yearMode ? setup : null} onStart={start} />}
      {screen === 'setup-year' && <SetupScreen key={`year-${yearMode?.gameNumber}`} initial={setup} chronicleYear={yearMode?.gameNumber} onStart={start} />}
      {screen === 'prequel' && game && <PrequelScreen game={game} stages={stages} initialIdx={prequelIdx} onStage={setPrequelIdx} onSave={() => persist({}, true)} onChange={() => persist()} onEnterArena={() => setScreen('arena')} />}
      {screen === 'arena' && game && <ArenaScreen key={game.seed} game={game} onFinish={finish} onPhase={() => persist()} onSave={() => persist({}, true)} onUi={setArenaUi} profile={profile} onProfile={bumpProfile} />}
      {screen === 'epilogue' && game && (
        <EpilogueScreen game={game} chronicle={yearMode ? chronicle : null}
          onChronicleNext={() => { setYearMode(null); setScreen('chronicle'); }}
          onReplay={() => { if (yearMode) { setYearMode(null); setScreen('chronicle'); } else start(setup); }}
          onNewGame={home} onChange={() => persist()} profile={profile} onProfile={bumpProfile} />
      )}
      {screen === 'chronicle' && <ChronicleScreen chronicle={chronicle} setChronicle={setChronicle} onPlayYear={playYear} />}
      </Suspense></main>
      <footer className="text-center tiny text-muted-capitol py-4">
        A fan-made story generator. Characters and Panem belong to Suzanne Collins and Lionsgate; portraits link to The Hunger Games Wiki.
      </footer>
    </>
  );
}
