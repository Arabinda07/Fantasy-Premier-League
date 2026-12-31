import { useState } from 'react';
import '../styles/market.css';
import { PLAN_COPY } from '../constants/copyTokens';
import { currentLineup } from '../utils/lineup';
import { playerMarket } from '../utils/playerComparison';
import { hasWeekForecasts } from '../utils/transferPlan';
import useDeadline from '../utils/useDeadline';

const money = n => Number.isFinite(n) ? '£' + n.toFixed(1) + 'm' : '—';
const net = p => Number.isFinite(p.price_net_velocity) ? p.price_net_velocity :
  Number.isFinite(p.transfers_in_event) && Number.isFinite(p.transfers_out_event)
    ? p.transfers_in_event - p.transfers_out_event : null;
const activity = p => net(p)?.toLocaleString('en-GB', { signDisplay: 'exceptZero' }) ?? '—';

export default function MarketVelocityTicker({ allPlayers = [], liveData, week, onInspectPlayer, onRetry }) {
  const [now] = useState(Date.now);
  const { gameweek, manager_profile: profile, synced } = liveData;
  const { ready, passed } = useDeadline(liveData, Boolean(week && synced));
  const { starters, bench } = currentLineup(liveData);
  const sameWeek = hasWeekForecasts(allPlayers, gameweek);
  const market = playerMarket(allPlayers, sameWeek ? [...starters, ...bench] : []);
  const owned = market.filter(row => row.owned);
  const prices = market.filter(row => net(row.player) != null);
  const date = allPlayers[0]?.price_date;
  const dated = Number.isFinite(Date.parse(date)) && allPlayers.every(p => p.price_date === date);
  const stale = dated && now - Date.parse(date) > 48 * 60 * 60 * 1000;
  const plan = sameWeek && (!synced || (ready && !passed)) ? week : null;
  const margin = plan?.bank;
  const after = Number.isFinite(margin) ? (Math.round(margin * 10) - 1) / 10 : null;
  const estimated = owned.some(row => row.estimated && row.sellingPrice != null);

  function price(name, selling) {
    const rows = (selling ? owned : market).filter(row => row.player.web_name === name && (selling || row.uniqueName));
    const row = rows.length === 1 ? rows[0] : null;
    if (!row) return <span>{name}<small>Price unavailable</small></span>;
    return <button type="button" onClick={() => onInspectPlayer(row.player)}>
      {name}<small className="font-mono">{money(selling ? row.sellingPrice : row.price)}
        {selling && row.estimated && row.sellingPrice != null && ' est.'}</small>
    </button>;
  }

  return <div className="wire prices">
    <header>
      <p className="font-mono">{dated ? date : 'Update time unknown'}{stale && ' · Older snapshot'}</p>
      {!sameWeek ? <h1>Squad prices unavailable for GW{gameweek}</h1> : <>
        <h1><span className="font-mono">{money(plan?.moves.length ? margin : profile?.bank)}</span>
          {plan?.moves.length ? ' after transfers' : ' in the bank'}</h1>
        {plan?.moves.length ? <>
          {after != null ? <p>A <b className="font-mono">£0.1m</b> rise for one target leaves you {after >= 0 && 'with '}
            <b className="font-mono">{after < 0 ? money(-after) + ' short' : money(after)}</b>.</p>
            : <p>Planner didn’t publish a remaining balance.</p>}
          <div className="price-moves">
            <span>Sell</span><span aria-hidden="true" /><span>Buy</span>
            {plan.moves.map(move => <div key={move.out}>
              {price(move.out, true)}<span aria-hidden="true">→</span>{price(move.in, false)}
            </div>)}
          </div>
          <p>GW{gameweek} · Planner starts with <span className="font-mono">{money(profile?.bank)}</span>.</p>
        </> : <p>{plan ? 'No transfers planned this week.' : passed ? 'Deadline passed.' :
          week && synced && !ready ? 'Checking deadline…' : PLAN_COPY.unavailable}</p>}
      </>}
      {estimated && <p>Check estimated selling prices (est.) on FPL.</p>}
    </header>
    {sameWeek && <section>
      <h2>Your squad</h2>
      {!owned.length ? <p role="status">No squad prices available.</p> : <>
        <div className="price-row"><span>Player</span><span>Buy</span><span>Sell</span><span>Net moves</span></div>
        {owned.map(({ player, code, price, sellingPrice, estimated }) =>
          <button key={code} className="price-row" type="button" onClick={() => onInspectPlayer(player)}>
            <b>{player.web_name}<small>{player.team}</small></b>
            <span className="font-mono">{money(price)}</span>
            <span className="font-mono">{money(sellingPrice)}{estimated && sellingPrice != null && <small>est.</small>}</span>
            <span className="font-mono">{activity(player)}</span>
          </button>)}
      </>}
    </section>}
    <section>
      <h2>Market activity</h2>
      {!prices.length ? <>
        <p role="status">Transfer data is unavailable.</p>
        <button type="button" className="wire-link" onClick={onRetry}>Retry</button>
      </> : <>
        <p>Net transfers show demand. A price change isn’t guaranteed.</p>
        <div className="market-lists">
          {[1, -1].map(direction => {
            const rows = prices.filter(r => direction * net(r.player) > 0)
              .sort((a, b) => direction * (net(b.player) - net(a.player))).slice(0, 10);
            return <div key={direction}>
              <h3>{direction > 0 ? 'Most bought' : 'Most sold'}</h3>
              {!rows.length && <p>No players in this group.</p>}
              {rows.map(({ player, code, price }) =>
                <button key={code} type="button" onClick={() => onInspectPlayer(player)}>
                  <b>{player.web_name}<small>{player.team}</small></b>
                  <span className="font-mono">{money(price)}</span>
                  <span className="font-mono">{activity(player)}</span>
                </button>)}
            </div>;
          })}
        </div>
      </>}
    </section>
  </div>;
}
