import React, { useState } from 'react';
import { HAZARDS, ARENAS } from '../engine/hazards.js';
import { queueOrder, ORDER_LABEL } from '../engine/control.js';
import { Portrait } from './common.jsx';

const GM_ORDERS = ['hazard', 'strike', 'mutts', 'fireballs', 'confront', 'feast', 'gift', 'spare', 'rulechange', 'crown', 'crownDefy'];
const PRES_ORDERS = ['crown', 'strike', 'mutts', 'pardon', 'blockSponsors', 'punish', 'gift', 'spare', 'hazard', 'feast', 'rulechange', 'confront', 'fireballs'];
const NEEDS_TARGET = ['strike', 'mutts', 'fireballs', 'confront', 'gift', 'spare', 'blockSponsors', 'pardon', 'crown', 'crownDefy'];

export default function ControlRoom({ game, view, onClose, onChange }) {
  const c = game.control;
  const orders = c.role === 'president' ? PRES_ORDERS : GM_ORDERS;
  const [type, setType] = useState(orders[0]);
  const [target, setTarget] = useState('');
  const [target2, setTarget2] = useState('');
  const [hazard, setHazard] = useState(HAZARDS.find(h => h.games === game.settings.arena && h.death)?.id || HAZARDS[0].id);
  const [district, setDistrict] = useState(12);
  const alive = view.filter(t => t.alive);
  const T = game.tributes;
  const presidentName = game.settings.president || 'Coriolanus Snow';
  const mood = c.displeasure >= 5 ? ['Furious', '#d33535'] : c.displeasure >= 3 ? ['Displeased', '#e0a526'] : c.displeasure >= 1 ? ['Watching', '#c9b26b'] : ['Pleased', '#4caf50'];

  const valid = !NEEDS_TARGET.includes(type) || (target !== '' && (type !== 'confront' || (target2 !== '' && target2 !== target)));
  const submit = () => {
    queueOrder(game, { type, target: target === '' ? null : Number(target), target2: target2 === '' ? null : Number(target2), hazard, district: Number(district) });
    setTarget(''); setTarget2('');
    onChange();
  };

  return (
    <div className="capitol-panel p-3 mb-3" style={{ borderColor: c.role === 'president' ? 'var(--crimson)' : 'var(--gold)' }}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="panel-title">{c.role === 'president' ? `🌹 The President's Study · ${presidentName}` : `🎛 Gamemakers' Control Room · ${c.gamemaker}`}</div>
        <button className="btn btn-sm btn-outline-gold" onClick={onClose}>Close</button>
      </div>

      {c.role === 'gamemaker' && (
        <div className="mb-3">
          <div className="d-flex justify-content-between small"><span>President {presidentName.split(' ').slice(-1)[0]}'s mood</span><span style={{ color: mood[1] }}>{mood[0]}</span></div>
          <div className="bar my-1" style={{ height: 6 }}><span style={{ width: `${Math.min(100, c.displeasure * 20)}%`, background: mood[1] }} /></div>
          <div className="tiny text-muted-capitol">Keep the show spectacular. Kill the ones he names. Spare the defiant or crown two victors, and you may not survive the week.</div>
          {c.directives.length > 0 && (
            <div className="mt-2">
              <div className="tiny text-gold mb-1">Orders from the President</div>
              {c.directives.map(d => (
                <div key={d.id} className="d-flex align-items-center gap-2 tiny mb-1">
                  <Portrait t={view[d.id]} size={22} round dead={!view[d.id].alive} />
                  <span className={view[d.id].alive ? '' : 'text-decoration-line-through text-muted-capitol'}>{T[d.id].name} must die</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="row g-2 align-items-end">
        <div className="col-md-4">
          <label className="form-label tiny text-muted-capitol mb-1">Order</label>
          <select className="form-select form-select-sm" aria-label="Order type" value={type} onChange={e => setType(e.target.value)}>
            {orders.map(o => <option key={o} value={o}>{o === 'crown' && c.role === 'gamemaker' ? 'Ask the President to rig the winner' : o === 'crown' ? 'Decide the winner' : ORDER_LABEL[o]}</option>)}
          </select>
        </div>
        {type === 'hazard' && (
          <div className="col-md-4">
            <label className="form-label tiny text-muted-capitol mb-1">Hazard</label>
            <select className="form-select form-select-sm" aria-label="Hazard" value={hazard} onChange={e => setHazard(e.target.value)}>
              {Object.keys(ARENAS).map(k => (
                <optgroup key={k} label={ARENAS[k].name}>
                  {HAZARDS.filter(h => h.games === k).map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
        )}
        {(NEEDS_TARGET.includes(type) || type === 'hazard') && (
          <div className="col-md-4">
            <label className="form-label tiny text-muted-capitol mb-1">{type === 'hazard' ? 'Aim at (optional)' : type === 'confront' ? 'First tribute' : 'Tribute'}</label>
            <select className="form-select form-select-sm" aria-label="Target tribute" value={target} onChange={e => setTarget(e.target.value)}>
              <option value="">{type === 'hazard' ? 'Whoever is caught' : 'Choose…'}</option>
              {alive.map(t => <option key={t.id} value={t.id}>{t.name} · D{t.district}{t.defiance ? ' · defiant' : ''}</option>)}
            </select>
          </div>
        )}
        {type === 'confront' && (
          <div className="col-md-4">
            <label className="form-label tiny text-muted-capitol mb-1">Second tribute</label>
            <select className="form-select form-select-sm" aria-label="Second tribute" value={target2} onChange={e => setTarget2(e.target.value)}>
              <option value="">Choose…</option>
              {alive.filter(t => String(t.id) !== target).map(t => <option key={t.id} value={t.id}>{t.name} · D{t.district}</option>)}
            </select>
          </div>
        )}
        {type === 'punish' && (
          <div className="col-md-4">
            <label className="form-label tiny text-muted-capitol mb-1">District</label>
            <select className="form-select form-select-sm" aria-label="District" value={district} onChange={e => setDistrict(e.target.value)}>
              {[...new Set(game.tributes.map(t => t.district))].sort((a, b) => a - b).map(d => <option key={d} value={d}>District {d}</option>)}
            </select>
          </div>
        )}
        <div className="col-md-auto">
          <button className="btn btn-sm btn-crimson" disabled={!valid} onClick={submit}>Give the order</button>
        </div>
      </div>

      {c.queue.length > 0 && (
        <div className="mt-3">
          <div className="tiny text-gold mb-1">Carried out at the start of the next day or night</div>
          {c.queue.map((o, i) => (
            <div key={i} className="tiny d-flex justify-content-between border-bottom border-gold py-1">
              <span>{ORDER_LABEL[o.type]}{o.hazard && o.type === 'hazard' ? `: ${HAZARDS.find(h => h.id === o.hazard)?.name}` : ''}{o.target != null ? ` → ${T[o.target].name}` : ''}{o.target2 != null ? ` & ${T[o.target2].name}` : ''}{o.type === 'punish' ? ` → District ${o.district}` : ''}</span>
              <button className="btn btn-link btn-sm p-0 text-muted-capitol tiny" onClick={() => { c.queue.splice(i, 1); onChange(); }}>cancel</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
