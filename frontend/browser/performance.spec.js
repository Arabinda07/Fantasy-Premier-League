import { test, expect } from '@playwright/test';

// npm run build && npx playwright test --config playwright.performance.config.js
test('profile production research views', async ({ page, baseURL }) => {
  test.skip(!baseURL.endsWith(':4189'), 'Use the production preview configuration');
  await page.addInitScript(() => {
    // Preserve the browser's real resource timing clock and HTTP cache.
    Date.now = () => Date.parse('2026-12-29T09:00:00Z');
    const fetch = window.fetch.bind(window);
    window.fetch = (url, options) => url === '/api/deadlines'
      ? Promise.resolve(Response.json({ 18: '2026-12-30T11:00:00Z' })) : fetch(url, options);
    window.shifts = [];
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.shifts.push(e.value);
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const frame = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now())))));
  await page.goto('/#lineup');
  await page.locator('.xi-pick').first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => null));
  const ms = { lineup: Math.round(await frame()) };
  const initial = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource');
    const js = resources.filter(r => new URL(r.name).pathname.endsWith('.js'));
    return {
      jsDecodedBytes: js.reduce((n, r) => n + r.decodedBodySize, 0),
      loadedPlayers: resources.some(r => r.name.endsWith('/players_full.json')),
      jsTransferBytes: js.reduce((n, r) => n + r.transferSize, 0),
      totalTransferBytes: [...resources, ...performance.getEntriesByType('navigation')].reduce((n, r) => n + r.transferSize, 0),
    };
  });
  expect(initial.jsDecodedBytes).toBeGreaterThan(0);
  expect(initial.loadedPlayers).toBe(false);
  expect(initial.jsDecodedBytes).toBeLessThan(305000);
  async function measure(name, action, ready) {
    const start = await page.evaluate(() => performance.now());
    await action();
    await ready.waitFor();
    ms[name] = Math.round(await frame() - start);
  }
  for (const pass of ['cold', 'warm']) {
    await measure(pass + 'Fixtures', () => page.locator('#tab-fixtures').click(), page.locator('.heatmap-table button').first());
    await measure(pass + 'Forecaster', () => page.locator('#tab-math').click(), page.locator('.forecast-player').first());
  }
  await measure('filter', () => page.getByRole('searchbox').fill('Chelsea'), page.locator('.forecast-player').first().filter({ hasText: 'Chelsea' }));
  await page.getByRole('searchbox').clear();
  await measure('simulation', () => page.getByText('Simulate changes', { exact: true }).click(), page.locator('.forecast li p').filter({ hasText: 'Simulation' }).first());
  const diagnostics = await page.evaluate(() => {
    const requests = {};
    for (const r of performance.getEntriesByType('resource')) {
      const path = new URL(r.name).pathname;
      requests[path] = (requests[path] ?? 0) + 1;
    }
    return {
      repeated: Object.entries(requests).filter(([, n]) => n > 1),
      players: performance.getEntriesByType('resource').filter(r => r.name.endsWith('/players_full.json'))
        .map(r => ({ decoded: r.decodedBodySize, transferred: r.transferSize })),
      unexpectedShiftSum: window.shifts.reduce((a, b) => a + b, 0),
    };
  });
  console.log(JSON.stringify({ initial, ms, ...diagnostics }));
  expect(diagnostics.unexpectedShiftSum).toBeLessThan(0.1);
  expect(diagnostics.players).toHaveLength(1);
  expect(diagnostics.repeated.filter(([path]) => path.startsWith('/data/'))).toEqual([]);
});
