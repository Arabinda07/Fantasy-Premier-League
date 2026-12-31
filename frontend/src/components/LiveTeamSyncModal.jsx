import { useState } from 'react';
import { Dialog } from './Controls';
import '../styles/team-settings.css';

export function TeamForm({ connection, onSyncSuccess, onExploreDemo }) {
  const [entry, setEntry] = useState(connection?.entry ?? '');
  const [league, setLeague] = useState(connection?.league ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function sync(event) {
    event.preventDefault();
    setError('');
    setSaved(false);
    setLoading(true);
    try {
      if (await onSyncSuccess(entry, league)) setSaved(true);
    } catch (err) {
      setError(err.message || 'Check your Team ID and try again.');
    } finally {
      setLoading(false);
    }
  }

  return <form className="sync-form" onSubmit={sync} onChange={() => { setError(''); setSaved(false); }}>
    {onExploreDemo && <div>
      <p>Try the lineup and compare transfers without a Team ID.</p>
      <button type="button" className="wire-link" disabled={loading} onClick={onExploreDemo}>Explore demo lineup →</button>
    </div>}
    <div className="form-group">
      <label className="form-label" htmlFor="fpl-entry-id">FPL Team ID</label>
      <input className="sync-input font-mono" id="fpl-entry-id" inputMode="numeric" required
        aria-describedby="team-help" pattern="[1-9][0-9]*" title="Enter the digits after /entry/, starting with 1–9."
        disabled={loading} value={entry} onChange={e => { setEntry(e.target.value.trim()); setLeague(''); }} />
      <span className="input-help" id="team-help">Open Points on FPL and copy the number after /entry/ in the address bar. For example, /entry/<strong>9500404</strong>/history.</span>
    </div>
    <div className="form-group">
      <label className="form-label" htmlFor="fpl-league-id">Mini-league ID (optional)</label>
      <input className="sync-input font-mono" id="fpl-league-id" inputMode="numeric"
        aria-describedby="league-help" pattern="[1-9][0-9]*" title="Enter the league number, starting with 1–9."
        disabled={loading} value={league} onChange={e => setLeague(e.target.value.trim())} />
      <span className="input-help" id="league-help">To track rivals, copy the number after /leagues-classic/ in your league address.</span>
    </div>
    {error && <p role="alert">{error}</p>}
    <button className="btn-primary-action" type="submit" disabled={loading}>
      {loading ? 'Syncing squad…' : onExploreDemo ? 'Connect squad and view lineup' : 'Sync team'}
    </button>
    <span role="status">{loading ? 'Fetching picks and transfer history…' : saved ? 'Squad refreshed.' : ''}</span>
  </form>;
}

export default function LiveTeamSyncModal({ isOpen, onClose, onDismissStart, onSyncSuccess, currentProfile: manager, connection, sourceGw, targetGw, timestamp }) {
  const [error, setError] = useState('');
  if (!isOpen) return null;
  function disconnect() {
    try {
      localStorage.removeItem('fpl_has_onboarded');
      localStorage.removeItem('fpl_synced_entry_id');
      localStorage.removeItem('fpl_synced_league_id');
      window.location.reload();
    } catch {
      setError('Couldn’t disconnect. Check browser storage and try again.');
    }
  }

  return <Dialog isOpen onClose={onClose} onDismissStart={onDismissStart} aria-labelledby="sync-modal-title">
    <div className="modal-content team-settings">
      <div className="modal-header">
        <h2 id="sync-modal-title" className="modal-title">Team settings</h2>
        <button type="button" className="modal-close-btn" data-dismiss>Close</button>
      </div>
      {manager && <section aria-label="Connected squad">
        <strong>{[manager.team_name, manager.manager_name].filter(Boolean).join(' · ') || 'Connected squad'}</strong>
        <p className="font-mono">Bank {Number.isFinite(manager.bank) ? '£' + manager.bank.toFixed(1) + 'm' : '—'} · Estimated free transfers {manager.free_transfers ?? '—'}</p>
        <p>Squad GW{sourceGw ?? '—'} · Planning GW{targetGw ?? '—'}
          {timestamp && Number.isFinite(Date.parse(timestamp)) && ' · Synced ' + new Date(timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'}</p>
      </section>}
      <p>Read-only access. If sync fails, your current squad stays in place.</p>
      <TeamForm connection={connection} onSyncSuccess={onSyncSuccess} />
      {connection && <button className="wire-link" type="button" onClick={disconnect}>Disconnect team</button>}
      {error && <p role="alert">{error}</p>}
    </div>
  </Dialog>;
}
