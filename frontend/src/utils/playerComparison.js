import { fplPriceInMillions } from '../constants/copyTokens.js';

const single = matches => matches.length === 1 ? matches[0] : null;
const code = player => {
  const id = player?.player_code;
  return (typeof id === 'number' || typeof id === 'string') && /^[1-9]\d*$/.test(id) ? String(id) : '';
};
const normalise = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function linkedPlayer(players, name) {
  const match = single(players.filter(p => typeof p?.web_name === 'string'
    && p.web_name.toLowerCase() === name.toLowerCase()));
  return match && uniquePlayers(players).includes(match) ? match : null;
}

function uniquePlayers(allPlayers) {
  const byCode = new Map();
  for (const p of allPlayers) {
    const id = code(p);
    if (id) byCode.set(id, byCode.has(id) ? null : p);
  }
  return [...byCode.values()].filter(p => typeof p?.web_name === 'string' && p.web_name.trim()
    && ['GK', 'DEF', 'MID', 'FWD'].includes(p.position));
}

export function playerMarket(allPlayers, squadPlayers) {
  // Count names before excluding unusable forecasts so ambiguity survives filtering.
  const nameCounts = new Map();
  for (const p of allPlayers) nameCounts.set(p?.web_name, (nameCounts.get(p?.web_name) ?? 0) + 1);
  return uniquePlayers(allPlayers).map(player => {
    const owned = squadPlayers.filter(p => code(p) === code(player));
    const member = single(owned);
    const sale = fplPriceInMillions(member?.selling_price);
    const price = fplPriceInMillions(player.now_cost ?? player.cost);
    return {
      player, code: code(player), price, owned: owned.length > 0,
      uniqueName: nameCounts.get(player.web_name) === 1,
      canSell: member?.position === player.position && member.web_name === player.web_name,
      sellingPrice: sale ?? fplPriceInMillions(member?.cost ?? member?.now_cost) ?? price,
      estimated: sale == null,
      points: Number.isFinite(player.expected_points) ? player.expected_points : null,
    };
  });
}

export function comparePlayers(market, squad, pair, inCode, outCode) {
  const named = (p, name) => p?.web_name === name;
  const plannedOut = pair && single(squad.filter(p => named(p, pair.outName)));
  const incoming = market.find(p => pair ? p.uniqueName && named(p.player, pair.inName) : p.code === inCode);
  if (!incoming || incoming.owned) return null;
  const options = market.filter(p => p.canSell && p.player.position === incoming.player.position);
  if (pair && !options.some(p => p.code === code(plannedOut))) return null;
  const outgoing = options.find(p => p.code === (outCode ?? code(plannedOut)));
  const points = incoming.points != null && outgoing?.points != null
    ? Math.round((incoming.points - outgoing.points) * 10) / 10 : null;
  const cost = incoming.price != null && outgoing?.sellingPrice != null
    ? Math.round((incoming.price - outgoing.sellingPrice) * 10) / 10 : null;
  return { incoming, options, outgoing, points, cost };
}

export function searchPlayers(market, { query, position, maxPrice, sort }) {
  const term = normalise(query.trim());
  const key = sort === 'points' ? 'points' : 'price';
  return market.filter(({ player, price }) =>
    (!position || player.position === position)
    && (!maxPrice || (price != null && price <= Number(maxPrice)))
    && normalise(player.web_name + ' ' + (player.team ?? '')).includes(term)
  ).sort((a, b) => {
    if (a[key] == null || b[key] == null) return Number(a[key] == null) - Number(b[key] == null);
    return sort === 'cheapest' ? a[key] - b[key] : b[key] - a[key];
  });
}
