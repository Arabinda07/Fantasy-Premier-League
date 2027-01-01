import { Dialog, Loading } from './Controls';
import { formatFplPrice, fplPriceInMillions } from '../constants/copyTokens';
import { matchForecast } from '../utils/matchForecast';

const percent = value => Number.isFinite(value) ? Math.round(100 * value) + '%' : '—';
const price = value => Number.isFinite(value) ? '£' + formatFplPrice(value) + 'm' : '—';

function Stats({ rows }) {
  return <dl className="scout-stats">{rows.map(([name, value]) =>
    <div key={name}><dt>{name}</dt><dd className="font-mono">{value}</dd></div>
  )}</dl>;
}

function Forecast({ player: p, week, fixtures, fixturesData }) {
  const xp = p.dynamicXp ?? p.expected_points;
  const cost = fplPriceInMillions(p.now_cost ?? p.cost);
  const involvesClub = f => f.home_team === p.team || f.away_team === p.team;
  const matches = (fixturesData ?? []).filter(f => involvesClub(f) && f.event >= week)
    .sort((a, b) => a.event - b.event || (a.kickoff_time ?? '').localeCompare(b.kickoff_time ?? ''));
  const forecasts = fixtures.filter(f => involvesClub(f) && Number(f.event ?? f.gw ?? week) === Number(week));
  if (!forecasts.length && p.fixture_details) forecasts.push(p.fixture_details);
  if (!matches.some(f => Number(f.event) === Number(week)) && p.fixture_count !== 0) {
    matches.unshift(...forecasts);
  }
  const status = { a: 'Available', d: 'Doubtful', i: 'Injured', s: 'Suspended', u: 'Unavailable' }[p.status];
  const components = [
    ['Appearance', p.c1_app_1_60], ['60 minutes', p.c2_app_60_plus],
    ['Saves', p.c3_saves], ['Yellow cards', p.c4_yellow_cards], ['Red cards', p.c5_red_cards],
    ['Bonus', p.c6_bonus], ['Assists', p.c7_assists], ['Goals', p.c8_goals],
    ['Clean sheets', p.c9_clean_sheets], ['Goals conceded', p.c10_goals_conceded],
    ['Defensive contributions', p.c11_defensive_contributions],
  ].filter(([, value]) => Number.isFinite(value)).sort((a,b) => Math.abs(b[1]) - Math.abs(a[1]));
  const extra = [
    ['Selling price', price(p.selling_price)], ['Bought for', price(p.purchase_price)],
    ['Season minutes', p.season_minutes], ['Season starts', p.season_starts],
    ['Penalty order', p.sp_pk_order ?? p.penalties_order], ['Corner order', p.sp_ck_order],
    ['Free kick order', p.sp_fk_order], ['Early sub risk', percent(p.hook_hazard)],
    ['Cameo chance', percent(p.cameo_risk)], ['Rest days', p.rest_days],
  ].filter(([, value]) => value != null && value !== '—');

  return <>
    <Stats rows={[
      ['Expected points', Number.isFinite(xp) ? xp.toFixed(1) : '—'],
      ...(Number.isFinite(p.floor_p10) && Number.isFinite(p.ceiling_p90) ?
        [['Middle 80% of outcomes', p.floor_p10.toFixed(1) + ' to ' + p.ceiling_p90.toFixed(1)]] : []),
      ...(cost && Number.isFinite(xp) ? [['Points per £1m', (xp / cost).toFixed(2)]] : []),
      ['Estimated chance of starting', percent(p.p_start)],
      ['Estimated chance of 60+ minutes', percent(p.p_mins_60 ?? p.p_60_plus)],
    ]} />
    <p>{status ?? 'Availability unconfirmed'}{p.news && ' · ' + p.news}</p>
    {p.news && <p>Minutes are estimates. Check the latest team news before you pick.</p>}
    <h3>Upcoming fixtures</h3>
    {p.fixture_count === 0 && <p>No fixture this week.</p>}
    {matches.slice(0, 3).map(f => {
      const home = p.team === f.home_team;
      const forecast = Number(f.event ?? week) === Number(week) && matchForecast(f, forecasts);
      const odds = home ? forecast?.home_cs_prob : forecast?.away_cs_prob;
      return <p key={f.id ?? f.fixture_id ?? f.home_team + f.away_team}>
        <span className="font-mono">GW{f.event ?? week}</span> ·{' '}
        {home ? f.away_team : f.home_team} <span aria-hidden="true">({home ? 'H' : 'A'})</span>
        <span className="sr-only">{home ? 'Home' : 'Away'}</span>
        {Number.isFinite(odds) && <span className="font-mono"> · {percent(odds)} clean sheet</span>}
      </p>;
    })}
    {!matches.length && p.fixture_count !== 0 && <p>{p.fixture_opponent || 'Fixture unavailable.'}</p>}
    {components.length > 0 && <details open>
      <summary>Points breakdown</summary>
      <Stats rows={components.map(([name, value]) => [name, value.toFixed(2)])} />
      {p.c11_included_in_xp === false && <p>Defensive points not in this forecast.</p>}
    </details>}
    {extra.length > 0 && <details><summary>Minutes, prices &amp; set pieces</summary><Stats rows={extra} /></details>}
    {p.manager_name && <p>{p.manager_name}{p.manager_candor?.label && ' · ' + p.manager_candor.label}</p>}
  </>;
}

export default function PlayerDNAInspector({ player: p, gameweek, fixtures, fixturesData, onClose, onCompare, loading }) {
  const week = p.forecastUnavailable ? gameweek : p.gw ?? gameweek;
  return (
    <Dialog isOpen onClose={onClose} variant="panel" aria-labelledby="scout-name">
      <div className="modal-content scouting">
        <div className="modal-header">
          <h2 className="modal-title" id="scout-name">{p.web_name}</h2>
          <button type="button" className="modal-close-btn" data-dismiss>Close</button>
        </div>
        {loading ? <Loading label="Loading report…" /> : <div className="decision-body">
          <p>{p.team} · {p.position}{!p.forecastUnavailable && <span className="font-mono"> · {price(p.now_cost ?? p.cost)} · GW{week}<span className="sr-only"> scouting report</span></span>}</p>
          {onCompare && !p.forecastUnavailable && <button type="button" className="wire-link"
            aria-label="Compare in Planner" onClick={() => onCompare(p, week)}>Compare</button>}
          {Number.isFinite(p.actual_points) && <Stats rows={[['Points scored', p.actual_points]]} />}
          {p.forecastUnavailable ? <p>Forecast unavailable for GW{week}.</p>
            : <Forecast player={p} week={week} fixturesData={fixturesData} fixtures={week === gameweek ? fixtures ?? [] : []} />}
        </div>}
      </div>
    </Dialog>
  );
}
