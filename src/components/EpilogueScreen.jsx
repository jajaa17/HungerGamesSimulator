import React, { useEffect, useMemo, useState } from 'react';
import { buildMemoir, buildRetribution, capitolBroadcast } from '../engine/epilogue.js';
import { finalJudgement } from '../engine/control.js';
import { ordinal, presidentize } from '../engine/simulation.js';
import { plain } from '../engine/text.js';
import { Portrait, Seal } from './common.jsx';
import { audio } from '../audio/audio.js';
import VictoryStory from './VictoryStory.jsx';
import { Framed, RewardsPanel, ShareCardButton } from './Capitol.jsx';
import { recordGame } from '../engine/profile.js';

export default function EpilogueScreen({ game, onNewGame, onReplay, chronicle, onChronicleNext, onChange, readOnly = false, profile = null, onProfile }) {
  const g = game;
  const T = g.tributes;
  const victors = g.victors.map(id => T[id]);
  const memoir = useMemo(() => buildMemoir(g), [g]);
  const [ver, setVer] = useState(0);
  const retribution = useMemo(() => buildRetribution(g), [g, ver, g.victory?.closed]);
  const broadcast = useMemo(() => capitolBroadcast(g), [g]);
  const judgement = useMemo(() => { if (g.judgement === undefined) g.judgement = finalJudgement(g); return g.judgement; }, [g]);
  const [tab, setTab] = useState(g.victory?.done ? 'memoir' : 'victory');
  const P = s => presidentize(g, s);
  useEffect(() => { audio.stopMusic(500); }, []);
  // Settle bets, unlock achievements, add the victors to the Hall of Fame (once per Games).
  const [rewards, setRewards] = useState(() => g.rewards || null);
  useEffect(() => {
    if (readOnly || !profile || g.rewards) return;
    const res = recordGame(profile, g);
    if (res) { g.rewards = res; setRewards(res); onProfile?.(); onChange?.(); }
  }, []);
  const frame = readOnly ? '' : profile?.equipped.frame || '';
  const outfit = readOnly ? '' : profile?.equipped.outfit || '';

  const leaderboard = [...T].sort((a, b) => b.kills.length - a.kills.length || (a.death ? a.death.order : 999) - (b.death ? b.death.order : 999)).filter(t => t.kills.length);
  const placements = [...T].sort((a, b) => (b.death ? b.death.order : 9999) - (a.death ? a.death.order : 9999));

  const download = () => {
    const text = [`${g.settings.title}`, '', ...broadcast.map(P), '', ...(judgement ? [judgement.title.toUpperCase(), ...judgement.lines.map(P), ''] : []), 'THE VICTOR\'S ACCOUNT', '', ...memoir.map(P), '', ...retribution.flatMap(r => [r.title.toUpperCase(), ...r.lines.map(P), '']),
      'THE FALLEN', ...placements.filter(t => t.death).map(t => `${t.death.placement}. ${t.name} (D${t.district}): ${t.death.memoir}, ${t.death.phaseLabel}`)].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([plain(text, id => T[id]?.name)], { type: 'text/plain' }));
    a.download = `${g.settings.title.replace(/\W+/g, '-')}.txt`; a.click();
  };

  return (
    <div className="container-xl py-4">
      {!readOnly && profile && <RewardsPanel result={rewards} profile={profile} />}
      <div className={`capitol-panel broadcast p-4 p-md-5 text-center mb-4 position-relative overflow-hidden ${outfit ? `outfit-${outfit}` : ''}`}>
        <div className="position-absolute top-50 start-50 translate-middle opacity-25"><Seal size={380} /></div>
        <div className="position-relative">
          <div className="font-display text-gold-pale small mb-2" style={{ letterSpacing: '.4em' }}>A CAPITOL BROADCAST</div>
          <h1 className="font-display text-gold mb-4">THE VICTOR{victors.length > 1 ? 'S' : ''} OF THE {ordinal(g.settings.gameNumber).toUpperCase()} HUNGER GAMES</h1>
          <div className="d-flex justify-content-center gap-4 flex-wrap mb-4">
            {victors.map(v => (
              <div key={v.id}>
                <Framed frame={frame}><Portrait t={v} size={200} className="victor-portrait" round /></Framed>
                <div className="font-display fs-3 text-gold-pale mt-3">{v.name}</div>
                <div className="text-muted-capitol">District {v.district} · {v.kills.length} kill{v.kills.length === 1 ? '' : 's'}{v.defiance ? ' · marked by the Capitol' : ''}</div>
              </div>
            ))}
          </div>
          {broadcast.map((l, i) => <p key={i} className={`font-serif ${i === broadcast.length - 1 ? 'font-display text-gold mt-3' : 'fs-5'}`}>{P(l)}</p>)}
          <p className="tiny text-muted-capitol fst-italic mb-0">The victor survived the arena. The Capitol won the Games.</p>
        </div>
      </div>

      <ul className="nav nav-pills justify-content-center mb-3 gap-2">
        {[['victory', '👑 Crowning & After'], ['memoir', '📖 The Victor’s Account'], ['after', '🌹 After the Games'], ['fallen', '🕯 The Fallen'], ['timeline', '🎛 Gamemaker Log']].map(([k, l]) => (
          <li className="nav-item" key={k}><button className={`btn ${tab === k ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setTab(k)}>{l}</button></li>
        ))}
      </ul>

      {tab === 'victory' && <VictoryStory game={g} readOnly={readOnly} onChange={() => { setVer(v => v + 1); onChange?.(); }} onDone={() => setTab('memoir')} />}

      {tab === 'memoir' && (
        <div className="capitol-panel p-4 p-md-5 memoir">
          <div className="font-display text-gold small mb-3" style={{ letterSpacing: '.3em' }}>AS TOLD BY {victors[0]?.name.toUpperCase()}</div>
          {memoir.map((p, i) => <p key={i}>{P(p)}</p>)}
        </div>
      )}

      {tab === 'after' && (
        <div className="row g-3">
          {judgement && (
            <div className="col-12">
              <div className="capitol-panel retribution p-4" style={{ borderLeftColor: judgement.executed ? 'var(--crimson-bright)' : 'var(--gold)' }}>
                <h2 className="h5 font-display text-gold mb-2">{judgement.executed ? '🍇 ' : '🎛 '}{P(judgement.title)}</h2>
                {judgement.lines.map((l, j) => <p key={j} className="font-serif fs-5 mb-2">{P(l)}</p>)}
              </div>
            </div>
          )}
          {retribution.map((r, i) => (
            <div key={i} className="col-12">
              <div className="capitol-panel retribution p-4">
                <div className="d-flex gap-3 align-items-center mb-2">
                  <Portrait t={T[r.who]} size={56} round dead={!T[r.who].alive} />
                  <h2 className="h5 font-display text-gold mb-0">{P(r.title)}</h2>
                </div>
                {r.lines.map((l, j) => <p key={j} className="font-serif fs-5 mb-2">{P(l)}</p>)}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'fallen' && (
        <div className="row g-3">
          <div className="col-md-5">
            <div className="capitol-panel p-3">
              <div className="panel-title mb-2">Kill leaderboard</div>
              <div className="scroll-box scroll-thin" tabIndex={0} role="region" aria-label="Kill leaderboard">
              {leaderboard.length ? leaderboard.map((t, i) => (
                <div key={t.id} className="d-flex align-items-center gap-2 py-1 border-bottom border-gold">
                  <span className="font-display text-gold" style={{ width: 22 }}>{i + 1}</span>
                  <Portrait t={t} size={34} round dead={!t.alive} />
                  <span className="flex-fill small">{t.name} <span className="text-muted-capitol">D{t.district}</span></span>
                  <span className="font-display">{t.kills.length}</span>
                </div>
              )) : <div className="text-muted-capitol small">No tribute killed another. The arena did it all.</div>}
              </div>
            </div>
          </div>
          <div className="col-md-7">
            <div className="capitol-panel p-3">
              <div className="panel-title mb-2">Final placements</div>
              <div className="scroll-box scroll-thin" tabIndex={0} role="region" aria-label="Final placements">
              {placements.map(t => (
                <div key={t.id} className="d-flex align-items-center gap-2 py-1 border-bottom border-gold">
                  <span className="font-display text-gold" style={{ width: 28 }}>{t.death ? t.death.placement : 1}</span>
                  <Portrait t={t} size={34} round dead={!!t.death} />
                  <div className="flex-fill small">
                    <div>{t.name} <span className="text-muted-capitol">D{t.district}</span></div>
                    <div className="tiny text-muted-capitol">{t.death ? `${t.death.memoir} · ${t.death.phaseLabel}${t.death.killer != null ? ` · by ${T[t.death.killer].name}` : ''}` : 'Victor'}</div>
                  </div>
                </div>
              ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'timeline' && (
        <div className="capitol-panel p-4 scroll-box scroll-thin" tabIndex={0} role="region" aria-label="Gamemaker log">
          {g.timeline.map((e, i) => (
            <div key={i} className="timeline-item"><span className="font-display text-gold small me-2">DAY {e.day}</span>{P(e.text)}</div>
          ))}
        </div>
      )}

      {!readOnly && <div className="mt-4"><ShareCardButton game={g} profile={profile} /></div>}
      {!readOnly && <div className="d-flex justify-content-center gap-2 mt-4 flex-wrap">
        {chronicle && !chronicle.ended && !chronicle.complete && <button className="btn btn-gold" onClick={onChronicleNext}>Continue the Chronicle →</button>}
        {chronicle && (chronicle.ended || chronicle.complete) && <button className={`btn btn-gold${chronicle.ended === 'rebellion' ? ' btn-mockingjay' : ''}`} onClick={onChronicleNext}>{chronicle.ended === 'rebellion' ? '🕊 The Mockingjay rises →' : 'See how the Chronicle ends →'}</button>}
        <button className="btn btn-outline-gold" onClick={onReplay}>↺ Same tributes, new story</button>
        <button className="btn btn-outline-gold" onClick={onNewGame}>New Games</button>
        <button className="btn btn-outline-gold" onClick={download}>⬇ Save the story (.txt)</button>
      </div>}
    </div>
  );
}
