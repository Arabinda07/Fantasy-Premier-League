import { validateFormation } from './clientOptimizer.js';

export function currentLineup(data) {
  return { starters: data.actual_starters ?? data.starters ?? [], bench: data.actual_bench ?? data.bench ?? [] };
}

export function validPreview(lineup) {
  const { starters, bench } = lineup ?? {};
  if (!Array.isArray(starters) || !Array.isArray(bench) || bench.length !== 4) return false;
  const players = [...starters, ...bench];
  return players.every(p => p?.player_code != null && p.web_name && Number.isFinite(p.expected_points))
    && new Set(players.map(p => p.player_code)).size === 15
    && validateFormation(starters).isValid
    && Object.entries({ GK: 2, DEF: 5, MID: 5, FWD: 3 }).every(([pos, count]) =>
      players.filter(p => p.position === pos).length === count)
    && starters.filter(p => p.is_captain).length === 1
    && starters.filter(p => p.is_vice_captain).length === 1
    && !starters.some(p => p.is_captain && p.is_vice_captain)
    && !bench.some(p => p.is_captain || p.is_vice_captain);
}

export function proposedLineup(data, week) {
  const starters = data.recommended_starters;
  const bench = data.recommended_bench;
  if (!week || !validPreview({ starters, bench })) return null;

  // A saved XI may come from a different solve. Never attach a mismatched plan.
  const actual = currentLineup(data);
  const current = [...actual.starters, ...actual.bench];
  if (current.length !== 15 || current.some(p => p?.player_code == null)) return null;
  const proposed = [...starters, ...bench];
  const codes = players => new Set(players.map(p => p.player_code));
  const before = codes(current);
  const after = codes(proposed);
  const changes = (list, other) => list.filter(p => !other.has(p.player_code)).map(p => p.web_name).sort();
  const matches = (names, key) => names.length === week.moves.length &&
    week.moves.map(move => move[key]).sort().every((name, i) => name === names[i]);
  if (before.size !== 15
      || !matches(changes(current, after), 'out') || !matches(changes(proposed, before), 'in')) return null;
  return { starters, bench };
}

export function lineupPoints(starters, bench, chip) {
  if (starters.length !== 11 || starters.filter(p => p.is_captain).length !== 1) return null;
  const scoring = chip === 'bboost' ? [...starters, ...bench] : starters;
  if (chip === 'bboost' && bench.length !== 4) return null;
  return scoring.every(p => Number.isFinite(p.expected_points))
    ? scoring.reduce((sum, p) => sum + p.expected_points * (p.is_captain ? (chip === '3xc' ? 3 : 2) : 1), 0)
    : null;
}

export function setArmband(starters, code, role) {
  if (!starters.some(p => p.player_code === code)) return starters;
  const other = role === 'is_captain' ? 'is_vice_captain' : 'is_captain';
  const previous = starters.find(p => p[role]);
  const swap = starters.some(p => p.player_code === code && p[other]);
  return starters.map(p => ({
    ...p, [role]: p.player_code === code,
    [other]: swap ? p === previous : p[other],
  }));
}

export function benchSlot(bench, player) {
  return player.position === 'GK' ? 'GK' : bench.filter(p => p.position !== 'GK').indexOf(player) + 1;
}

export function deadlineInIndia(time, season) {
  const date = new Date(time);
  const year = Number(season?.slice(0, 4));
  if (!time || !(date >= Date.UTC(year, 6) && date < Date.UTC(year + 1, 6))) return null;
  return date.toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
  }) + ' IST';
}
