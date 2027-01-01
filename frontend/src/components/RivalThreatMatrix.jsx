import '../styles/rivals.css';
import { useRef, useState } from 'react';
import { RIVAL_COPY } from '../constants/copyTokens';
import { currentLineup } from '../utils/lineup';
import { linkedPlayer } from '../utils/playerComparison';

const rank = r => r?.rank > 0 ? '#' + r.rank : '—';

function gap(total, rival) {
  if (!Number.isFinite(total) || !Number.isFinite(rival.points)) return 'Gap unknown';
  const diff = total - rival.points;
  if (!diff) return 'Level on points';
  return Math.abs(diff) + (Math.abs(diff) === 1 ? ' pt ' : ' pts ') + (diff < 0 ? 'behind' : 'ahead');
}

export default function RivalThreatMatrix({ liveData, allPlayers = [], onInspectPlayer, onConnect, onRetry }) {
  const profile = liveData.manager_profile ?? liveData.manager;
  const tracked = profile?.rivals?.length ? profile.rivals : liveData.rival_radar?.competitors ?? [];
  const rows = liveData.league_standings?.standings?.results ?? [];
  const me = rows.find(r => r.entry === profile?.entry_id);
  const useStandings = liveData.league_standings || liveData.synced;
  const total = useStandings ? me?.total : profile?.overall_points;
  const rivals = tracked.map(rival => {
    const row = rows.find(r => r.entry === rival.entry_id);
    return { ...rival, rank: useStandings ? row?.rank : rival.rank, points: useStandings ? row?.total : rival.total_points ?? rival.overall_points };
  });
  const [selectedId, select] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const heading = useRef(null);
  const league = profile?.league_name || liveData.league_name || 'Mini-league';
  if (!rivals.length) return <div className="wire league">
    <h1>{league}</h1>
    {me?.rank > 0 && <strong className="font-mono">{rank(me)}</strong>}
    <p role="status">{profile?.league_id ? 'No rival squads available. Check your league ID.' : 'Add your league ID.'}</p>
    {profile?.league_id && onRetry && <button type="button" onClick={onRetry} className="wire-link">Retry</button>}
    <button type="button" onClick={onConnect} className="wire-link">Team settings</button>
  </div>;

  const above = me?.rank > 1 && rivals.find(r => r.rank === me.rank - 1);
  const closest = rivals.filter(r => Number.isFinite(r.points) && Number.isFinite(total))
    .sort((a, b) => Math.abs(a.points - total) - Math.abs(b.points - total))[0];
  const priority = above || closest || rivals[0];
  const rival = rivals.find(r => r.entry_id === selectedId) ?? priority;
  const captain = currentLineup(liveData).starters.find(p => p.is_captain);
  const rivalCode = liveData.synced ? rival.captain_player_code : rival.captain_code;
  const shared = captain?.web_name && rival.captain_name &&
    (captain.player_code && rivalCode
      ? String(captain.player_code) === String(rivalCode)
      : captain.web_name === rival.captain_name && !!linkedPlayer(allPlayers, captain.web_name));
  const { user_differential_cards: yours, rival_differential_cards: theirs, net_delta: swing } = rival;
  const comparable = Array.isArray(yours) && Array.isArray(theirs) && Number.isFinite(swing);
  const count = comparable ? Math.max(yours.length, theirs.length) : 0;
  const limit = expanded ? count : 3;
  const rowCount = (shared ? 1 : 2) + (comparable ? 1 + Math.max(1, Math.min(limit, count)) : 0);
  const sides = [
    ['You', captain?.web_name, yours, rival.your_upside],
    [rival.manager_name, rival.captain_name, theirs, rival.rival_upside],
  ];

  return <div className="wire league">
    <header>
      <p>{league} · {me?.rank > 0 ? <>Your rank <b className="font-mono">{rank(me)}</b></> : 'Rank unknown'}</p>
      <h1 tabIndex={-1} ref={heading}><span className="font-mono">{gap(total, rival)}</span> vs {rival.manager_name}</h1>
      {rival === priority && (above || closest) && <p>{above ? 'One place above' : 'Closest tracked rival'}</p>}
    </header>

    <section aria-labelledby="duel-title">
      <h2 className="sr-only" id="duel-title">Squad comparison</h2>
      {comparable ? <p><strong className="font-mono">{swing > 0 ? '+' : ''}{swing.toFixed(1)} pts</strong> projected swing for you<br />
        {RIVAL_COPY.swing}</p>
        : <p role="status">Squad projections unavailable for this rival.</p>}
      {shared && <p>Both captained <b>{captain.web_name}</b></p>}
      <div id="duel-picks" className="duel" style={{ gridTemplateRows: `repeat(${rowCount}, auto)` }}>
        {sides.map(([name, cap, picks, sum], side) => <div key={side}>
          <h3>{name}</h3>
          {!shared && <p>Captain <b>{cap || 'unknown'}</b></p>}
          {comparable && <>
            <p className="duel-total">All unique picks {Number.isFinite(sum) && <span className="font-mono">{sum.toFixed(1)} pts</span>}</p>
            {!picks.length && <p>All picks shared</p>}
            {[...picks].sort((a, b) => b.xp - a.xp).slice(0, limit).map((p, i) => {
              const player = linkedPlayer(allPlayers, p.name);
              return <button key={i} type="button" onClick={() => onInspectPlayer(player ?? {
                web_name: p.name, position: p.pos, team: p.team, cost: p.cost, expected_points: p.xp,
              })}>
                <span>{p.name}<small>{p.team} · {p.pos}</small></span>
                <span className="font-mono">{Number.isFinite(p.xp) ? p.xp.toFixed(1) : '—'}</span>
              </button>;
            })}
          </>}
        </div>)}
      </div>
      {count > 3 && <button type="button" className="wire-link" aria-controls="duel-picks"
        aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show top 3 per side' : 'Show all unique picks'}
      </button>}
    </section>

    <section className="league-table">
      <h2>Rivals</h2>
      {useStandings && !me && <>
        <p role="status">{rows.length ? 'Your rank is unknown.' : 'Table unavailable.'}</p>
        {onRetry && <button type="button" className="wire-link" onClick={onRetry}>Retry</button>}
      </>}
      <p className="sr-only">Select a manager to compare</p>
      {Number.isFinite(total) && <div><span className="font-mono">{rank(me)}</span><b>You</b><b className="font-mono">{total} pts</b></div>}
      {rivals.map(r => <button key={r.entry_id} type="button" aria-pressed={r === rival}
        onClick={() => { setExpanded(false); select(r.entry_id); heading.current.focus(); heading.current.scrollIntoView({ block: 'start' }); }}>
        <span className="font-mono">{rank(r)}</span>
        <span>{r.manager_name}<small>{r.team_name}</small></span>
        <span className="font-mono">{r.points ?? '—'} pts</span>
      </button>)}
    </section>
  </div>;
}
