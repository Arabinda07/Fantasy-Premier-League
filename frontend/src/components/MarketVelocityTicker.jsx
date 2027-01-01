import { useState } from 'react';
import '../styles/market.css';
import { Choice, ChoiceGroup } from './Controls';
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
  const [view, setView] = useState('squad');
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
  const plan = sameWeek && week?.gw === gameweek && (!synced || (ready && !passed)) ? week : null;
  const margin = plan?.bank;
  const after = Number.isFinite(margin) ? (Math.round(margin * 10) - 1) / 10 : null;
  const sales = owned.filter(row => row.sellingPrice != null);
  const allEstimated = sales.length > 0 && sales.every(row => row.estimated);
  const active = sameWeek ? view : 'market';
  const status = plan ? 'No transfers planned.' : passed ? 'Deadline passed.' :
    week && synced && !ready ? 'Checking deadline…' : PLAN_COPY.unavailable;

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
      <p className="font-mono">{dated ? date : 'Date unknown'}{stale && ' · Over 48 hours old'}</p>
      {!sameWeek ? <h1>Squad prices unavailable for GW{gameweek}</h1> : <>
        <h1><span className="font-mono">{money(plan?.moves.length ? margin : profile?.bank)}</span>
          {plan?.moves.length ? ' after transfers' : ' in bank'}</h1>
        {plan?.moves.length ? (
          after != null ? <p>If a target rises <b className="font-mono">£0.1m</b> ·{' '}
            <b className="font-mono">{after < 0 ? money(-after) + ' short' : money(after) + ' left'}</b></p>
            : <p>Remaining bank unavailable.</p>
        ) : active !== 'targets' && <p>{status}</p>}
      </>}
    </header>
    {sameWeek && <ChoiceGroup className="price-views" label="Price view" value={active} onChange={setView}>
      <Choice value="squad" label="Your squad" />
      <Choice value="targets" label="Transfer targets" />
      <Choice value="market" label="Market" />
    </ChoiceGroup>}
    {active === 'squad' && <section aria-label="Your squad">
      {!owned.length ? <p role="status">Squad prices unavailable.</p> : <>
        <div className="price-row"><span>Player</span><span>Buy</span><span>Sell{allEstimated && <small>estimated</small>}</span><span>Transfers</span></div>
        {owned.map(({ player, code, price, sellingPrice, estimated }) =>
          <button key={code} className="price-row" type="button" onClick={() => onInspectPlayer(player)}>
            <b>{player.web_name}<small>{player.team}</small></b>
            <span className="font-mono"><span className="sr-only">Buy </span>{money(price)}</span>
            <span className="font-mono"><span className="sr-only">{allEstimated && sellingPrice != null ? 'Estimated sell ' : 'Sell '}</span>{money(sellingPrice)}{!allEstimated && estimated && sellingPrice != null && <small>est.</small>}</span>
            <span className="font-mono"><span className="sr-only">Net moves </span>{activity(player)}</span>
          </button>)}
      </>}
    </section>}
    {active === 'targets' && <section aria-label="Transfer targets">
      {plan?.moves.length ? <>
        <div className="price-moves">
          <span>Sell</span><span aria-hidden="true" /><span>Buy</span>
          {plan.moves.map(move => <div key={move.out}>
            {price(move.out, true)}<span aria-hidden="true">→</span>{price(move.in, false)}
          </div>)}
        </div>
        <p>GW{gameweek} · Starting bank <span className="font-mono">{money(profile?.bank)}</span></p>
      </> : <p role="status">{status}</p>}
    </section>}
    {active === 'market' && <section aria-label="Market activity">
      {!prices.length ? <>
        <p role="status">Transfer data unavailable.</p>
        <button type="button" className="wire-link" onClick={onRetry}>Retry</button>
      </> : <>
        <p>Net transfers don’t guarantee price changes.</p>
        <div className="market-lists">
          {[1, -1].map(direction => {
            const rows = prices.filter(r => direction * net(r.player) > 0)
              .sort((a, b) => direction * (net(b.player) - net(a.player))).slice(0, 10);
            return <div key={direction}>
              <h3>{direction > 0 ? 'Most bought' : 'Most sold'}</h3>
              {!rows.length && <p>No players.</p>}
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
    </section>}
  </div>;
}
