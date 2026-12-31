import React, { useState } from 'react';
import { Choice, ChoiceGroup, Loading } from './Controls';
import { PlanSummary } from './TransferBreakdownModal';
import { PLAN_COPY } from '../constants/copyTokens';
import { currentLineup } from '../utils/lineup';
import { hasWeekForecasts } from '../utils/transferPlan';
import useDeadline from '../utils/useDeadline';

const TransferWorkbench = React.lazy(() => import('./TransferWorkbench'));

function WeeklyPoints({ roadmap }) {
  const total = roadmap.every(row => Number.isFinite(row.net_xp))
    ? roadmap.reduce((sum, row) => sum + row.net_xp, 0) : null;
  const compare = roadmap.some(row => row.moves.length && row.gain != null);
  return (
    <details className="plan-totals">
      <summary>{roadmap.length}-week projection{total != null && <b className="font-mono"> {total.toFixed(1)} pts</b>}</summary>
      <table className="roll-table">
        <thead><tr><th>Week</th><th>After hits</th>{compare && <th>vs holding</th>}</tr></thead>
        <tbody>{roadmap.map(row => <tr key={row.gw}>
          <th className="font-mono">GW{row.gw}</th>
          <td>{Number.isFinite(row.net_xp) ? row.net_xp.toFixed(1) : '—'}</td>
          {compare && <td>{!row.moves.length ? 'Hold' : row.gain == null ? '—' :
            (row.gain > 0 ? '+' : '') + row.gain.toFixed(1)}</td>}
        </tr>)}</tbody>
      </table>
    </details>
  );
}

export default function MultiGwPlanner({ roadmap, liveData, archive, allPlayers, onInspectPlayer, onRetry, comparePlayer }) {
  const [index, setIndex] = useState(0);
  const { gameweek, synced, is_completed, participated, forecast_gameweek } = liveData;
  const { starters, bench } = currentLineup(liveData);
  const squadPlayers = [...starters, ...bench];
  const [selection, setSelection] = useState(() => comparePlayer?.player_code &&
    !squadPlayers.some(p => String(p.player_code) === String(comparePlayer.player_code))
    ? { inCode: String(comparePlayer.player_code) } : null);
  const closed = participated === false || !starters.length ? 'No squad' : is_completed ? 'Gameweek complete' : archive ? 'Archived gameweek'
    : synced && forecast_gameweek !== gameweek ? 'Forecast unavailable' : null;
  const { ready, passed, deadline } = useDeadline(liveData, !closed);
  if (closed || (passed && synced)) return <div className="wire planner-view">
    <h1>GW{gameweek} · {closed || 'Deadline passed'}</h1>
    <p>{passed && deadline + ' · '}No transfer advice for this week.</p>
  </div>;
  if (!ready) return <Loading split label="Checking deadline…" />;

  const week = roadmap[index];
  const gw = week?.gw ?? gameweek;
  const canCompare = gw === gameweek && hasWeekForecasts(allPlayers, gw);
  function compare(move, origin) {
    setSelection(selection?.origin === origin ? null : { pair: { inName: move.in, outName: move.out }, origin });
  }
  return (
    <div className="wire planner-view">
      <h1 className="sr-only">GW{gw} transfer plan</h1>
      <div className="plan-top">
        {week && <ChoiceGroup className="plan-weeks" label="Plan week" value={index}
          onChange={i => { setIndex(i); setSelection(null); }}>
          {roadmap.map((row, i) => <Choice key={row.gw} value={i}
            label={<span className="font-mono">GW{row.gw}</span>}
            endContent={<span>{row.moves.length ? row.moves.length + (row.moves.length === 1 ? ' move' : ' moves') : 'Hold'}</span>} />)}
        </ChoiceGroup>}
        {deadline ? <p>{passed ? 'Demo replay · ' : ''}GW{gameweek} deadline{passed && ' passed'}<br />
          <span className="font-mono">{deadline}</span></p>
          : <a className="wire-link" href="https://fantasy.premierleague.com/my-team" target="_blank" rel="noopener noreferrer">Check deadline on FPL ↗</a>}
      </div>
      {week ? <>
        <PlanSummary week={week} synced={synced} onCompare={canCompare ? compare : null}
          players={canCompare ? allPlayers : null} selection={selection} replay={passed} />
        {roadmap.length > 1 && <WeeklyPoints roadmap={roadmap} />}
        {!passed && week.moves.length > 0 && <p>{PLAN_COPY.verify}</p>}
      </> : <div>
        <p role="status">{PLAN_COPY.unavailable} There’s no recommendation to move or hold.</p>
        <button type="button" className="wire-link" onClick={onRetry}>Retry</button>
      </div>}
      {canCompare ? (
        <section className="plan-comparison" aria-label="Compare players">
          <React.Suspense fallback={<Loading label="Loading players…" />}>
            <TransferWorkbench allPlayers={allPlayers} squadPlayers={squadPlayers} comparePlayer={comparePlayer}
              selection={selection} onInspectPlayer={onInspectPlayer} onSelect={setSelection} />
          </React.Suspense>
        </section>
      ) : <p role="status">Player forecasts unavailable for GW{gw}.</p>}
    </div>
  );
}
