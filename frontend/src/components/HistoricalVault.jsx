import '../styles/vault.css';
import { useRef, useState } from 'react';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import { Dialog, ChoiceGroup, Choice } from './Controls';
import { NAV_TABS } from '../constants/copyTokens';
import { playerSeasons, seasonStory } from '../utils/vault';

const sortFields = {
  season: 'Season', top_points: 'Top points', top_scorer_goals: 'Top scorer',
  total_goals: 'Goals', total_assists: 'Assists', total_players: 'Players',
};

function price(player) {
  return Number.isFinite(player.now_cost) ? `£${player.now_cost.toFixed(1)}m` : '—';
}

export default function HistoricalVault({ vaultData, onRetry }) {
  const seasons = vaultData?.seasons ?? [];
  const [season, setSeason] = useState(seasons[0]?.season);
  const [view, setView] = useState('Dream Team');
  const [record, setRecord] = useState('points');
  const [sort, setSort] = useState('season');
  const [descending, setDescending] = useState(true);
  const [player, inspect] = useState(null);
  const heading = useRef(null);

  const retry = onRetry && <button type="button" className="wire-link" onClick={onRetry}>Retry</button>;
  if (!seasons.length) return <div className="vault view-fluid">
    <h1>{NAV_TABS.vault.label}</h1>
    <p role="status">Season archive unavailable.</p>{retry}
  </div>;
  const index = Math.max(0, seasons.findIndex(row => row.season === season));
  const current = seasons[index];
  const records = vaultData[`hall_of_fame_${record}`] ?? [];

  function openSeason(value) {
    setSeason(value);
    setView('Dream Team');
    heading.current.focus();
  }

  return (
    <div className="vault view-fluid">
      <div className="vault-bar">
        <h1 tabIndex={-1} ref={heading}>{NAV_TABS.vault.label}</h1>
        <ChoiceGroup className="vault-choices" label="Archive view" value={view} onChange={setView}>
          {['Dream Team', 'Records', 'Seasons'].map(name => <Choice key={name} value={name} label={name} />)}
        </ChoiceGroup>
      </div>
      {view === 'Dream Team' && <>
        <div className="vault-selector">
          <button type="button" aria-label="Older season" disabled={index === seasons.length - 1}
            onClick={() => setSeason(seasons[index + 1].season)}><CaretLeft /></button>
          <select value={current.season} aria-label="Season" onChange={event => setSeason(event.target.value)}>
            {seasons.map(row => <option key={row.season}>{row.season}</option>)}
          </select>
          <button type="button" aria-label="Newer season" disabled={!index}
            onClick={() => setSeason(seasons[index - 1].season)}><CaretRight /></button>
        </div>
        <div className="vault-story" aria-live="polite" aria-atomic="true">
          <span className="sr-only">{current.season}</span>
          <strong>{current.top_points ?? '—'} <small>pts</small></strong>
          <p>{seasonStory(seasons, current)}</p>
        </div>
        <DreamTeam players={vaultData.dream_teams?.[current.season] ?? []} inspect={inspect} retry={retry} />
      </>}
      {view === 'Records' && <>
        <div className="vault-bar">
          <h2>Single-season records</h2>
          <ChoiceGroup className="vault-choices" label="Rank players by" value={record} onChange={setRecord}>
            <Choice value="points" label="Points" />
            <Choice value="goals" label="Goals" />
          </ChoiceGroup>
        </div>
        {!records.length && <><p role="status">Records unavailable.</p>{retry}</>}
        {records.map((row, i) => (
          <button type="button" className="vault-record" key={i} onClick={() => inspect(row)}>
            <span>{i + 1}</span>
            <span><b>{row.web_name}</b><small>{row.team_name} · {row.position}</small></span>
            <span>{row.season}</span>
            <strong>{record === 'points' ? row.total_points ?? '—' : row.goals_scored ?? '—'} {record === 'points' ? 'pts' : 'goals'}</strong>
          </button>
        ))}
      </>}
      {view === 'Seasons' && <>
        <div className="vault-bar">
          <h2>Compare seasons</h2>
          <div className="vault-selector">
            <select aria-label="Sort seasons by" value={sort} onChange={event => setSort(event.target.value)}>
              {Object.entries(sortFields).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <button type="button" onClick={() => setDescending(!descending)}
              aria-label={descending ? 'Sort ascending' : 'Sort descending'}>{descending ? '↓' : '↑'}</button>
          </div>
        </div>
        {[...seasons].sort((a, b) => {
          if (a[sort] == null || b[sort] == null) return Number(a[sort] == null) - Number(b[sort] == null);
          const order = sort === 'season' ? a.season.localeCompare(b.season) : a[sort] - b[sort];
          return descending ? -order : order;
        }).map(row => (
          <button type="button" className="vault-season" key={row.season} onClick={() => openSeason(row.season)}>
            <strong>{row.season} →</strong>
            <span>{row.top_points_name} <b>{row.top_points ?? '—'} pts</b></span>
            <span>{row.top_scorer_name} <b>{row.top_scorer_goals ?? '—'} goals</b></span>
            <small>{row.total_goals ?? '—'} goals · {row.total_assists ?? '—'} assists · {row.total_players ?? '—'} players</small>
          </button>
        ))}
      </>}
      {player && <PlayerHistory player={player} rows={playerSeasons(vaultData, player)} onClose={() => inspect(null)} />}
    </div>
  );
}

function DreamTeam({ players, inspect, retry }) {
  const starters = players.filter(row => row.is_starter === 1);
  const bench = players.filter(row => row.is_starter === 0);
  const positions = ['GK', 'DEF', 'MID', 'FWD'];
  const lines = positions.map(pos => starters.filter(row => row.position === pos));
  function total(rows) {
    return rows.length && rows.every(row => Number.isFinite(row.total_points))
      ? rows.reduce((sum, row) => sum + row.total_points, 0).toLocaleString() : '—';
  }

  if (!players.length) return <><p role="status">Dream Team unavailable for this season.</p>{retry}</>;
  return (
    <section className="vault-team">
      <div className="vault-bar">
        <h2>Dream Team</h2>
        <p>{starters.length === 11 && lines.slice(1).map(line => line.length).join('-') + ' · '}{total(starters)} starter pts</p>
      </div>
      {[...lines, bench].map((line, i) => (
        <div className="vault-line" key={i}>
          <h3>{positions[i] ?? 'Bench'}</h3>
          <div>
            {line.map(row => (
              <button type="button" key={row.player_code ?? row.web_name} onClick={() => inspect(row)}>
                <b>{row.web_name}</b>
                <strong>{row.total_points ?? '—'} pts</strong>
                <small>{!row.is_starter && row.position + ' · '}{row.team_name}</small>
                <small>{price(row)}</small>
              </button>
            ))}
          </div>
        </div>
      ))}
      <p>{total(bench)} bench pts · {total(players)} squad pts</p>
    </section>
  );
}

function PlayerHistory({ player, rows, onClose }) {
  const selected = rows.find(row => row.season === player.season);
  return (
    <Dialog variant="detail" isOpen onClose={onClose} aria-labelledby="historical-player-title">
      <div className="modal-content vault-history">
        <div className="dialog-heading vault-bar">
          <h2 id="historical-player-title">{player.web_name} · {player.season}</h2>
          <button type="button" className="modal-close-btn" aria-label="Close player history" data-dismiss><X /></button>
        </div>
        <p>{selected.team_name} · {selected.position} · {price(selected)}
          {selected.is_starter === 1 && ' · Dream Team XI'}
          {selected.is_starter === 0 && ' · Dream Team bench'}
        </p>
        <p>{selected.clean_sheets ?? '—'} clean sheets · {selected.bonus ?? '—'} bonus pts</p>
        <table>
          <caption>Seasons in Dream Teams and records</caption>
          <thead><tr><th>Season</th><th>Pts</th><th>Goals</th><th>Assists</th><th>Mins</th></tr></thead>
          <tbody>{rows.map(row => (
            <tr key={row.season} aria-current={row === selected ? 'true' : undefined}>
              <th scope="row">{row.season}</th>
              <td>{row.total_points ?? '—'}</td><td>{row.goals_scored ?? '—'}</td>
              <td>{row.assists ?? '—'}</td><td>{row.minutes ?? '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Dialog>
  );
}
