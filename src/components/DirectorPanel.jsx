import React from 'react';
import { Portrait } from './common.jsx';

// Director's cut: rewrite the Games while they run. Pick the winner from whoever is left,
// and mark who dies in the next phase. The story explains it; the cameras never know.
export default function DirectorPanel({ game, view, onClose, onChange }) {
  const g = game;
  const alive = view.filter(t => t.alive);
  const count = g.settings.victorCount === 2 ? 2 : 1;
  const fated = g.settings.fatedVictors.filter(id => view[id]?.alive);
  const doomed = g.doomed || (g.doomed = []);
  const setWinner = (slot, v) => {
    const next = [...fated];
    if (v === '') next.splice(slot, 1); else next[slot] = Number(v);
    g.settings.fatedVictors = [...new Set(next.filter(x => x != null))].slice(0, count);
    g.doomed = doomed.filter(id => !g.settings.fatedVictors.includes(id));
    onChange();
  };
  const toggleDoom = id => {
    g.doomed = doomed.includes(id) ? doomed.filter(x => x !== id) : [...doomed, id];
    onChange();
  };
  const setCount = n => { g.settings.victorCount = n; g.settings.fatedVictors = fated.slice(0, n); onChange(); };

  return (
    <div className="capitol-panel p-3 mb-3 director-panel">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="panel-title">🎬 Director's cut</div>
        <button className="btn btn-sm btn-outline-gold" onClick={onClose}>Close</button>
      </div>
      <div className="row g-2">
        <div className="col-md-5">
          <label className="form-label tiny text-muted-capitol mb-1">Victors</label>
          <div className="btn-group w-100 mb-2">
            <button className={`btn btn-sm ${count === 1 ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setCount(1)}>One</button>
            <button className={`btn btn-sm ${count === 2 ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setCount(2)} disabled={alive.length < 2}>Two</button>
          </div>
          {Array.from({ length: count }, (_, slot) => (slot === 0 || fated[0] != null) && (
            <select key={slot} className="form-select form-select-sm mb-1" value={fated[slot] ?? ''} onChange={e => setWinner(slot, e.target.value)} aria-label={`Winner ${slot + 1}`}>
              <option value="">{slot === 0 ? 'Left to the odds' : 'Second victor: the story picks'}</option>
              {alive.filter(t => slot === 0 || t.id !== fated[0]).map(t => <option key={t.id} value={t.id}>✦ {t.name} (D{t.district})</option>)}
            </select>
          ))}
          <div className="tiny text-muted-capitol">Change it as often as you like. Only tributes still alive can win.</div>
        </div>
        <div className="col-md-7">
          <label className="form-label tiny text-muted-capitol mb-1">Who dies next {doomed.length ? `(${doomed.length} marked)` : ''}</label>
          <div className="hscroll pb-2">
            {alive.filter(t => !g.settings.fatedVictors.includes(t.id)).map(t => (
              <button key={t.id} className={`doom-chip ${doomed.includes(t.id) ? 'on' : ''}`} onClick={() => toggleDoom(t.id)} title={t.name}>
                <Portrait t={t} size={40} round />
                <span>{t.name.replace(/ \(unnamed\)$/, '').split(' ')[0]}</span>
              </button>
            ))}
          </div>
          <div className="tiny text-muted-capitol">Marked tributes die in the next day or night: another tribute finds them, or the arena does.</div>
        </div>
      </div>
    </div>
  );
}
