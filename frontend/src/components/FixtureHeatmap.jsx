import { useCallback, useState } from 'react';
import { ChoiceGroup, Choice } from './Controls';
import { NAV_TABS } from '../constants/copyTokens';
import '../styles/fixtures.css';

function average(matches) {
  const rated = matches.filter(m => m.rating);
  return rated.length ? rated.reduce((sum, m) => sum + m.rating, 0) / rated.length : null;
}

function schedule(team, fixtures, teams, weeks) {
  const games = {};
  for (const match of fixtures) {
    const home = Number(match.team_h) === Number(team.id);
    if (!home && Number(match.team_a) !== Number(team.id)) continue;
    const opponent = teams[home ? match.team_a : match.team_h];
    const difficulty = Number(home ? match.team_h_difficulty : match.team_a_difficulty);
    const game = {
      fixture_id: match.id ?? match.fixture_id,
      event: match.event,
      home_team: match.home_team || teams[match.team_h]?.name,
      away_team: match.away_team || teams[match.team_a]?.name,
      short: (home ? match.away_short : match.home_short) || opponent?.short_name,
      venue: home ? 'H' : 'A',
      rating: [1, 2, 3, 4, 5].includes(difficulty) ? difficulty : null,
    };
    (games[match.event] ??= []).push(game);
  }
  const run = weeks.flatMap(week => games[week] ?? []);
  const swings = weeks.slice(1).map(week => {
    const prior = average(games[week - 1] ?? []);
    const next = average(games[week] ?? []);
    return { week, change: prior && next ? next - prior : 0 };
  });
  const swing = swings.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
  return { team, games, avg: average(run), swing };
}

export default function FixtureHeatmap({ fixturesData, teamsData, selectedGw, onOpenFixture, squad, onRetry }) {
  const [horizon, setHorizon] = useState('5');
  const [scope, setScope] = useState('all');
  const current = Number(selectedGw);
  const season = Array.from({ length: 38 }, (_, i) => i + 1);
  const run = season.slice(current - 1, current - 1 + (horizon === 'all' ? 5 : Number(horizon)));
  const weeks = horizon === 'all' ? season : run;
  const alignWeek = useCallback(node => {
    if (!node || horizon !== 'all') return;
    const selected = node.querySelector('th[aria-current]');
    const team = node.querySelector('th');
    if (selected && team) {
      node.scrollLeft += selected.getBoundingClientRect().left - team.getBoundingClientRect().right;
    }
  }, [horizon]);
  const clubs = new Set([...(squad?.starters ?? []), ...(squad?.bench ?? [])].map(p => p.team));
  const teams = Object.fromEntries((teamsData ?? []).map(t => [t.id, t]));
  const rows = Object.values(teams)
    .filter(team => scope === 'all' || clubs.has(team.name))
    .map(team => schedule(team, fixturesData ?? [], teams, run))
    .sort((a, b) => (a.avg ?? Infinity) - (b.avg ?? Infinity));

  return (
    <div className="view-fluid wire fixture-run">
      <h1>{NAV_TABS.fixtures.shortLabel}</h1>
      <div className="fixture-options">
        <ChoiceGroup value={horizon} onChange={setHorizon} label="Gameweeks" className="wire-segments wire-options">
          {['3', '5', '8', 'all'].map(value =>
            <Choice key={value} value={value} label={value === 'all' ? 'All 38' : value + ' GWs'} className="wire-segment" />)}
        </ChoiceGroup>
        <ChoiceGroup value={scope} onChange={setScope} label="Teams" className="wire-segments wire-options">
          <Choice value="all" label="All teams" className="wire-segment" />
          <Choice value="squad" label="My squad" className="wire-segment" />
        </ChoiceGroup>
      </div>
      {!fixturesData?.length || !teamsData?.length || !run.length ? <>
        <p role="status">Fixtures unavailable.</p>
        {onRetry && <button type="button" className="wire-link" onClick={onRetry}>Retry</button>}
      </> : !rows.length ? <p role="status">No squad teams available.</p> : <>
          <div className="fixture-guide">
            <p>Average difficulty <span className="font-mono">GW{run[0]}{run.length > 1 && '-' + run.at(-1)}</span></p>
            <details>
              <summary>Reading the table</summary>
              <p>1 is easiest, 5 hardest. H means home and A means away.</p>
              {run.length > 1 && <p>Arrows mark the biggest change between consecutive weeks. ↓ means easier and ↑ means harder.</p>}
              <p>Both games count in a double. Blanks and unrated games are left out.</p>
            </details>
          </div>
          <div className="fixture-scroll" ref={alignWeek} key={horizon + current} tabIndex={0} role="region" aria-label="Fixture schedule">
            <table className="heatmap-table font-mono" data-window={horizon} aria-label="Fixture difficulty">
              <thead><tr>
                <th scope="col">Team · Avg</th>
                {weeks.map(week => <th key={week} scope="col" aria-current={week === current || undefined}>GW{week}</th>)}
              </tr></thead>
              <tbody>
                {rows.map(({ team, games, avg, swing }) => (
                  <tr key={team.id}>
                    <th scope="row">
                      <strong>{team.name}</strong>
                      <span>{avg?.toFixed(1) ?? '—'}</span>
                      {swing?.change ? <span aria-label={'Gets ' + (swing.change < 0 ? 'easier' : 'harder') + ' in GW' + swing.week}>
                        {swing.change < 0 ? ' ↓' : ' ↑'}{swing.week}
                      </span> : null}
                    </th>
                    {weeks.map(week => {
                      const matches = games[week] ?? [];
                      return <td key={week} className={week < current ? 'past-week' : undefined}>
                        {!matches.length && 'Blank'}
                        {matches.length > 1 && <small>Double</small>}
                        {matches.map(game =>
                          <button type="button" key={game.fixture_id ?? game.home_team + game.away_team} className={game.rating ? 'fdr-' + game.rating : undefined}
                            disabled={!onOpenFixture} onClick={() => onOpenFixture(game)}>
                            <b>{game.short ?? '—'}</b>
                            <span>{game.venue} {game.rating ?? '—'}</span>
                            <span className="sr-only">GW{week} · {game.home_team} vs {game.away_team} · {game.venue === 'H' ? 'Home' : 'Away'} · FDR {game.rating ?? 'unavailable'}</span>
                          </button>)}
                      </td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>}
    </div>
  );
}
