import { readFileSync } from 'node:fs';
import { test, expect, gw } from './fixture.js';

const data = name => JSON.parse(readFileSync(new URL('../public/data/' + name + '.json', import.meta.url)));
const players = data('players_full');
const week = data('live_matchday_gw' + gw);
const picks = [...week.actual_starters, ...week.actual_bench].map((p, i) => ({
  element: players.find(q => q.player_code === p.player_code).element_id, position: i + 1,
  is_captain: p.is_captain, is_vice_captain: p.is_vice_captain,
}));

async function mockSync(page) {
  await page.route('**/api/sync?*', route => {
    const entry = Number(new URL(route.request().url()).searchParams.get('entry_id'));
    return route.fulfill({ json: entry === 404 ? { success: false, error: 'ENTRY_NOT_FOUND' } : {
      success: true, gameweek: gw, manager_profile: {
        entry_id: entry, manager_name: 'Local manager ' + entry, team_name: 'VeryLongUnbrokenTeamName'.repeat(5),
        squad_picks: picks, bank: entry === 42 ? null : 1.2, free_transfers: 5,
      },
    } });
  });
}

test('invalid ID and failed sync preserve input, squad and plan, new manager gets a clean view', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      postMessage(...args) {
        const start = performance.now();
        this.addEventListener('message', () => { window.workerMs = performance.now() - start; }, { once: true });
        super.postMessage(...args);
      }
    };
  });
  await mockSync(page);
  await page.goto('/#lineup');
  const open = page.locator('.masthead .team-settings');
  const dialog = page.getByRole('dialog');
  const entry = dialog.getByLabel('FPL Team ID');
  const submit = dialog.getByRole('button', { name: 'Sync team' });
  await open.click();
  await entry.fill('abs');
  await submit.click();
  await expect(entry).toHaveValue('abs');
  await expect(entry).toBeFocused();
  await entry.fill('41');
  await dialog.getByLabel(/Mini-league ID/).fill('111');
  const start = Date.now();
  await submit.click();
  await expect(dialog.getByText('Squad refreshed.')).toBeVisible();
  console.log('Local sync, ms', Date.now() - start, 'worker round trip, ms', await page.evaluate(() => window.workerMs));
  await dialog.getByText('Close').click();
  await expect(page.locator('.squad-source')).toContainText('Local manager 41');
  const before = await page.locator('.briefing').textContent();
  await open.click();
  await entry.fill('404');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('Team not found');
  await expect(entry).toHaveValue('404');
  await expect(page.locator('.briefing')).toHaveText(before);
  await expect(page.locator('.squad-source')).toContainText('Local manager 41');
  await entry.fill('42');
  await submit.click();
  await expect(dialog.getByText('Squad refreshed.')).toBeVisible();
  await expect(dialog).toContainText('Bank —');
  await expect(dialog).not.toContainText('Local manager 41');
  await expect(dialog.getByLabel(/Mini-league ID/)).toHaveValue('');
  await expect(page.locator('.squad-source')).toContainText('Local manager 42');
  await page.setViewportSize({ width: 360, height: 420 });
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByText('Close').click();
  await page.reload();
  await expect(page.locator('.squad-source')).toContainText('Local manager 42');
});

test('retry on missing live standings requests fresh manager data', async ({ page }) => {
  let playerRequests = 0;
  page.context().on('request', request => {
    if (request.url().endsWith('/players_full.json')) playerRequests++;
  });
  await page.addInitScript(() => localStorage.setItem('fpl_synced_entry_id', '41'));
  let calls = 0;
  await page.route('**/api/sync?*', route => {
    calls++;
    return route.fulfill({ json: {
      success: true, gameweek: gw, manager_profile: {
        entry_id: 41, manager_name: 'Local manager', squad_picks: picks, league_id: 11,
      },
    } });
  });
  await page.goto('/#rivals');
  await expect(page.getByText(/No rival squads available/)).toBeVisible();
  const before = calls;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.poll(() => calls).toBeGreaterThan(before);
  await expect(page.getByText(/No rival squads available/)).toBeVisible();
  expect(playerRequests).toBe(1);
});

test('closed connected weeks are read-only while demo allows replay', async ({ page }) => {
  await mockSync(page);
  await page.route('**/api/deadlines', route => route.fulfill({ json: { [gw]: '2026-12-28T11:00:00Z' } }));
  await page.goto('/#lineup');
  await expect(page.getByText(/Demo replay/).first()).toBeVisible();
  await page.locator('.masthead .team-settings').click();
  await page.getByLabel('FPL Team ID').fill('41');
  await page.locator('dialog [type=submit]').click();
  await expect(page.getByText('Squad refreshed.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Deadline passed' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try swaps' })).toHaveCount(0);
});

test('interrupted request can be retried and storage denial leaves the demo usable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await page.route('**/live_matchday_gw' + gw + '.json', route => route.abort(), { times: 1 });
  await page.goto('/#lineup');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText(/Demo squad/).first()).toBeVisible();
  await page.getByRole('button', { name: /Review checklist/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('Rivals follows selection and resets the full comparison', async ({ page }) => {
  await page.goto('/#rivals');
  const table = page.locator('.league-table');
  const picks = page.locator('.duel button');
  await table.getByRole('button', { name: /Abhirup Chakraborty/ }).click();
  const title = page.locator('.league h1');
  await expect(title).toBeFocused();
  await expect(title).toHaveText('185 pts behind vs Abhirup Chakraborty');
  await expect(page.getByText('Both captained Haaland')).toHaveCount(1);
  await expect(picks).toHaveCount(6);
  await page.getByRole('button', { name: 'Show all unique picks' }).click();
  await expect(picks).toHaveCount(18);
  await table.getByRole('button', { name: /Avirup Chakraborty/ }).click();
  await expect(title).toHaveText('207 pts behind vs Avirup Chakraborty');
  await expect(picks).toHaveCount(6);
  await expect(page.locator('.duel')).toContainText('Captain João Pedro');
});
