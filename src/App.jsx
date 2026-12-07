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

export default function App() {
  const [screen, setScreen] = useState('setup');
  const [setup, setSetup] = useState(null); // last setup, for replays
  const [game, setGame] = useState(null);
  const [stages, setStages] = useState([]);
  const [chronicle, setChronicleState] = useState(() => loadChronicle());
  const [yearMode, setYearMode] = useState(null); // settings of the Chronicle year being played
  const recorded = useRef(false);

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
        right={game && screen !== 'arena' && screen !== 'setup' ? null : null} />
      {screen === 'setup' && <SetupScreen key="setup" initial={setup && !yearMode ? setup : null} onStart={start} />}
      {screen === 'setup-year' && <SetupScreen key={`year-${yearMode?.gameNumber}`} initial={setup} chronicleYear={yearMode?.gameNumber} onStart={start} />}
      {screen === 'prequel' && game && <PrequelScreen game={game} stages={stages} onEnterArena={() => setScreen('arena')} />}
      {screen === 'arena' && game && <ArenaScreen key={game.seed} game={game} onFinish={finish} />}
      {screen === 'epilogue' && game && (
        <EpilogueScreen game={game} chronicle={yearMode ? chronicle : null}
          onChronicleNext={() => { setYearMode(null); setScreen('chronicle'); }}
          onReplay={() => { if (yearMode) { setYearMode(null); setScreen('chronicle'); } else start(setup); }}
          onNewGame={home} />
      )}
      {screen === 'chronicle' && <ChronicleScreen chronicle={chronicle} setChronicle={setChronicle} onPlayYear={playYear} />}
      <footer className="text-center tiny text-muted-capitol py-4">
        A fan-made story generator. Characters and Panem belong to Suzanne Collins and Lionsgate; portraits link to The Hunger Games Wiki.
      </footer>
    </>
  );
}
