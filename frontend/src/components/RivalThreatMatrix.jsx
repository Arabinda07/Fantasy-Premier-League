import '../styles/rivals.css';
import { useRef, useState } from 'react';
import { currentLineup } from '../utils/lineup';
import { linkedPlayer } from '../utils/playerComparison';

const rank = r => r?.rank > 0 ? '#' + r.rank : '—';

function gap(total, rival) {
  if (!Number.isFinite(total) || !Number.isFinite(rival.points)) return 'Gap unavailable';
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
  const heading = useRef(null);
  const league = profile?.league_name || liveData.league_name || 'Mini-league';
  if (!rivals.length) return <div className="wire league">
    <h1>{league}</h1>
    {me?.rank > 0 && <strong className="font-mono">{rank(me)}</strong>}
    <p role="status">{profile?.league_id ? 'No rival squads available. Check your league ID.' : 'Add a league ID to compare squads.'}</p>
    {profile?.league_id && onRetry && <button type="button" onClick={onRetry} className="wire-link">Retry</button>}
    <button type="button" onClick={onConnect} className="wire-link">Team settings</button>
  </div>;

  const above = me?.rank > 1 && rivals.find(r => r.rank === me.rank - 1);
  const closest = rivals.filter(r => Number.isFinite(r.points) && Number.isFinite(total))
    .sort((a, b) => Math.abs(a.points - total) - Math.abs(b.points - total))[0];
  const priority = above || closest || rivals[0];
  const rival = rivals.find(r => r.entry_id === selectedId) ?? priority;
  const captain = currentLineup(liveData).starters.find(p => p.is_captain)?.web_name;
  const { user_differential_cards: yours, rival_differential_cards: theirs, net_delta: swing } = rival;
  const comparable = Array.isArray(yours) && Array.isArray(theirs) && Number.isFinite(swing);
  const rowCount = comparable ? 3 + Math.max(1, yours.length, theirs.length) : 2;
  const sides = [
    ['You', captain, yours, rival.your_upside],
    [rival.manager_name, rival.captain_name, theirs, rival.rival_upside],
  ];

  return <div className="wire league">
    <header>
      <p>{league} · {me?.rank > 0 ? <>Your rank <b className="font-mono">{rank(me)}</b></> : 'Rank unavailable'}</p>
      <h1>{me?.rank === 1 ? 'Leading the league' : <span className="font-mono">{gap(total, priority)}</span>}</h1>
      <p>{above ? 'One place above' : closest ? 'Closest tracked rival' : 'Tracked rival'} · {priority.manager_name}
        {me?.rank === 1 && <> · <span className="font-mono">{gap(total, priority)}</span></>}</p>
    </header>

    <section aria-labelledby="duel-title">
      <h2 tabIndex={-1} ref={heading} id="duel-title">You vs {rival.manager_name}</h2>
      {rival !== priority && <p className="font-mono">{gap(total, rival)}</p>}
      {comparable ? <p><strong className="font-mono">{swing > 0 ? '+' : ''}{swing.toFixed(1)} pts</strong> projected swing for you<br />
        Unique picks include the bench. No captain bonus or starting XI forecast.</p>
        : <p role="status">Squad projections unavailable for this rival.</p>}
      <div className="duel" style={{ gridTemplateRows: `repeat(${rowCount}, auto)` }}>
        {sides.map(([name, cap, picks, sum], side) => <div key={side}>
          <h3>{name}</h3>
          <p>Captain <b>{cap || 'unknown'}</b></p>
          {comparable && <>
            <p>Unique picks {Number.isFinite(sum) && <span className="font-mono">{sum.toFixed(1)} pts</span>}</p>
            {!picks.length && <p>All picks shared</p>}
            {[...picks].sort((a, b) => b.xp - a.xp).map((p, i) => {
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
    </section>

    <section className="league-table">
      <h2>Standings</h2>
      {useStandings && !me && <>
        <p role="status">{rows.length ? 'Your standings row is unavailable.' : 'Standings unavailable.'}</p>
        {onRetry && <button type="button" className="wire-link" onClick={onRetry}>Retry</button>}
      </>}
      <p>Tracked rivals · Select a manager to compare</p>
      {Number.isFinite(total) && <div><span className="font-mono">{rank(me)}</span><b>You</b><b className="font-mono">{total} pts</b></div>}
      {rivals.map(r => <button key={r.entry_id} type="button" aria-pressed={r === rival}
        onClick={() => { select(r.entry_id); heading.current.focus(); heading.current.scrollIntoView({ block: 'start' }); }}>
        <span className="font-mono">{rank(r)}</span>
        <span>{r.manager_name}<small>{r.team_name}</small></span>
        <span className="font-mono">{r.points ?? '—'} pts</span>
      </button>)}
    </section>
  </div>;
}
