/**
 * Mock & Contract Test for Vercel Serverless Sync Endpoint
 * 
 * Verifies CORS headers, OPTIONS preflight, error handling (400, 404, 503),
 * and handler response contracts without needing active network access.
 * 
 * Run with: node tests/test_api_sync.js
 */

import assert from 'node:assert';
import syncHandler from '../api/sync.js';

console.log('🧪 Starting Serverless API Contract Test Suite...\n');

// Mock response creator
function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

// ---------------------------------------------------------------------------
// Test 1: OPTIONS Preflight Handling & CORS Headers
// ---------------------------------------------------------------------------
console.log('▶ Test 1: CORS & OPTIONS Preflight');
const reqOptions = { method: 'OPTIONS', query: {}, url: '/api/sync' };
const resOptions = createMockRes();

await syncHandler(reqOptions, resOptions);
assert.strictEqual(resOptions.statusCode, 200);
assert.strictEqual(resOptions.headers['access-control-allow-origin'], '*');
assert.ok(resOptions.headers['access-control-allow-methods'].includes('GET'));
console.log('  ✔ OPTIONS preflight returns 200 with Access-Control-Allow-Origin: *\n');

// ---------------------------------------------------------------------------
// Test 2: Invalid Entry ID Validation (400 Bad Request)
// ---------------------------------------------------------------------------
console.log('▶ Test 2: Invalid Entry ID Validation (400)');
const reqInvalid = { method: 'GET', query: { entry_id: 'not_a_number' }, url: '/api/sync?entry_id=abc' };
const resInvalid = createMockRes();

await syncHandler(reqInvalid, resInvalid);
assert.strictEqual(resInvalid.statusCode, 400);
assert.strictEqual(resInvalid.body.success, false);
assert.strictEqual(resInvalid.body.error, 'INVALID_ENTRY_ID');
console.log('  ✔ Invalid entry ID triggers 400 Bad Request response.\n');

// ---------------------------------------------------------------------------
// Rejected requests must never reach FPL.
assert.equal(resOptions.headers['access-control-allow-credentials'], undefined);
for (const method of ['POST', 'DELETE', 'PUT', 'PATCH', 'HEAD']) {
  const res = createMockRes();
  await syncHandler({ method }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, 'GET, OPTIONS');
}
for (const entry_id of ['', '0', '-3', '12abc', ' 4', '3.1', '1e3', ['1'], '9007199254740992']) {
  const res = createMockRes();
  await syncHandler({ method: 'GET', query: { entry_id } }, res);
  assert.equal(res.statusCode, 400);
}

const request = { method: 'GET', query: { entry_id: '42' } };
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async url => Response.json(url.endsWith('/transfers/') ? [] : { current_event: 1, picks: [] });
  const res = createMockRes();
  await syncHandler(request, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['cache-control'], 'public, s-maxage=60, stale-while-revalidate=120');
  assert.equal(res.headers['access-control-allow-credentials'], undefined);
  for (const status of [404, 503, 500]) {
    globalThis.fetch = async () => new Response(null, { status });
    const failure = createMockRes();
    await syncHandler(request, failure);
    assert.equal(failure.statusCode, status);
    assert.ok(!failure.body.message.includes('FPL_HTTP_500'));
    assert.equal(failure.headers['cache-control'], undefined);
  }
} finally {
  globalThis.fetch = originalFetch;
}

console.log('================================================================');
console.log('🎉 ALL SERVERLESS API CONTRACT TESTS PASSED CLEANLY.');
console.log('================================================================\n');
