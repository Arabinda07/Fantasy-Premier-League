import assert from 'node:assert/strict';
import config from '../../vite.config.js';

const api = config.plugins.find(plugin => plugin.name === 'api-dev-server');
const originalFetch = globalThis.fetch;
const deadline = '2026-12-31T12:00:00Z';

try {
  for (const configure of [api.configureServer, api.configurePreviewServer]) {
    let route;
    configure({ middlewares: { use(handler) { route = handler; } } });
    async function request(method = 'GET') {
      const headers = new Headers();
      const res = {
        setHeader: (key, value) => headers.set(key, value),
        end(body) { this.body = JSON.parse(body); },
      };
      await route({ method, url: '/api/deadlines' }, res, assert.fail);
      assert.equal(headers.get('content-type'), 'application/json');
      return [res.statusCode, res.body, headers.get('cache-control')];
    }

    let upstream;
    globalThis.fetch = async url => {
      upstream = url;
      return Response.json({ events: [
        { id: 18, deadline_time: deadline, name: 'Gameweek 18' },
        { id: 19, deadline_time: 'invalid' },
        { id: 20, deadline_time: 1 },
        { id: 0, deadline_time: deadline },
        { id: 39, deadline_time: deadline },
        null,
      ] });
    };
    assert.deepEqual(await request('POST'), [405, {}, null]);
    assert.equal(upstream, undefined);
    assert.deepEqual(await request(), [200, { 18: deadline }, 'public, max-age=300, s-maxage=900']);
    assert.equal(upstream, 'https://fantasy.premierleague.com/api/bootstrap-static/');

    for (const response of [Response.json({ events: [] }), Response.json({}), new Response('', { status: 503 })]) {
      globalThis.fetch = async () => response;
      assert.deepEqual(await request(), [503, {}, null]);
    }
  }
} finally {
  globalThis.fetch = originalFetch;
}
