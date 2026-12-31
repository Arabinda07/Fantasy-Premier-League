import assert from 'node:assert/strict';
import { benchSlot, deadlineInIndia, lineupPoints, proposedLineup, setArmband, validPreview } from './lineup.js';

const squad = 'GK DEF DEF DEF MID MID MID MID FWD FWD FWD GK DEF DEF MID'.split(' ')
  .map((position, i) => ({ position, web_name: 'P' + i, player_code: i + 1,
    expected_points: 2, is_captain: i === 10, is_vice_captain: i === 0 }));
const starters = squad.slice(0, 11);
const bench = squad.slice(11);
const next = starters.with(10, { ...starters[10], web_name: 'New', player_code: 16, expected_points: 5 });
const data = { starters, bench, actual_starters: starters, actual_bench: bench,
  recommended_starters: next, recommended_bench: bench };
const original = structuredClone(data);
const week = { moves: [{ out: 'P10', in: 'New' }] };
assert.deepEqual(proposedLineup(data, week), { starters: next, bench });
assert.equal(proposedLineup(data, { moves: [] }), null);
assert.equal(proposedLineup({ ...data, recommended_bench: bench.with(1, bench[0]) }, week), null);
assert.equal(lineupPoints(next, bench), 30);
assert.equal(lineupPoints(next, bench, '3xc'), 35);
assert.equal(lineupPoints(next, bench, 'bboost'), 38);
assert.equal(lineupPoints(next, [], 'bboost'), null);
assert.equal(lineupPoints(next.with(1, { ...next[1], expected_points: null }), bench), null);
assert.equal(lineupPoints(next.with(1, { ...next[1], is_captain: true }), bench), null);
assert.deepEqual(bench.map(p => benchSlot(bench, p)), ['GK', 1, 2, 3]);
for (const [role, code] of [['is_captain', 1], ['is_vice_captain', 16]]) {
  const changed = setArmband(next, code, role);
  assert.deepEqual(changed.filter(p => p.is_captain).map(p => p.player_code), [1]);
  assert.deepEqual(changed.filter(p => p.is_vice_captain).map(p => p.player_code), [16]);
}
assert.deepEqual(data, original);
assert.match(deadlineInIndia('2026-12-31T20:30:00Z', '2026-27'), /1 Jan.*2:00\s*am IST/i);
assert.equal(deadlineInIndia('2025-12-31T12:00:00Z', '2026-27'), null);
assert.equal(deadlineInIndia('invalid', '2026-27'), null);

// The generic starters may already contain a solver suggestion.
assert.deepEqual(proposedLineup({ ...data, starters: next }, week), { starters: next, bench });
assert.equal(proposedLineup({ ...data, actual_bench: [], bench: undefined }, week), null);
assert.equal(proposedLineup({ ...data, recommended_starters: next.with(0, null) }, week), null);
assert.equal(proposedLineup({ ...data, recommended_bench: bench.with(0, { ...bench[0], position: 'DEF' }) }, week), null);
assert.equal(proposedLineup({ ...data, recommended_starters: next.with(0, { ...next[0], is_captain: true }) }, week), null);
assert.deepEqual(setArmband(next, 999, 'is_captain'), next);
assert.equal(validPreview({ starters: next.with(10, { ...next[10], is_vice_captain: true }), bench }), false);
assert.equal(validPreview({ starters: next.with(1, { ...next[1], expected_points: null }), bench }), false);
console.log('Lineup, captaincy, bench, scoring and deadline checks passed.');
