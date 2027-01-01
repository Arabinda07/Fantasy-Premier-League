import { Dialog } from './Controls';
import { METRIC_LABELS } from '../constants/copyTokens';
import { matchForecast } from '../utils/matchForecast';
import '../styles/fixtures.css';

const valid = value => Number.isFinite(value) && value >= 0 && value <= 1;
const percent = value => valid(value) ? Math.round(value * 100) + '%' : '—';
const goals = value => Number.isFinite(value) && value >= 0 ? value.toFixed(2) : '—';

function ScoreMatrix({ scores }) {
  const published = scores.filter(s => valid(s.prob) && /^\d+-\d+$/.test(s.score));
  if (!published.length) return null;
  const cells = new Map(published.map(s => [s.score, s.prob]));
  const axis = [0, 1, 2, 3, 4];
  return (
    <details>
      <summary>Score probabilities</summary>
      <p>Home goals down the side · Away goals across the top · Dash means unavailable</p>
      <table className="font-mono" aria-label="Score probabilities">
        <thead><tr><th scope="col">H/A</th>{axis.map(a => <th key={a} scope="col">{a}</th>)}</tr></thead>
        <tbody>{axis.map(h => <tr key={h}>
          <th scope="row">{h}</th>
          {axis.map(a => {
            const chance = cells.get(h + '-' + a);
            return <td key={a}>{valid(chance) ? (chance * 100).toFixed(1) + '%' : '—'}</td>;
          })}
        </tr>)}</tbody>
      </table>
      <ol>{published.map(s => <li key={s.score} className="font-mono">{s.score} · {(s.prob * 100).toFixed(1)}%</li>)}</ol>
    </details>
  );
}

export default function FixtureProbabilityDrawer({ isOpen, onClose, fixtureData, dixonColesList }) {
  if (!isOpen || !fixtureData) return null;
  const { home_team: home, away_team: away, event } = fixtureData;
  const fixture = matchForecast(fixtureData, dixonColesList);
  return (
    <Dialog variant="panel" isOpen={isOpen} onClose={onClose}
      width="min(40rem, calc(100vw - 24px))" aria-labelledby="drawer-title">
      <div className="modal-content match-preview scouting">
        <div className="modal-header">
          <div>
            <span className="wire-slug">Match preview{event && ' · GW' + event}</span>
            <h2 id="drawer-title">{home} vs {away}</h2>
          </div>
          <button type="button" className="modal-close-btn" data-dismiss aria-label="Close match preview">
            Close
          </button>
        </div>
        {!fixture ? <p>No forecast available.</p> : <>
          <dl className="match-outcomes" aria-label="Match result chances">
            {[[home, fixture.home_win_prob], ['Draw', fixture.draw_prob], [away, fixture.away_win_prob]].map(([name, probability]) =>
              <div key={name}><dt>{name}</dt><dd className="font-mono">{percent(probability)}</dd></div>)}
          </dl>
          <h3>{METRIC_LABELS.cleanSheetChance}</h3>
          <dl className="scout-stats">
            <div><dt>{home}</dt><dd className="font-mono">{percent(fixture.home_cs_prob)}</dd></div>
            <div><dt>{away}</dt><dd className="font-mono">{percent(fixture.away_cs_prob)}</dd></div>
          </dl>
          <details>
            <summary>Expected goals and scoring chances</summary>
            <dl className="scout-stats">
              <div><dt>{home}</dt><dd className="font-mono">{goals(fixture.expected_home_goals)}</dd></div>
              <div><dt>{away}</dt><dd className="font-mono">{goals(fixture.expected_away_goals)}</dd></div>
              <div><dt>Both teams to score</dt><dd className="font-mono">{percent(fixture.btts_prob)}</dd></div>
              <div><dt>3+ goals</dt><dd className="font-mono">{percent(fixture.over_2_5_prob)}</dd></div>
            </dl>
          </details>
          <ScoreMatrix scores={fixture.most_likely_scorelines ?? []} />
        </>}
      </div>
    </Dialog>
  );
}
