import { readFileSync } from 'node:fs';
import { test, expect, gw } from './fixture.js';

test('normal motion gives the dialog a short exit and restores focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#lineup');
  const open = page.locator('.masthead .team-settings');
  await open.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.evaluate(el => {
    window.transitions = [];
    el.addEventListener('animationstart', e => window.transitions.push(e.animationName));
  });
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(open).toBeFocused();
  expect(await page.evaluate(() => window.transitions)).toContain('wire-dismiss');
  await open.press('Enter');
  await expect(dialog).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(open).toBeFocused();
});

test('keyboard tabs and player preview restore focus with reduced motion', async ({ page }) => {
  await page.goto('/#lineup');
  const tab = page.getByRole('tab', { name: 'Lineup' });
  await tab.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Planner' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tab).toBeFocused();
  await expect(tab).toHaveCSS('transition-duration', '0s');
  const pick = page.locator('.xi-pick').first();
  await pick.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('animation-name', 'none');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(pick).toBeFocused();
});

test('mobile menu returns focus on Escape and after settings close', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#lineup');
  const menu = page.getByRole('button', { name: 'Main menu' });
  await menu.press('Enter');
  await expect(page.locator('#main-menu').getByRole('button', { name: 'Past seasons' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.press('Space');
  const settings = page.locator('#main-menu button').last();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await settings.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('swap feedback, cancellation and captain exchange', async ({ page }) => {
  await page.goto('/#lineup');
  await page.getByRole('button', { name: 'Edit lineup' }).press('Enter');
  const swap = page.getByRole('button', { name: 'Try swaps' });
  await swap.press('Enter');
  const keeper = page.locator('.xi-row .xi-pick').first();
  await keeper.press('Enter');
  await expect(keeper).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(keeper).toHaveAttribute('aria-pressed', 'false');
  await keeper.press('Enter');
  await page.locator('.xi-bench .xi-pick').filter({ hasText: 'GK' }).press('Enter');
  await expect(page.locator('.swap-help')).toContainText('replaces');
  await expect(page.getByRole('button', { name: 'Done swapping' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(swap).toBeFocused();
  const captain = page.locator('.armband select').first();
  const vice = page.locator('.armband select').last();
  const former = await captain.inputValue();
  await captain.selectOption(await vice.inputValue());
  await expect(vice).toHaveValue(former);
  await expect(page.locator('[aria-labelledby="armbands-title"] [role=status]')).toContainText(await captain.locator(':checked').innerText());
});

test('the mobile XI and six forecast rows fit above navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#lineup');
  const nav = page.locator('.mobile-links');
  const picks = page.locator('.xi-formation .xi-pick');
  await expect(picks).toHaveCount(11);
  await page.evaluate(() => document.fonts.ready);
  const top = (await nav.boundingBox()).y;
  expect((await picks.first().boundingBox()).y).toBeLessThan(300);
  const forwards = await picks.last().boundingBox();
  expect(forwards.y + forwards.height).toBeLessThan(top);
  await expect(page.locator('#edit-xi')).toBeHidden();
  await nav.getByText('Research').click();
  await page.locator('.research-links').getByText('Forecasts').click();
  const sixth = page.locator('.forecast li button').nth(5);
  await expect(sixth).toBeVisible();
  const result = await sixth.boundingBox();
  expect(result.y + result.height).toBeLessThan(top);
  await sixth.click();
  await expect(page.getByRole('dialog')).toContainText('Points per £1m');
  await page.keyboard.press('Escape');
  await expect(sixth).toBeFocused();
});

test('the headline applies a hit once and follows the selected team and chip', async ({ page }) => {
  const data = JSON.parse(readFileSync(new URL(`../public/data/live_matchday_gw${gw}.json`, import.meta.url)));
  // Exercise a four-point hit even when this week's published plan has none.
  for (const plan of [data.multi_horizon_plan, data.multi_horizon_roadmap]) {
    Object.assign(plan[0], { hits_taken: 1, net_xp: 59.3 });
  }
  const xi = data.recommended_starters;
  const triple = xi.reduce((sum, p) => sum + p.expected_points, 0)
    + 2 * xi.find(p => p.is_captain).expected_points - 4;
  await page.route(`**/live_matchday_gw${gw}.json*`, route => route.fulfill({ json: data }));
  await page.goto('/#lineup');
  const headline = page.locator('#xi-title');
  await expect(headline).toContainText('59.3');
  await page.getByRole('radio', { name: 'Current XI' }).click();
  await expect(headline).toContainText('Current XI');
  await expect(page.locator('.plan-facts')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Proposed XI' }).click();
  await page.getByRole('button', { name: 'Edit lineup' }).click();
  await page.getByRole('combobox', { name: 'Chip', exact: true }).selectOption('3xc');
  await expect(page.locator('.briefing header')).toContainText('Simulation');
  await expect(headline).toContainText(triple.toFixed(1));
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(headline).toContainText('59.3');
});

test('Fixtures keeps the selected week in view and explains the average on demand', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#fixtures');
  const help = page.locator('.fixture-guide summary');
  const rule = page.getByText(/Both games count in a double/);
  await expect(help).toBeVisible();
  await expect(rule).toBeHidden();
  await help.press('Enter');
  await expect(rule).toBeVisible();
  await help.press('Enter');
  await page.getByRole('radio', { name: 'All 38' }).click();
  const table = page.getByRole('table', { name: 'Fixture difficulty' });
  const selected = table.locator('th[aria-current]');
  await expect(selected).toHaveText('GW' + gw);
  const team = await table.locator('th').first().boundingBox();
  const week = await selected.boundingBox();
  expect(week.x).toBeGreaterThanOrEqual(team.x + team.width - 1);
  expect(week.x + week.width).toBeLessThanOrEqual(390);
  await expect(table.getByRole('columnheader')).toHaveCount(39);
  await page.getByRole('radio', { name: '3 GWs' }).click();
  await expect(table.getByRole('columnheader')).toHaveCount(1 + Math.min(3, 39 - gw));
});
