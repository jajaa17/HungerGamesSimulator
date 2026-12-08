import React, { useMemo, useRef, useState } from 'react';
import { PRESETS } from '../data/presets.js';
import { DISTRICTS, DISTRICT_IDS, ARCHETYPE_LIST, GENDERS, CAREER_DISTRICTS } from '../data/districts.js';
import { randomName, randomPortrait } from '../data/names.js';
import { ARENAS } from '../engine/hazards.js';
import { Portrait, Seal, pressable } from './common.jsx';
import HScroll from './HScroll.jsx';

const ROMAN = { '50th': 'L', '74th': 'LXXIV', '75th': 'LXXV', brainrot: 'LXVII', custom: '✦' };
const INTENSITIES = [['off', 'Off'], ['low', 'Low'], ['standard', 'Standard'], ['brutal', 'Brutal']];

// Older exports and hand-written files: keep what makes sense, fill in the rest.
export function normaliseTribute(t, i) {
  const district = Math.min(13, Math.max(1, Math.round(Number(t?.district)) || 1));
  const gender = GENDERS.includes(t?.gender) ? t.gender : 'Female';
  const stats = {};
  if (t?.stats && typeof t.stats === 'object') Object.entries(t.stats).forEach(([k, v]) => { if (['combat', 'stealth', 'survival', 'intellect', 'charisma'].includes(k) && Number.isFinite(Number(v))) stats[k] = Number(v); });
  return {
    name: typeof t?.name === 'string' && t.name.trim() ? t.name.slice(0, 60) : `Tribute ${i + 1}`,
    district, gender, career: typeof t?.career === 'boolean' ? t.career : CAREER_DISTRICTS.includes(district),
    archetype: ARCHETYPE_LIST.includes(t?.archetype) ? t.archetype : 'Forager',
    signature: typeof t?.signature === 'string' ? t.signature : null,
    portrait: typeof t?.portrait === 'string' ? t.portrait : '', stats,
  };
}
function presetSettings(p) {
  return { title: p.title, gameNumber: p.gameNumber, arena: p.arena, hazardSets: [p.arena], intensity: 'standard', ruleChange: !!p.ruleChange, sponsors: true,
    headGamemaker: p.headGamemaker || '', president: 'Coriolanus Snow', controlRole: 'observer' };
}
export function mergeSettings(d) {
  const base = presetSettings(PRESETS.custom || PRESETS['74th']);
  const s = d && typeof d === 'object' ? d : {};
  const arena = ARENAS[s.arena] ? s.arena : base.arena;
  const sets = Array.isArray(s.hazardSets) ? s.hazardSets.filter(k => ARENAS[k]) : [];
  return { ...base, ...s, arena, hazardSets: sets.length ? sets : [arena], title: typeof s.title === 'string' ? s.title : base.title,
    gameNumber: Number(s.gameNumber) || base.gameNumber, intensity: INTENSITIES.some(([k]) => k === s.intensity) ? s.intensity : 'standard',
    favoredDistricts: Array.isArray(s.favoredDistricts) ? s.favoredDistricts.map(Number).filter(Boolean) : [], victorCount: s.victorCount === 2 ? 2 : 1 };
}

export const cloneRoster = list => list.map(t => ({ ...t, stats: { ...(t.stats || {}) } }));

export default function SetupScreen({ initial, chronicleYear, onStart }) {
  const [presetId, setPresetId] = useState(initial?.presetId || '74th');
  const [roster, setRoster] = useState(() => initial?.roster || cloneRoster(PRESETS['74th'].tributes));
  const [settings, setSettings] = useState(() => (initial?.settings ? { ...mergeSettings(initial.settings), ...initial.settings, hazardSets: mergeSettings(initial.settings).hazardSets } : presetSettings(PRESETS['74th'])));
  const [fated, setFated] = useState(() => (Array.isArray(initial?.fated) ? initial.fated : []));
  const [mains, setMains] = useState(() => (Array.isArray(initial?.settings?.mainCharacters) ? initial.settings.mainCharacters : []));
  const [filter, setFilter] = useState('');
  const [moreOpen, setMoreOpen] = useState(() => window.innerWidth >= 992);
  const fileRef = useRef(null);
  const [toast, setToast] = useState('');


  const choosePreset = id => {
    const p = PRESETS[id];
    setPresetId(id); setRoster(cloneRoster(p.tributes)); setSettings(presetSettings(p)); setFated([]); setMains([]);
  };

  const update = (i, patch) => setRoster(r => r.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const remove = i => { setRoster(r => r.filter((_, j) => j !== i)); setFated([]); setMains([]); };
  const toggleMain = i => setMains(m => (m.includes(i) ? m.filter(x => x !== i) : [...m, i].slice(-4)));
  const favored = settings.favoredDistricts || [];
  const toggleFav = d => setSettings(s => ({ ...s, favoredDistricts: favored.includes(d) ? favored.filter(x => x !== d) : [...favored, d] }));
  const victorCount = settings.victorCount === 2 ? 2 : 1;
  const setVictorCount = n => { setSettings(s => ({ ...s, victorCount: n })); if (n === 1) setFated(f => f.slice(-1)); };
  const setFatedAt = (slot, v) => setFated(f => {
    const next = [...f];
    if (v === '') next.splice(slot, slot === 0 ? 2 : 1); else next[slot] = Number(v);
    return [...new Set(next.filter(x => x != null))].slice(0, victorCount);
  });
  const toggleFate = i => setFated(f => {
    if (f.includes(i)) return f.filter(x => x !== i);
    const next = [...f, i].slice(-2);
    if (next.length === 2) setSettings(s => ({ ...s, victorCount: 2 }));
    return next;
  });
  const add = d => setRoster(r => [...r, { name: randomName('Female', d), district: d, gender: 'Female', career: CAREER_DISTRICTS.includes(d), archetype: 'Forager', signature: null, stats: {}, portrait: '' }]);

  const randomizeNames = () => setRoster(r => { const taken = new Set(); return r.map(t => { const n = randomName(t.gender, t.district, taken); taken.add(n); return { ...t, name: n, signature: null, stats: {} }; }); });
  const randomizePortraits = () => setRoster(r => { const taken = new Set(); return r.map(t => { const p = randomPortrait(t.gender, taken); taken.add(p); return { ...t, portrait: p }; }); });
  const randomizeAll = () => setRoster(r => { const tn = new Set(), tp = new Set(); return r.map(t => {
    const n = randomName(t.gender, t.district, tn); tn.add(n); const p = randomPortrait(t.gender, tp); tp.add(p);
    return { ...t, name: n, portrait: p, signature: null, stats: {}, archetype: t.career ? 'Fighter' : ARCHETYPE_LIST[Math.floor(Math.random() * ARCHETYPE_LIST.length)] };
  }); });
  const rerollOne = i => update(i, { name: randomName(roster[i].gender, roster[i].district), portrait: randomPortrait(roster[i].gender), signature: null, stats: {} });

  const saveLocal = () => { localStorage.setItem('hg-saved-roster', JSON.stringify({ roster, settings, presetId })); alertSaved('Roster saved in this browser.'); };
  const applyImport = (d, presetKey) => {
    if (!d || !Array.isArray(d.roster) || d.roster.length < 1) return false;
    setRoster(d.roster.slice(0, 96).map(normaliseTribute)); setSettings(mergeSettings(d.settings)); setPresetId(PRESETS[presetKey] ? presetKey : 'custom'); setFated([]); setMains([]);
    return true;
  };
  const loadLocal = () => {
    let ok = false;
    try { const d = JSON.parse(localStorage.getItem('hg-saved-roster')); ok = applyImport(d, d?.presetId); } catch { /* ignore */ }
    alertSaved(ok ? 'Roster loaded.' : 'No saved roster in this browser.');
  };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ roster, settings }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hunger-games-roster.json'; a.click();
  };
  const importJson = e => {
    const f = e.target.files?.[0]; if (!f) return;
    f.text().then(txt => {
      let ok = false;
      try { ok = applyImport(JSON.parse(txt), 'custom'); } catch { /* not JSON */ }
      alertSaved(ok ? 'Roster imported.' : 'That file isn\'t a roster export.');
    });
    e.target.value = '';
  };

  function alertSaved(msg) { setToast(msg); setTimeout(() => setToast(''), 2200); }

  const byDistrict = useMemo(() => {
    const m = {};
    roster.forEach((t, i) => { (m[t.district] ||= []).push([t, i]); });
    return Object.entries(m).sort((a, b) => a[0] - b[0]);
  }, [roster]);

  const toggleSet = k => setSettings(s => {
    const has = s.hazardSets.includes(k);
    const next = has ? s.hazardSets.filter(x => x !== k) : [...s.hazardSets, k];
    return { ...s, hazardSets: next.length ? next : [k] };
  });

  const canStart = roster.length >= 2;
  const start = () => onStart({ roster, settings: { ...settings, gameNumber: Number(settings.gameNumber) || 1, fatedVictors: fated, mainCharacters: mains, favoredDistricts: favored }, preset: PRESETS[presetId], presetId, fated });

  return (
    <div className="container-xxl pb-5">
      <section className="hero">
        <div className="seal-bg"><Seal size={420} /></div>
        <h1>{chronicleYear ? settings.title : 'THE HUNGER GAMES'}</h1>
        <p>{chronicleYear ? 'A new year, a new reaping. Fill the slots, then let the Capitol tell the story.' : 'A story generator in the voice of the books. Choose your Games, cast your tributes, and let the Capitol do the rest.'}</p>
      </section>

      {!chronicleYear && (
        <div className="row g-3 mb-4">
          {Object.values(PRESETS).map(p => (
            <div className="col-6 col-md-4 col-xl" key={p.id}>
              <div className={`capitol-panel preset-card p-3 ${presetId === p.id ? 'active' : ''}`} {...pressable(() => choosePreset(p.id))} aria-pressed={presetId === p.id}>
                <div className="roman mb-2">{ROMAN[p.id]}</div>
                <div className="font-display text-gold-pale small mb-1">{p.title}</div>
                <div className="tiny text-muted-capitol">{p.blurb}</div>
                <div className="tiny mt-2"><span className="badge bg-dark border border-gold">{p.tributes.length} tributes</span></div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="capitol-panel p-3 mb-3">
            <div className="panel-title mb-3">Gamemaker Console</div>
            <details className="console-more" open={moreOpen} onToggle={e => setMoreOpen(e.currentTarget.open)}>
            <summary>Arena & rules</summary>
            <label className="form-label tiny text-muted-capitol mb-1">Title</label>
            <input className="form-control mb-2" aria-label="Title" value={settings.title} onChange={e => setSettings(s => ({ ...s, title: e.target.value }))} />
            <div className="row g-2 mb-2">
              <div className="col-5">
                <label className="form-label tiny text-muted-capitol mb-1">Games number</label>
                <input type="number" inputMode="numeric" className="form-control" aria-label="Games number" min="1" max="999" value={settings.gameNumber} onChange={e => setSettings(s => ({ ...s, gameNumber: e.target.value === '' ? '' : Math.min(999, Math.max(0, Number(e.target.value) || 0)) }))} />
              </div>
              <div className="col-7">
                <label className="form-label tiny text-muted-capitol mb-1">Arena</label>
                <select className="form-select" aria-label="Arena" value={settings.arena} onChange={e => setSettings(s => ({ ...s, arena: e.target.value, hazardSets: [e.target.value] }))}>
                  {Object.entries(ARENAS).map(([k, a]) => <option key={k} value={k}>{a.name}</option>)}
                </select>
              </div>
            </div>
            <label className="form-label tiny text-muted-capitol mb-1">Arena hazards from</label>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {Object.keys(ARENAS).map(k => (
                <button key={k} className={`btn btn-sm ${settings.hazardSets.includes(k) ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => toggleSet(k)}>{k} Games</button>
              ))}
            </div>
            <label className="form-label tiny text-muted-capitol mb-1">Hazard intensity</label>
            <div className="btn-group w-100 mb-3" role="group">
              {INTENSITIES.map(([k, l]) => (
                <button key={k} className={`btn btn-sm ${settings.intensity === k ? 'btn-crimson' : 'btn-outline-gold'}`} onClick={() => setSettings(s => ({ ...s, intensity: k }))}>{l}</button>
              ))}
            </div>
            <div className="form-check form-switch mb-1">
              <input className="form-check-input" type="checkbox" id="sp" checked={settings.sponsors} onChange={e => setSettings(s => ({ ...s, sponsors: e.target.checked }))} />
              <label className="form-check-label small" htmlFor="sp">Sponsor gifts (silver parachutes)</label>
            </div>
            <div className="form-check form-switch mb-3">
              <input className="form-check-input" type="checkbox" id="rc" checked={settings.ruleChange} onChange={e => setSettings(s => ({ ...s, ruleChange: e.target.checked }))} />
              <label className="form-check-label small" htmlFor="rc">74th-style rule change (two from one district)</label>
            </div>
            </details>
            <label className="form-label tiny text-muted-capitol mb-1">Your role</label>
            <div className="btn-group w-100 mb-2" role="group">
              {[['observer', '👁 Watch'], ['gamemaker', '🎛 Gamemaker'], ['president', '🌹 President']].map(([k, l]) => (
                <button key={k} className={`btn btn-sm ${(settings.controlRole || 'observer') === k ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setSettings(s => ({ ...s, controlRole: k }))}>{l}</button>
              ))}
            </div>
            <div className="tiny text-muted-capitol mb-2">{{
              observer: 'Watch the story unfold.',
              gamemaker: 'Run the arena from the Control Room: release hazards, target tributes, call a Feast. The President is watching, and he does not forgive.',
              president: 'You are the President. Order deaths, pardon the defiant, punish districts, block sponsors.',
            }[settings.controlRole || 'observer']}</div>
            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label tiny text-muted-capitol mb-1">Head Gamemaker</label>
                <input className="form-control form-control-sm" aria-label="Head Gamemaker" placeholder="e.g. Seneca Crane" value={settings.headGamemaker || ''} onChange={e => setSettings(s => ({ ...s, headGamemaker: e.target.value }))} />
              </div>
              <div className="col-6">
                <label className="form-label tiny text-muted-capitol mb-1">President</label>
                <input className="form-control form-control-sm" aria-label="President" placeholder="Coriolanus Snow" value={settings.president || ''} disabled={!!chronicleYear} onChange={e => setSettings(s => ({ ...s, president: e.target.value }))} />
              </div>
            </div>
            <label className="form-label tiny text-muted-capitol mb-1">How many Victors</label>
            <div className="btn-group w-100 mb-1" role="group">
              <button className={`btn btn-sm ${victorCount === 1 ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setVictorCount(1)}>👑 One Victor</button>
              <button className={`btn btn-sm ${victorCount === 2 ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => setVictorCount(2)}>👑👑 Two Victors</button>
            </div>
            <div className="tiny text-muted-capitol mb-2">{victorCount === 2 ? 'Two walk out together. Tap ✦ to choose them, or leave it to fate and the story picks a pair that makes sense: district partners, Career allies, or two who bonded in training.' : 'Classic rules: only one walks out.'}</div>
            <label className="form-label tiny text-muted-capitol mb-1">Force a win (optional)</label>
            {Array.from({ length: victorCount }, (_, slot) => (slot === 0 || fated[0] != null) && (
              <select key={slot} className="form-select form-select-sm mb-1" value={fated[slot] ?? ''} onChange={e => setFatedAt(slot, e.target.value)} aria-label={`Forced victor ${slot + 1}`}>
                <option value="">{slot === 0 ? 'Nobody: left to the odds' : victorCount === 2 ? 'Second victor: the story picks' : ''}</option>
                {roster.map((t, i) => (slot === 0 || i !== fated[0]) && <option key={i} value={i}>✦ {t.name} (D{t.district})</option>)}
              </select>
            ))}
            <div className="tiny text-muted-capitol mb-2">Pick who wins here, or tap ✦ under a portrait. The arena still tries to kill them; the story just makes sure they walk out.</div>
            <label className="form-label tiny text-muted-capitol mb-1 mt-1">Main characters (optional)</label>
            <div className="mb-1 small">
              {mains.length ? mains.map(i => <span key={i} className="badge bg-dark border text-info me-1" style={{ borderColor: '#9ec5ff' }}>★ {roster[i]?.name}</span>) : <span className="text-muted-capitol">None: the cameras follow everyone.</span>}
              {mains.length > 0 && <button className="btn btn-link btn-sm text-muted-capitol p-0 ms-1" onClick={() => setMains([])}>clear</button>}
            </div>
            <div className="form-check form-switch mb-1">
              <input className="form-check-input" type="checkbox" id="director" checked={!!settings.director} onChange={e => setSettings(s => ({ ...s, director: e.target.checked }))} />
              <label className="form-check-label small" htmlFor="director">🎬 Director's cut: change the winner and choose who dies while the Games run</label>
            </div>
            <div className="form-check form-switch mb-1">
              <input className="form-check-input" type="checkbox" id="armour" checked={!!settings.plotArmour} onChange={e => setSettings(s => ({ ...s, plotArmour: e.target.checked }))} />
              <label className="form-check-label small" htmlFor="armour">🛡 Plot armour: main characters can't die until they're the last ones left</label>
            </div>
            <div className="tiny text-muted-capitol mb-2">Tap ★ on up to four tributes. Their one-on-one fights play as a featured scene with only the two of them on screen.</div>
            <label className="form-label tiny text-muted-capitol mb-1">Capitol favourites (optional)</label>
            <div className="hscroll mb-1">
              {DISTRICT_IDS.filter(d => d <= 12 || roster.some(t => Number(t.district) === d)).map(d => (
                <button key={d} className={`btn btn-sm ${favored.includes(d) ? 'btn-gold' : 'btn-outline-gold'}`} onClick={() => toggleFav(d)}>D{d}</button>
              ))}
            </div>
            <div className="tiny text-muted-capitol mb-2">The crowd loves these districts: bigger cheers at the parade and interviews, more sponsors. You can change them again before the interviews.</div>
            <div className="mb-3" />
            <button className="btn btn-gold w-100 py-2" disabled={!canStart} onClick={start}>Begin the Reaping →</button>
          </div>

          <div className="capitol-panel p-3 d-none d-lg-block">
            <div className="panel-title mb-2">Roster tools</div>
            <div className="d-grid gap-2">
              <button className="btn btn-outline-gold btn-sm" onClick={randomizeAll}>🎲 Randomize names &amp; portraits</button>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-gold btn-sm flex-fill" onClick={randomizeNames}>🎲 Names only</button>
                <button className="btn btn-outline-gold btn-sm flex-fill" onClick={randomizePortraits}>🎲 Portraits only</button>
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-gold btn-sm flex-fill" onClick={saveLocal}>💾 Save</button>
                <button className="btn btn-outline-gold btn-sm flex-fill" onClick={loadLocal}>📂 Load</button>
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-gold btn-sm flex-fill" onClick={exportJson}>⬇ Export JSON</button>
                <button className="btn btn-outline-gold btn-sm flex-fill" onClick={() => fileRef.current?.click()}>⬆ Import</button>
                <input type="file" aria-label="Import roster file" accept="application/json" ref={fileRef} className="d-none" onChange={importJson} />
              </div>
              {toast && <div className="tiny text-gold">{toast}</div>}
            </div>
            <p className="tiny text-muted-capitol mt-3 mb-0">Portraits accept any image link. On Google Images, right-click a picture and choose “Copy image address”, then paste it into a tribute’s portrait field.</p>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="hscroll d-lg-none mb-2">
            <button className="btn btn-outline-gold btn-sm" onClick={randomizeAll}>🎲 Randomize all</button>
            <button className="btn btn-outline-gold btn-sm" onClick={randomizeNames}>🎲 Names</button>
            <button className="btn btn-outline-gold btn-sm" onClick={randomizePortraits}>🎲 Portraits</button>
            <button className="btn btn-outline-gold btn-sm" onClick={saveLocal}>💾 Save</button>
            <button className="btn btn-outline-gold btn-sm" onClick={loadLocal}>📂 Load</button>
            <button className="btn btn-outline-gold btn-sm" onClick={exportJson}>⬇ Export</button>
            <button className="btn btn-outline-gold btn-sm" onClick={() => fileRef.current?.click()}>⬆ Import</button>
          </div>
          <div className="d-flex align-items-center justify-content-between mb-2 gap-2 flex-wrap">
            <h2 className="section-title h5 mb-0">The Tributes <span className="text-muted-capitol small">({roster.length})</span></h2>
            <input className="form-control form-control-sm" style={{ maxWidth: 220 }} aria-label="Find a tribute" placeholder="Find a tribute…" value={filter} onChange={e => setFilter(e.target.value)} />
          </div>
          <div className="capitol-panel px-3 py-1">
          {byDistrict.map(([d, list]) => {
            const shown = list.filter(([t]) => !filter || t.name.toLowerCase().includes(filter.toLowerCase()));
            if (!shown.length && filter) return null;
            return (
              <div key={d} className="district-row" style={{ '--dc': DISTRICTS[d]?.color }}>
                <div className="district-label">
                  D{d}<span className="d-sm-block"> · {DISTRICTS[d]?.industry}</span>
                  <button className="btn btn-sm btn-link text-muted-capitol tiny p-0 d-block" onClick={() => add(Number(d))}>+ add</button>
                </div>
                <HScroll hint={false} label={`District ${d} tributes`}>
                  {shown.map(([t, i]) => (
                    <TributeEditor key={i} t={t} i={i} fated={fated.includes(i)} toggleFate={toggleFate} main={mains.includes(i)} toggleMain={toggleMain} update={update} remove={remove} reroll={rerollOne} />
                  ))}
                </HScroll>
              </div>
            );
          })}
          </div>
          <div className="scroll-hint mt-1">Each district scrolls sideways.</div>
        </div>
      </div>
    </div>
  );
}

function TributeEditor({ t, i, fated, toggleFate, main, toggleMain, update, remove, reroll }) {
  return (
    <div className={`tribute-edit compact ${fated ? 'fated' : ''} ${main ? 'main-char' : ''}`} style={{ borderLeft: `3px solid ${DISTRICTS[t.district]?.color}` }}>
      <div className="d-flex gap-2">
        <div className="d-flex flex-column gap-1 flex-shrink-0" style={{ width: 58 }}>
          <Portrait t={t} size={58} />
          <div className="d-flex gap-1">
            <button className={`btn btn-sm mini-btn flex-fill ${fated ? 'btn-gold' : 'btn-outline-gold'}`} title="Fated Victor" aria-label="Fated Victor" onClick={() => toggleFate(i)}>✦</button>
            <button className={`btn btn-sm mini-btn flex-fill ${main ? 'btn-info' : 'btn-outline-info'}`} title="Main character: featured fight scenes" aria-label="Main character" onClick={() => toggleMain(i)}>★</button>
          </div>
        </div>
        <div className="flex-fill min-w-0">
          <div className="d-flex gap-1 mb-1">
            <input className="form-control fw-semibold" value={t.name} onChange={e => update(i, { name: e.target.value })} aria-label="Name" />
            <button className="btn btn-sm btn-outline-gold" title="Random name & portrait" onClick={() => reroll(i)}>🎲</button>
            <button className="btn btn-sm btn-outline-secondary" title="Remove" onClick={() => remove(i)}>✕</button>
          </div>
          <div className="d-flex gap-1 mb-1">
            <select className="form-select" value={t.gender} onChange={e => update(i, { gender: e.target.value })} aria-label="Gender">
              {GENDERS.map(g => <option key={g}>{g}</option>)}
            </select>
            <select className="form-select" value={t.district} onChange={e => update(i, { district: Number(e.target.value) })} aria-label="District">
              {DISTRICT_IDS.map(d => <option key={d} value={d}>D{d}</option>)}
            </select>
          </div>
          <div className="d-flex gap-1 align-items-center">
            <select className="form-select" value={t.archetype} onChange={e => update(i, { archetype: e.target.value })} aria-label="Skill set">
              {ARCHETYPE_LIST.map(a => <option key={a}>{a}</option>)}
            </select>
            <div className="form-check form-switch mb-0 ms-1 text-nowrap">
              <input className="form-check-input" type="checkbox" id={`c${i}`} checked={!!t.career} onChange={e => update(i, { career: e.target.checked })} />
              <label className="form-check-label tiny" htmlFor={`c${i}`}>Career</label>
            </div>
          </div>
        </div>
      </div>
      <input className="form-control mt-2" placeholder="Portrait image URL (paste any image link)" value={t.portrait || ''} onChange={e => update(i, { portrait: e.target.value })} aria-label="Portrait URL" />
    </div>
  );
}
