/**
 * Loader and optimizer worker regression tests: shared requests, retry after
 * failure, cancellation and stale responses.
 *
 * Run with: node frontend/src/utils/dataDelivery.test.js
 */
import assert from 'node:assert';
import fs from 'node:fs';

import { getLatestMatchdayData, getMatchdayData, loadJson } from './loadLatestMatchday.js';
import { optimize } from './optimizer.js';

const json = body => new Response(JSON.stringify(body));
let calls = [];
let respond;
globalThis.fetch = async url => {
  calls.push(url);
  return respond(url);
};

// Loader: concurrent callers share one request and later callers reuse it.
respond = () => json([1]);
const [first, second] = await Promise.all([loadJson('shared'), loadJson('shared')]);
assert.strictEqual(first, second);
await loadJson('shared');
assert.deepStrictEqual(calls, ['/data/shared.json']);

// Loader: every kind of failure is retried, never cached.
const failures = {
  offline: () => { throw new TypeError('Failed to fetch'); },
  missing: () => new Response('', { status: 404 }),
  // The SPA rewrite answers a missing file with index.html and status 200.
  rewritten: () => new Response('<!doctype html>'),
};
for (const [name, fail] of Object.entries(failures)) {
  respond = fail;
  await assert.rejects(loadJson(name));
  respond = () => json({ name });
  assert.deepStrictEqual(await loadJson(name), { name });
}

// Loader: a bad index and a failed snapshot both recover on retry.
respond = () => json({ availableGameweeks: [], latestGameweek: null });
await assert.rejects(getLatestMatchdayData(), /No gameweeks/);
respond = url => (url.includes('index')
  ? json({ availableGameweeks: [2, 10], latestGameweek: 10 })
  : new Response('', { status: 500 }));
await assert.rejects(getLatestMatchdayData(), /500/);
respond = () => json({ gameweek: 10 });
assert.deepStrictEqual(await getLatestMatchdayData(), {
  availableGameweeks: [2, 10], gameweek: 10, data: { gameweek: 10 },
});
calls = [];
await getMatchdayData(10);
assert.deepStrictEqual(calls, []);
console.log('  ✅ Loader shares, caches and retries requests.');

// Optimizer client: one worker per request, always terminated.
const workers = [];
globalThis.Worker = class {
  constructor() { workers.push(this); }
  postMessage(request) { this.request = request; }
  terminate() { this.terminated = true; }
};
const start = (id, signal = new AbortController().signal) => {
  const result = optimize({ id }, signal);
  return { result, worker: workers.at(-1) };
};

const solved = start(1);
solved.worker.onmessage({ data: { id: 99, payload: 'stale' } });
assert.ok(!solved.worker.terminated, 'A stale response must not settle the request');
solved.worker.onmessage({ data: { id: 1, payload: 'fresh' } });
assert.strictEqual(await solved.result, 'fresh');
assert.ok(solved.worker.terminated);

const controller = new AbortController();
const cancelled = start(2, controller.signal);
const replacement = start(3);
controller.abort();
cancelled.worker.onmessage({ data: { id: 2, payload: 'late' } });
await assert.rejects(cancelled.result, { name: 'AbortError' });
assert.ok(cancelled.worker.terminated);
assert.ok(!replacement.worker.terminated, 'Cancelling one request must not stop the next');
replacement.worker.onmessage({ data: { id: 3, payload: 'next' } });
assert.strictEqual(await replacement.result, 'next');

const failed = start(4);
failed.worker.onmessage({ data: { id: 4, error: 'No data' } });
await assert.rejects(failed.result, /No data/);
assert.ok(failed.worker.terminated);

const crashed = start(5);
crashed.worker.onerror();
await assert.rejects(crashed.result, /Unable to load your squad/);
assert.ok(crashed.worker.terminated);

const count = workers.length;
await assert.rejects(optimize({ id: 6 }, AbortSignal.abort()), { name: 'AbortError' });
assert.strictEqual(workers.length, count, 'A cancelled request must not start a worker');
console.log('  ✅ Optimizer client cancels, ignores stale replies and cleans up.');

// Worker: missing forecasts are reported, then the shared player snapshot works.
const players = JSON.parse(fs.readFileSync(new URL('../../public/data/players_full.json', import.meta.url)));
const replies = [];
globalThis.self = { postMessage: message => replies.push(message) };
await import('./optimizer.worker.js');
const squad = [['GK', 2], ['DEF', 5], ['MID', 5], ['FWD', 3]].flatMap(([position, size]) =>
  players.filter(p => p.position === position && p.element_id).slice(0, size).map(p => p.element_id));
const data = {
  id: 7,
  sync: { success: true, gameweek: 11, manager_profile: { squad_elements: squad } },
  strategy: 'pure_xp',
  fixtures: [],
};
await self.onmessage({ data });
assert.deepStrictEqual(Object.keys(replies[0]), ['id', 'error']);
await self.onmessage({ data: { ...data, players } });
assert.strictEqual(replies[1].id, 7);
assert.strictEqual(replies[1].error, undefined);
assert.strictEqual(replies[1].payload.starters.length, 11);
assert.deepStrictEqual(calls, [], 'The worker must not fetch a second player snapshot');
console.log('  ✅ Worker uses the shared player snapshot and recovers.');
