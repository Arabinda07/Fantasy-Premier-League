import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

export { expect };
export const { latestGameweek: gw } = JSON.parse(readFileSync(new URL('../public/data/matchday_index.json', import.meta.url)));
export const test = base.extend({
  firstVisit: [false, { option: true }],
  page: async ({ page, firstVisit }, runTest) => {
    await page.clock.setFixedTime(new Date('2026-12-29T09:00:00Z'));
    if (!firstVisit) await page.addInitScript(() => localStorage.setItem('fpl_has_onboarded', 'true'));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname !== '127.0.0.1') return route.abort();
      if (url.pathname === '/api/deadlines') return route.fulfill({ json: { [gw]: '2026-12-30T11:00:00Z' } });
      if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { success: false } });
      return route.continue();
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && !message.text().includes('net::ERR_FAILED')) errors.push(message.text());
    });
    await runTest(page);
    expect(errors).toEqual([]);
  },
});
