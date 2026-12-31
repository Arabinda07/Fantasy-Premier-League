import { useState, useMemo } from 'react';
import { ChoiceGroup, Choice } from './Controls';
import { fplPriceInMillions } from '../constants/copyTokens';
import '../styles/forecaster.css';
// Positional baseline rates (league averages per 90)
const POSITIONAL_BASELINES = {
  GK: { label: 'Goalkeepers', xG90: 0.00, xA90: 0.01, cleanSheet: 0.32, savePts90: 0.95, bonus90: 0.25 },
  DEF: { label: 'Defenders', xG90: 0.05, xA90: 0.08, cleanSheet: 0.30, savePts90: 0.00, bonus90: 0.35 },
  MID: { label: 'Midfielders', xG90: 0.20, xA90: 0.22, cleanSheet: 0.08, savePts90: 0.00, bonus90: 0.45 },
  FWD: { label: 'Forwards', xG90: 0.42, xA90: 0.16, cleanSheet: 0.00, savePts90: 0.00, bonus90: 0.55 },
};

const factors = {
  c1_app_1_60: 'Appearance', c2_app_60_plus: '60 minutes', c3_saves: 'Saves',
  c4_yellow_cards: 'Yellow cards', c5_red_cards: 'Red cards', c6_bonus: 'Bonus',
  c7_assists: 'Assists', c8_goals: 'Goals', c9_clean_sheets: 'Clean sheets',
  c10_goals_conceded: 'Goals conceded', c11_defensive_contributions: 'Defensive contributions',
};

const format = (n, digits = 2) => Number.isFinite(n) ? n.toFixed(digits) : '—';
const probability = n => Number.isFinite(n) && n >= 0 && n <= 1;

function simulate(p, priorMinutes, homeAdvantage) {
  if (!POSITIONAL_BASELINES[p.position] || !probability(p.p_app) || !probability(p.p_60_plus)
      || !['H', 'A'].includes(p.fixture_venue) || (p.fixture_count ?? 1) !== 1) return null;
  const pos = p.position;
  const baseline = POSITIONAL_BASELINES[pos];

  // Use player's actual minutes sample (short-form or season minutes)
  const observedMinutes = Math.max(0, Number(p.short_form_minutes ?? p.season_minutes ?? p.minutes ?? 0));
  const shrinkageWeight = observedMinutes / (observedMinutes + priorMinutes);

  // Sanitize raw rates
  let rawXg = Number(p.short_form_expected_goals_90 ?? p.expected_goals_per_90 ?? baseline.xG90);
  let rawXa = Number(p.short_form_expected_assists_90 ?? p.expected_assists_per_90 ?? baseline.xA90);

  if (isNaN(rawXg)) rawXg = baseline.xG90;
  if (isNaN(rawXa)) rawXa = baseline.xA90;

  // Blended expected metrics via empirical Bayesian shrinkage
  const bayesXg = (shrinkageWeight * rawXg) + ((1 - shrinkageWeight) * baseline.xG90);
  const bayesXa = (shrinkageWeight * rawXa) + ((1 - shrinkageWeight) * baseline.xA90);

  // Minutes security / start probability scaling
  const pApp = p.p_app;
  const p60Plus = p.p_60_plus;

  // Promoted team calibration discount
  const isPromoted = Boolean(p.is_promoted);
  const attackDiscount = isPromoted ? 0.80 : 1.0;
  const csRate = isPromoted ? Math.min(baseline.cleanSheet, 0.24) : baseline.cleanSheet;

  const venue = p.fixture_venue === 'H' ? homeAdvantage : 1;
  // Component point calculation
  const goalPts = pos === 'FWD' ? 4 : (pos === 'MID' ? 5 : 6);
  const c1_c2 = (1.0 * pApp + 1.0 * p60Plus);
  const c8_goals = bayesXg * goalPts * 0.85 * attackDiscount * venue * pApp;
  const c7_assists = bayesXa * 3.0 * 0.85 * attackDiscount * venue * pApp;
  const c9_cs = (pos === 'GK' || pos === 'DEF') ? csRate * 4.0 * venue * p60Plus : (pos === 'MID' ? 0.35 * p60Plus : 0.0);
  const c3_saves = pos === 'GK' ? baseline.savePts90 * pApp : 0.0;
  const c6_bonus = (bayesXg * 1.5 + bayesXa * 1.2 + baseline.bonus90) * 0.8 * attackDiscount * pApp;
  const c10_penalty = (pos === 'GK' || pos === 'DEF') ? -0.4 * pApp * venue : 0.0;

  const dynamicXp = Math.max(0, c1_c2 + c8_goals + c7_assists + c9_cs + c3_saves + c6_bonus + c10_penalty);

  return { dynamicXp, bayesXg, bayesXa, shrinkageWeight };
}

function ForecastRow({ player, simulation, rank, onInspectPlayer }) {
  const price = fplPriceInMillions(player.now_cost ?? player.cost);
  const points = player.expected_points;
  const opponent = player.fixture_count === 0 ? 'Blank' : player.fixture_opponent;
  const venue = player.fixture_venue ? ' (' + player.fixture_venue + ')' : '';
  const chance = probability(player.p_60_plus) ? Math.round(player.p_60_plus * 100) + '%' : '—';
  const reasons = Object.keys(factors)
    .filter(key => Number.isFinite(player[key]) && Math.abs(player[key]) >= 0.05)
    .sort((a, b) => Math.abs(player[b]) - Math.abs(player[a]))
    .slice(0, 3);
  return (
    <li>
      <button type="button" disabled={!onInspectPlayer} onClick={() => onInspectPlayer(player)}>
        <span className="forecast-player">
          <span className="font-mono">{rank}</span>
          <span><strong>{player.web_name}</strong> {[player.position, player.team].filter(Boolean).join(' · ')}</span>
        </span>
        <strong className="forecast-points">{format(points, 1)} pts</strong>
        <span>{opponent ? opponent + venue : 'Fixture unavailable'}</span>
        <span className="font-mono">{chance} <span>60+ min</span></span>
        <span className="font-mono">{price ? '£' + format(price, 1) + 'm' : '—'}</span>
        <span className="font-mono">{price && Number.isFinite(points) ? format(points / price) : '—'} <span>pts/£m</span></span>
      </button>
      {simulation ? (
        <p>Simulation <b>{format(simulation.dynamicXp, 1)} pts</b> · Goals per 90 <b>{format(simulation.bayesXg)}</b> · Assists per 90 <b>{format(simulation.bayesXa)}</b> · Recent form <b>{format(simulation.shrinkageWeight * 100, 0)}%</b></p>
      ) : (
        <p>{reasons.map(key => <span key={key}>{factors[key]} <b>{format(player[key], 1)} pts</b></span>)}</p>
      )}
      {player.news && <p>{player.news}</p>}
    </li>
  );
}

function Reliability({ accuracy }) {
  return (
    <div>
      <p>{accuracy.evaluated_gw && <>GW{accuracy.evaluated_gw} · </>}
        {Number.isFinite(accuracy.starters_mae)
          ? <>Starter forecasts missed by <b>{format(accuracy.starters_mae)} pts</b> on average.</>
          : 'Starter accuracy unavailable.'}</p>
      <details>
        <summary>Forecast accuracy</summary>
        <p>Ranking agreement <b>{format(accuracy.rank_correlation, 3)}</b> (1 is a perfect match). Error weighted towards bigger misses <b>{format(accuracy.overall_rmse)} pts</b>.</p>
        <p>Clean sheet probability error <b>{format(accuracy.brier_score_cs, 3)}</b> (lower is better).</p>
        {accuracy.positional?.map(p => (
          <p key={p.pos}><strong>{p.pos}</strong> · {p.count} starters · {p.status?.toLowerCase()}<br />
            Average miss <b>{format(p.mae)}</b> · Weighted error <b>{format(p.rmse)}</b> · Projected <b>{format(p.meanPred)}</b> · Actual <b>{format(p.meanAct)}</b> · Difference <b>{format(p.bias)}</b></p>
        ))}
        {!!accuracy.outliers?.length && <h3>Biggest surprises</h3>}
        {accuracy.outliers?.map(p => (
          <p key={p.player}><strong>{p.player}</strong> · {p.team} · Projected <b>{format(p.pred, 1)}</b> · Actual <b>{format(p.actual, 0)}</b> · Difference <b>{p.diff}</b><br />{p.reason}</p>
        ))}
      </details>
    </div>
  );
}

export default function ComponentStudio({ players = [], onInspectPlayer, accuracy, onRetry }) {
  const [prior, setPrior] = useState(500);
  const [home, setHome] = useState(1.1);
  const [position, setPosition] = useState('All');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [simulateOpen, setSimulateOpen] = useState(false);

  const results = useMemo(() => {
    const rows = players.filter(p => (position === 'All' || p.position === position)
      && [p.web_name, p.team].some(name => (name ?? '').toLowerCase().includes(query.trim().toLowerCase())))
      .map(player => {
        const simulation = simulateOpen && simulate(player, prior, home);
        const score = simulateOpen ? simulation?.dynamicXp : player.expected_points;
        return { player, simulation, score: Number.isFinite(score) ? score : -Infinity };
      });
    return rows.sort((a, b) => b.score - a.score);
  }, [players, position, query, simulateOpen, prior, home]);

  const pages = Math.max(1, Math.ceil(results.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  const gw = players[0]?.gw;
  return (
    <div className="forecast wire">
      <header>
        <h1>Projected points {gw && <b>GW{gw}</b>}</h1>
        <Reliability accuracy={accuracy ?? {}} />
      </header>
      <div className="forecast-tools">
        <ChoiceGroup className="wire-segments" label="Position" value={position} onChange={pos => { setPosition(pos); setPage(1); }}>
          {['All', ...Object.keys(POSITIONAL_BASELINES)].map(pos => <Choice className="wire-segment" key={pos} value={pos} label={pos} />)}
        </ChoiceGroup>
        <input type="search" aria-label="Filter players by name or club" placeholder="Player or club" value={query}
          onChange={e => { setQuery(e.target.value); setPage(1); }} />
        <details onToggle={e => { setSimulateOpen(e.currentTarget.open); setPage(1); }}>
          <summary>Simulate changes</summary>
          <p>Ranks now follow simulated points. Published points stay beside each player. Players without a single known venue and both playing-time chances stay below the simulation.</p>
          <label>Position average <b>{prior} min</b>
            <input type="range" min="100" max="1200" step="50" value={prior} onChange={e => setPrior(Number(e.target.value))} />
          </label>
          <label>Home advantage <b>{format(home)}×</b>
            <input type="range" min="0.90" max="1.30" step="0.02" value={home} onChange={e => setHome(Number(e.target.value))} />
          </label>
          <p>More minutes give the position average more weight against recent form. The home setting adjusts attacking and defensive returns for home fixtures.</p>
          <details>
            <summary>Position averages per 90 minutes</summary>
            {Object.values(POSITIONAL_BASELINES).map(p => (
              <p key={p.label}>{p.label} · Goals <b>{p.xG90}</b> · Assists <b>{p.xA90}</b> · Clean sheet <b>{Math.round(p.cleanSheet * 100)}%</b> · Bonus <b>{p.bonus90}</b> · Saves <b>{p.savePts90} pts</b></p>
            ))}
          </details>
        </details>
      </div>
      <ol start={start + 1}>
        {results.slice(start, start + size).map(({ player, simulation }, i) =>
          <ForecastRow key={player.player_code ?? player.id ?? player.web_name} player={player} simulation={simulation} rank={start + i + 1} onInspectPlayer={onInspectPlayer} />)}
      </ol>
      {!results.length ? <>
        <p role="status">{players.length ? 'No matching players.' : 'Player forecasts unavailable.'}</p>
        {!players.length && onRetry && <button type="button" className="wire-link" onClick={onRetry}>Retry</button>}
      </> :
        <nav aria-label="Player results">
          <span role="status">{start + 1}–{Math.min(start + size, results.length)} of {results.length}</span>
          <label>Show <select value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); }}>
            {[25, 50, 100].map(n => <option key={n}>{n}</option>)}<option value={99999}>All</option>
          </select></label>
          {pages > 1 && <>
            <button disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <label>Page <select value={current} onChange={e => setPage(Number(e.target.value))}>
              {Array.from({ length: pages }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select></label>
            <button disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
          </>}
        </nav>}
    </div>
  );
}
