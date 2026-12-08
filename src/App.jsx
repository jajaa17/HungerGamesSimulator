import React, { useEffect, useRef, useState } from 'react';
import { Header } from './components/common.jsx';
import SetupScreen, { cloneRoster } from './components/SetupScreen.jsx';
import PrequelScreen from './components/PrequelScreen.jsx';
import ArenaScreen from './components/ArenaScreen.jsx';
import EpilogueScreen from './components/EpilogueScreen.jsx';
import ChronicleScreen from './components/ChronicleScreen.jsx';
import { createGame } from './engine/simulation.js';
import { runPrequel } from './engine/prequel.js';
import { loadChronicle, recordYear, saveChronicle } from './engine/chronicle.js';
import { audio } from './audio/audio.js';
import { saveGame, loadSave, saveSummary, clearSave, serialize } from './engine/save.js';
import { WatchHost, roomFromUrl } from './net/watch.js';
import { WatchPanel, WatchView } from './components/WatchParty.jsx';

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

  // Save & continue. Saved automatically at every step, and by the Save button.
  // Watch party: friends follow along. The story goes out as a snapshot whenever it moves on.
  const hostRef = useRef(null);
  const [party, setParty] = useState(null);
  const [showParty, setShowParty] = useState(false);
  const [arenaUi, setArenaUi] = useState(null);
  const shareSnap = st => { if (hostRef.current && st.game) hostRef.current.setSnap(serialize({ game: st.game, stages: st.stages, screen: st.screen, prequelIdx: st.prequelIdx })); };
  const startParty = () => {
    hostRef.current?.close();
    hostRef.current = new WatchHost(st => setParty({ ...st }));
    setParty({ ready: false, viewers: 0 });
    if (game) shareSnap({ game, stages, screen, prequelIdx });
    hostRef.current.setUi({ screen, prequelIdx, arena: arenaUi });
  };
  const stopParty = () => { hostRef.current?.close(); hostRef.current = null; setParty(null); };
  useEffect(() => { hostRef.current?.setUi({ screen, prequelIdx, arena: screen === 'arena' ? arenaUi : null }); }, [screen, prequelIdx, arenaUi]);
  useEffect(() => () => hostRef.current?.close(), []);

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
    const meta = { ...(cfg.preset || {}), ...(yearMode || {}) };
    const g = createGame(cloneRoster(cfg.roster), {
      ...cfg.settings,
      bonds: structuredClone(cfg.presetId && cfg.preset?.bonds ? cfg.preset.bonds.filter(b => b.names.every(n => cfg.roster.some(t => t.name === n))) : []),
      president: yearMode?.president || cfg.settings.president || 'Coriolanus Snow',
      headGamemaker: cfg.settings.headGamemaker || '',
      controlRole: cfg.settings.controlRole || 'observer',
    });
    const st = runPrequel(g, meta, { interactive: true });
    recorded.current = false;
    setPrequelIdx(0);
    setGame(g); setStages(st); setScreen('prequel');
  };

  const finish = () => {
    if (yearMode && game && !recorded.current) { recorded.current = true; setChronicle(recordYear(chronicle, game)); }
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
        right={<button className={`btn btn-sm ${party ? 'btn-crimson' : 'btn-outline-gold'}`} title="Watch party: friends follow your Games live" onClick={() => setShowParty(x => !x)}>📡{party?.ready ? ` ${party.viewers}` : ''}<span className="d-none d-md-inline">{party ? '' : ' Watch party'}</span></button>} />
      {showParty && <WatchPanel party={party} onStart={startParty} onStop={stopParty} onClose={() => setShowParty(false)} />}
      {toast && <div className="save-toast">{toast}</div>}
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
      {screen === 'arena' && game && <ArenaScreen key={game.seed} game={game} onFinish={finish} onPhase={() => persist()} onSave={() => persist({}, true)} onUi={setArenaUi} />}
      {screen === 'epilogue' && game && (
        <EpilogueScreen game={game} chronicle={yearMode ? chronicle : null}
          onChronicleNext={() => { setYearMode(null); setScreen('chronicle'); }}
          onReplay={() => { if (yearMode) { setYearMode(null); setScreen('chronicle'); } else start(setup); }}
          onNewGame={home} onChange={() => persist()} />
      )}
      {screen === 'chronicle' && <ChronicleScreen chronicle={chronicle} setChronicle={setChronicle} onPlayYear={playYear} />}
      <footer className="text-center tiny text-muted-capitol py-4">
        A fan-made story generator. Characters and Panem belong to Suzanne Collins and Lionsgate; portraits link to The Hunger Games Wiki.
      </footer>
    </>
  );
}
