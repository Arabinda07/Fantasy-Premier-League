import assert from 'node:assert/strict';
import { transferPlan, reviewKey } from './transferPlan.js';
import { generateMultiGwRoadmap } from './clientOptimizer.js';
import handler, { calculateFreeTransfers } from '../../../api/sync.js';

const profile = { entry_id: 7, bank: 1.7, free_transfers: 1 };
const base = { season: '2026-27', gameweek: 18, manager_profile: profile, synced: true };
const first = { gw: 18, transfers_in: ['A', 'B'], transfers_out: ['C', 'D'], bank: 1, hits_taken: 1, net_xp: 59.2637 };
const second = { gw: 19, transfers_in: ['E'], transfers_out: ['F'], bank: 0.8, net_xp: 48, hold_xp: 50 };
const roll = { gw: 20, transfers_in: [], transfers_out: [] };
const plan = transferPlan({ ...base, multi_horizon_roadmap: [first, second, roll] });
assert.deepEqual(plan[0].moves, [{ in: 'A', out: 'C' }, { in: 'B', out: 'D' }]);
assert.equal(plan[0].cost, 0.7);
assert.equal(plan[0].gain, null);
assert.equal(plan[0].net_xp, 59.2637);
assert.deepEqual(plan.map(w => [w.before, w.after, w.next, w.hit, w.bank]), [
  [1, 0, 1, 4, 1], [1, 0, 1, 0, 0.8], [1, 1, 2, 0, 0.8],
]);
assert.equal(plan[1].gain, -2);
assert.equal(profile.free_transfers, 1);
assert.deepEqual(transferPlan(base), []);
assert.deepEqual(transferPlan({ ...base, multi_horizon_roadmap: [second] }), []);
assert.deepEqual(transferPlan({ ...base, multi_horizon_roadmap: [{ ...first, transfers_in: [] }] }), []);
const single = (ft, row) => transferPlan({ ...base, manager_profile: { ...profile, free_transfers: ft },
  multi_horizon_plan: [{ ...row, gw: 18 }] })[0];
assert.equal(single(5, roll).next, 5);
assert.equal(single(0, second).hit, 4);
assert.equal(single(1, { ...second, net_xp: 49.99 }).gain.toFixed(1), '0.0');
assert.equal(single(2, { ...second, chip: 'wildcard' }).after, 2);
assert.equal(single(1, { ...second, bank: 0 }).bank, 0);
for (const change of [{ gameweek: 17 }, { season: '2025-26' }, { synced: false }, { manager_profile: { entry_id: 8 } }]) {
  assert.notEqual(reviewKey(base), reviewKey({ ...base, ...change }));
}

const squad = ['GK','GK','DEF','DEF','DEF','DEF','DEF','MID','MID','MID','MID','MID','FWD','FWD','FWD']
  .map((position, player_code) => ({ position, player_code, expected_points: 3, web_name: 'P' + player_code }));
const replacement = i => ({ player_out: squad[i], player_in: { ...squad[i], player_code: 100 + i, expected_points: 8, web_name: 'New' + i } });
const analysis = { transfers: [{ ...replacement(2), remaining_bank: 1 }], pairwise_transfers: [
  { moves: [replacement(2), replacement(7)], remaining_bank: 0.3 },
] };
const [best] = generateMultiGwRoadmap(squad, { ...profile, free_transfers: 2 }, 18, analysis, 'pure_xp');
assert.deepEqual(best.transfers_in, ['New2', 'New7']);
assert.equal(best.bank, 0.3);
assert.ok(best.net_xp > best.hold_xp);
assert.equal(calculateFreeTransfers([], 18), 5);

const original = globalThis.fetch;
try {
  const previous = { picks: [{ element: 7 }], entry_history: { event: 17, bank: 0 } };
  globalThis.fetch = async url => {
    if (url.includes('/standings/')) return Response.json({ standings: {
      results: Array.from({ length: 10 }, (_, i) => ({ entry: i + 1, rank: i + 1, total: 100 - i })),
    } });
    if (url.endsWith('/event/18/picks/')) return new Response('', { status: 404 });
    if (url.endsWith('/event/17/picks/')) return Response.json(previous);
    if (url.endsWith('/transfers/')) return Response.json([]);
    return Response.json({ current_event: 17 });
  };
  let payload;
  const sync = () => handler({ method: 'GET', query: { entry_id: '7', gw: '18', league_id: '3' } }, {
    setHeader() {}, status(code) { assert.equal(code, 200); return this; }, json(data) { payload = data; },
  });
  await sync();
  assert.equal(payload.gameweek, 18);
  assert.equal(payload.source_gameweek, 17);
  assert.equal(payload.manager_profile.bank, 0);
  assert.equal(payload.rivals.length, 5);
  assert.ok(payload.rivals.some(r => r.entry_id === 6));
  assert.ok(!payload.rivals.some(r => r.entry_id === 7));
  delete previous.entry_history.bank;
  await sync();
  const missingBank = payload.manager_profile.bank;
  previous.active_chip = 'freehit';
  await sync();
  assert.deepEqual([missingBank, payload.manager_profile.squad_picks], [null, []]);
} finally {
  globalThis.fetch = original;
}
console.log('Transfer plans, review scope and sync weeks passed.');
