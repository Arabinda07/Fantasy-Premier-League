import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CaretDown, MagnifyingGlass } from '@phosphor-icons/react';
import { METRIC_LABELS } from '../constants/copyTokens';
import { comparePlayers, playerMarket, searchPlayers } from '../utils/playerComparison';
import '../styles/workbench.css';

const number = (value, digits = 1) => Number.isFinite(value) ? value.toFixed(digits) : '—';
const price = value => value == null ? '—' : '£' + number(value) + 'm';
const filters = { query: '', position: '', sort: 'points', maxPrice: '' };

function Comparison({ comparison, onSelect, onInspectPlayer }) {
  if (!comparison) return <p role="status">Couldn’t match this move to two players in the same position.</p>;
  const { incoming, options, outgoing, points, cost } = comparison;
  const stats = [
    ['Projected pts', p => number(p.expected_points)],
    ['Price', (_, side) => price(side.owned ? side.sellingPrice : side.price)],
    ['Start chance', p => Number.isFinite(p.p_start) && p.p_start >= 0 && p.p_start <= 1 ? Math.round(p.p_start * 100) + '%' : '—'],
    ['xG / 90', p => number(p.expected_goals_per_90 ?? p.short_form_expected_goals_90 ?? p.xg90, 2)],
    ['xA / 90', p => number(p.expected_assists_per_90 ?? p.short_form_expected_assists_90 ?? p.xa90, 2)],
  ];
  return <>
    <table className="swap-figures" aria-label="Player forecasts">
      <thead>
        <tr>
          <th scope="col">{incoming.player.position}</th>
          <th scope="col">Out</th>
          <th scope="col">In</th>
        </tr>
        <tr>
          <td />
          <th scope="col">
            {options.length ? <label className="swap-choice">
              <span aria-hidden="true">{outgoing?.player.web_name ?? 'Choose'}</span>
              <CaretDown aria-hidden="true" size={16} />
              <select aria-label="Select outgoing player" value={outgoing?.code ?? ''}
                onChange={e => onSelect(e.target.value)}>
                <option value="" disabled>Choose a player</option>
                {options.map(({ code, player }) =>
                  <option key={code} value={code}>{player.web_name} · {player.team}</option>)}
              </select>
            </label> : '—'}
          </th>
          <th scope="col">
            <button type="button" onClick={() => onInspectPlayer(incoming.player)}>{incoming.player.web_name}</button>
          </th>
        </tr>
        <tr>
          <td />
          <td>{outgoing?.player.team}</td>
          <td>{incoming.player.team}</td>
        </tr>
      </thead>
      <tbody>
        {stats.map(([label, format]) => <tr key={label}>
          <th scope="row">{label}</th>
          <td>{outgoing ? format(outgoing.player, outgoing) : '—'}</td>
          <td>{format(incoming.player, incoming)}</td>
        </tr>)}
      </tbody>
    </table>
    {!options.length && <p role="status">No matching squad player has a forecast in this position.</p>}
    {outgoing && <div className="swap-difference" role="status">
      <span>Player difference <strong>{points > 0 && '+'}{number(points)} {METRIC_LABELS.ptsUnits}</strong></span>
      <span>{outgoing.estimated && cost != null ? (cost < 0 ? 'Estimated saving' : 'Estimated cost')
        : (cost < 0 ? 'Saving' : 'Cost')} <strong>{price(cost == null ? null : Math.abs(cost))}</strong></span>
      <p>These two players only, before hits. The full plan also depends on who starts and who captains.</p>
    </div>}
  </>;
}

export default function TransferWorkbench({ allPlayers = [], squadPlayers = [], selection, onInspectPlayer, onSelect, comparePlayer }) {
  const ownedPlayer = comparePlayer?.player_code && squadPlayers.find(p => String(p.player_code) === String(comparePlayer.player_code));
  const [filter, setFilter] = useState(() => ({ ...filters, position: ownedPlayer?.position ?? '' }));
  const [limit, setLimit] = useState(12);
  const [sale, setSale] = useState(null);
  const heading = useRef(null);
  const search = useRef(null);
  const market = useMemo(() => playerMarket(allPlayers, squadPlayers), [allPlayers, squadPlayers]);
  const results = useMemo(() => searchPlayers(market, filter), [market, filter]);
  const comparison = selection && comparePlayers(market, squadPlayers, selection.pair, selection.inCode,
    sale?.selection === selection ? sale.outCode : !selection.pair && filter.position === ownedPlayer?.position
      ? String(ownedPlayer?.player_code) : undefined);

  useLayoutEffect(() => {
    if (ownedPlayer) search.current.focus();
  }, [ownedPlayer]);

  useLayoutEffect(() => {
    if (!selection) return;
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [selection]);

  function reset() {
    onSelect(null);
    const { origin } = selection;
    (origin?.isConnected ? origin : search.current).focus();
  }

  function changeFilter(event) {
    setFilter({ ...filter, [event.target.name]: event.target.value });
    setLimit(12);
  }

  return <div className="player-finder">
    {selection && <section id="swap-review" className="swap-review" aria-labelledby="swap-heading"
      onKeyDown={event => { if (event.key === 'Escape') reset(); }}>
      <header>
        <h2 id="swap-heading" ref={heading} tabIndex={-1}>Player comparison</h2>
        <button type="button" onClick={reset} aria-label="Reset comparison">Reset</button>
      </header>
      <Comparison comparison={comparison} onInspectPlayer={onInspectPlayer}
        onSelect={outCode => setSale({ selection, outCode })} />
    </section>}

    <h2>{ownedPlayer && filter.position === ownedPlayer.position ? 'Find a replacement for ' + ownedPlayer.web_name : 'Find a player'}</h2>
    <div className="finder-filters">
      <input ref={search} type="search" name="query" aria-label="Search players by name or club" placeholder="Name or club"
        value={filter.query} onChange={changeFilter} />
      <input type="number" name="maxPrice" min="0" step="0.1" inputMode="decimal" placeholder="Max £m"
        aria-label="Maximum price in millions" value={filter.maxPrice} onChange={changeFilter} />
      <select name="position" aria-label="Position" value={filter.position} onChange={changeFilter}>
        <option value="">All positions</option>
        {['GK', 'DEF', 'MID', 'FWD'].map(pos => <option key={pos}>{pos}</option>)}
      </select>
      <select name="sort" aria-label="Sort players" value={filter.sort} onChange={changeFilter}>
        <option value="points">Most points</option>
        <option value="cheapest">Lowest price</option>
        <option value="dearest">Highest price</option>
      </select>
    </div>

    {results.length ? <>
      <div className="finder-row finder-labels" aria-hidden="true">
        <span>Compare</span><span>Price</span><span>Pts</span><span>Scout</span>
      </div>
      <ul className="finder-results">
        {results.slice(0, limit).map(({ player, code, owned, points, price: value }) =>
          <li key={code} className="finder-row">
            <button type="button" className="finder-name" disabled={owned}
              onClick={event => onSelect({ inCode: code, origin: event.currentTarget })}>
              {!owned && <span className="sr-only">Compare </span>}{player.web_name}
              <span>{player.team} · {player.position}{owned && ' · In squad'}</span>
            </button>
            <span>{price(value)}</span>
            <strong>{number(points)}</strong>
            <button type="button" className="finder-scout" onClick={() => onInspectPlayer(player)}
              aria-label={'Scout ' + player.web_name} title={'Scout ' + player.web_name}>
              <MagnifyingGlass aria-hidden="true" size={18} />
            </button>
          </li>)}
      </ul>
      {results.length > limit && <button type="button" onClick={() => setLimit(limit + 12)}>Show more players</button>}
    </> : <><p role="status">No players match these filters.</p>
      <button type="button" onClick={() => { setFilter(filters); setLimit(12); search.current.focus(); }}>Clear filters</button></>}
  </div>;
}
