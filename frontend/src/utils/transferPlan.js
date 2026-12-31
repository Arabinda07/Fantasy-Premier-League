export function hasWeekForecasts(players, gw) {
  return Array.isArray(players) && players.length > 0 && players.every(p => p?.gw === gw);
}

// A published net_xp already includes hits. Only compare with a hold
// projection computed on the same basis by the same solver.
export function transferPlan(data) {
  const rows = [data.multi_horizon_roadmap, data.multi_horizon_plan, data.transfer_roadmap]
    .find(list => Array.isArray(list) && list.length);
  if (!rows || data.participated === false || data.is_completed) return [];

  let bank = data.manager_profile?.bank;
  let ft = data.manager_profile?.free_transfers;
  const plan = [];
  for (const row of rows) {
    const incoming = row?.transfers_in;
    const outgoing = row?.transfers_out;
    const names = list => Array.isArray(list) && list.every(name => typeof name === 'string' && name.trim());
    if (row?.gw !== data.gameweek + plan.length || !names(incoming) || !names(outgoing)
        || incoming.length !== outgoing.length) break;
    const moves = incoming.map((name, index) => ({ in: name, out: outgoing[index] }));
    const unlimited = ['wildcard', 'freehit'].includes(row.chip ?? (plan.length ? null : data.manager_profile?.active_chip));
    const available = row.ft_available ?? ft;
    const before = Number.isInteger(available) && available >= 0 && available <= 5 ? available : null;
    const after = before == null || unlimited ? before : Math.max(0, before - moves.length);
    const hits = row.hits_taken ?? (unlimited ? 0 : before == null ? null : Math.max(0, moves.length - before));
    const bankAfter = row.bank ?? (moves.length ? null : bank);
    const hold = row.hold_xp;
    const gain = Number.isFinite(row.net_xp) && Number.isFinite(hold)
      ? Math.round((row.net_xp - hold) * 10) / 10 : null;
    ft = after == null || unlimited ? after : Math.min(5, after + 1);
    plan.push({
      ...row, moves, before, after, next: ft, gain,
      hit: Number.isInteger(hits) && hits >= 0 ? hits * 4 : null,
      bankBefore: bank, bank: bankAfter,
      cost: Number.isFinite(bank) && Number.isFinite(bankAfter) ? Math.round((bank - bankAfter) * 10) / 10 : null,
    });
    bank = unlimited && (row.chip ?? data.manager_profile?.active_chip) === 'freehit' ? bank : bankAfter;
  }
  return plan;
}

export function reviewKey(data) {
  const entry = data.manager_profile?.entry_id;
  return entry && data.season && data.gameweek
    ? `fpl_review_${data.synced ? 'team' : 'demo'}_${entry}_${data.season}_${data.gameweek}` : null;
}
