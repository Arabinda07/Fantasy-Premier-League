import { useState } from 'react';
import { Dialog } from './Controls';
import { PLAN_COPY } from '../constants/copyTokens';
import { reviewKey } from '../utils/transferPlan';
import { benchSlot } from '../utils/lineup';

export default function MatchdayHandoverModal({ onClose, liveData, starters, bench, week, chip, label, deadline, rebuild, replay }) {
  const scope = reviewKey(liveData);
  const checks = [
    ['Transfers', rebuild ? 'Separate 15-player chip preview.' : week?.moves.length ?
      <>{week.moves.map((m, i) => <span key={i}>{m.out} → {m.in}</span>)}
        <span className="font-mono">{week.hit == null ? 'Hit unknown' : week.hit ? week.hit + '-point hit' : 'No hit'}
          {Number.isFinite(week.bank) && ' · £' + week.bank.toFixed(1) + 'm left'}</span></> : 'Current squad · No transfers.'],
    ['Starting XI', starters.map(p => p.web_name).join(', ')],
    ['Captain', starters.find(p => p.is_captain)?.web_name ?? 'Check captain'],
    ['Vice-captain', starters.find(p => p.is_vice_captain)?.web_name ?? 'Check vice-captain'],
    ['Bench order', bench.map(p => benchSlot(bench, p) + ' ' + p.web_name).join(' · ')],
    ['Chip', chip],
  ];
  const key = scope && scope + '_' + JSON.stringify([week?.moves, week?.hit, week?.bank, chip,
    starters.map(p => [p.player_code, p.is_captain, p.is_vice_captain]), bench.map(p => p.player_code)]);
  const [reviewed, setReviewed] = useState(() => {
    try { return key && localStorage.getItem(key) === '1'; } catch { return false; }
  });
  const [count, setCount] = useState(reviewed ? checks.length : 0);
  const [error, setError] = useState(false);

  function toggleReview(e) {
    e.preventDefault();
    try {
      if (!key) throw new Error();
      if (reviewed) localStorage.removeItem(key);
      else localStorage.setItem(key, '1');
      setCount(reviewed ? 0 : checks.length);
      setReviewed(!reviewed);
      setError(false);
    } catch {
      setError(true);
    }
  }

  return (
    <Dialog isOpen onClose={onClose} variant="detail" aria-labelledby="handover-title">
      <div className="modal-content">
        <div className="modal-header">
          <h2 id="handover-title" className="modal-title">GW{liveData.gameweek} checklist</h2>
          <button type="button" className="modal-close-btn" data-dismiss>Close</button>
        </div>
        <div className="decision-body handover">
          <h3>{liveData.synced ? liveData.manager_profile?.team_name ?? 'Connected squad' : 'Demo squad'} · {label}</h3>
          {deadline && <p className="font-mono">{replay ? 'Deadline passed' : 'Deadline'} · {deadline}</p>}
          <p>{PLAN_COPY.local}</p>
          {replay ? <p>{PLAN_COPY.replay}</p> : <>
            {!deadline && <p>Deadline unavailable. Check the gameweek on official FPL.</p>}
            {week?.moves.length > 0 && <p>{PLAN_COPY.verify}</p>}
            <a className="wire-link" href="https://fantasy.premierleague.com/my-team" target="_blank" rel="noopener noreferrer">Open official FPL ↗</a>
          </>}
          <form onSubmit={toggleReview}>
            {checks.map(([title, detail]) => (
              <label className="review-item" key={title}>
                <input type="checkbox" required={!reviewed} disabled={reviewed} key={String(reviewed)} defaultChecked={reviewed}
                  onChange={e => setCount(count + (e.target.checked ? 1 : -1))} />
                <span><strong>{title}</strong>{detail}</span>
              </label>
            ))}
            <div className="decision-actions">
              <span role="status">{reviewed ? 'Reviewed on this device' : count + ' of ' + checks.length + ' checked'}</span>
              <button type="submit" className="wire-action is-primary" disabled={count !== checks.length}>{reviewed ? 'Undo review' : 'Mark reviewed'}</button>
            </div>
            {error && <p role="alert">Couldn’t save this review. Check browser storage.</p>}
          </form>
        </div>
      </div>
    </Dialog>
  );
}
