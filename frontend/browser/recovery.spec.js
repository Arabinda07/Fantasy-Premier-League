import { test, expect, gw } from './fixture.js';

test('Vault opens even when the matchday index fails', async ({ page }) => {
  await page.route('**/matchday_index.json', route => route.abort());
  await page.goto('/#vault');
  await expect(page.getByRole('heading', { name: /past seasons/i })).toBeVisible();
});

test('back to the empty hash restores Lineup', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Prices' }).click();
  await expect(page.locator('#panel-market')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#panel-pitch')).toBeVisible();
});

test('skip link keeps the route and moves focus to the main landmark', async ({ page }) => {
  await page.goto('/#fixtures');
  await page.getByRole('link', { name: 'Skip to main content' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page).toHaveURL(/#fixtures$/);
});

test('direct gameweek links survive a tab change', async ({ page }) => {
  await page.goto('/#lineup?gw=17');
  await expect(page.getByLabel('Select Gameweek')).toHaveValue('17');
  await page.getByRole('tab', { name: 'Planner' }).click();
  await expect(page).toHaveURL(/#planner\?gw=17$/);
});

test('scouting keeps the origin and player through comparison and browser history', async ({ page }) => {
  await page.goto('/#market');
  await page.locator('button.price-row').first().click();
  const dialog = page.getByRole('dialog');
  const player = await dialog.getByRole('heading', { level: 2 }).innerText();
  await dialog.getByRole('button', { name: 'Compare in Planner' }).click();
  await expect(page).toHaveURL(/#planner\?compare=\d+&from=market/);
  await expect(page.locator('.plan-comparison')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to ' + player + '’s report' })).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveAccessibleName(player);
  await expect(page).toHaveURL(/#market\?player=/);
});

test('unavailable reports can be dismissed and mismatched forecasts stay hidden', async ({ page }) => {
  await page.route('**/players_full.json', route => route.fulfill({ json: [{ gw: 17 }] }));
  await page.goto('/#lineup?player=Unknown');
  await page.getByRole('button', { name: 'Dismiss' }).click({ timeout: 3000 });
  await expect(page).toHaveURL(/#lineup$/);
  await page.locator('.xi-pick').first().click();
  await expect(page.getByRole('dialog')).toContainText('Forecast unavailable for GW' + gw);
  await expect(page.getByRole('button', { name: 'Compare in Planner' })).toHaveCount(0);
});

test('stale stored manager cannot block the archive', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fpl_synced_entry_id', '404'));
  await page.goto('/#lineup');
  await expect(page.getByRole('alert')).toContainText('Couldn’t load');
  await page.locator('.masthead .team-settings').click();
  await page.getByLabel('FPL Team ID').fill('405');
  await page.locator('dialog [type=submit]').click();
  await expect(page.locator('dialog [role=alert]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alert')).toContainText('team #404');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.locator('.vault-team')).toBeVisible();
});

test('changing weeks cancels a slow selection and ignores its late reply', async ({ page }) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/live_matchday_gw17.json', async route => { await gate; await route.continue(); });
  await page.goto('/#lineup');
  const select = page.getByLabel('Select Gameweek');
  const pending = page.waitForRequest('**/live_matchday_gw17.json');
  await select.selectOption('17');
  await pending;
  await select.selectOption(String(gw));
  release();
  await expect(page.locator('.briefing')).toContainText('GW' + gw);
  await expect(select).toHaveValue(String(gw));
});

test('a manager can see where to confirm moves from the opening briefing', async ({ page }) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/matchday_index.json', async route => { await gate; await route.continue(); });
  await page.goto('/#lineup');
  const loading = page.getByRole('status').filter({ hasText: 'Loading' });
  await expect(loading).toBeVisible();
  const placeholder = await loading.locator('.skeleton').first().boundingBox();
  release();
  await expect(page.locator('.briefing')).toContainText('official FPL');
  const heading = await page.locator('.briefing h1').boundingBox();
  expect(Math.abs(placeholder.x - heading.x)).toBeLessThan(2);
  expect(Math.abs(placeholder.y - heading.y)).toBeLessThan(16);
  await expect(page.locator('.briefing')).toContainText('Hold points unavailable');
  const captain = await page.locator('.armband select').first().locator(':checked').innerText();
  await expect(page.locator('.briefing')).toContainText('Captain ' + captain + ', vice-captain');
  await page.getByRole('radio', { name: 'Current XI' }).click();
  await expect(page.locator('.briefing')).toContainText('Proposed captain · ' + captain);
});

test('Prices separates the squad, proposed moves and market demand', async ({ page }) => {
  const report = page.waitForResponse('**/live_matchday_gw' + gw + '.json');
  await page.goto('/#market');
  const target = (await (await report).json()).multi_horizon_roadmap[0].transfers_in[0];
  const squad = page.getByRole('radio', { name: 'Your squad' });
  await expect(page.locator('button.price-row')).toHaveCount(15);
  await expect(page.locator('.price-moves, .market-lists')).toHaveCount(0);
  await squad.press('ArrowRight');
  await expect(page.locator('.price-moves')).toContainText(target);
  await expect(page.locator('button.price-row')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Transfer targets' }).press('ArrowRight');
  await expect(page.locator('.market-lists')).toContainText('Most bought');
  await expect(page.locator('.market-lists')).toContainText('Most sold');
  await expect(page.locator('.price-moves')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Market', exact: true }).press('Home');
  await expect(squad).toBeChecked();
});

test('Planner explains both sides of a move without inventing a plan gain', async ({ page }) => {
  await page.route('**/live_matchday_gw' + gw + '.json', async route => {
    const week = await (await route.fetch()).json();
    week.multi_horizon_roadmap = [{ gw, transfers_out: ['Barry'], transfers_in: ['João Pedro'], ft_available: 0, hits_taken: 1 },
      { gw: gw + 1, transfers_in: [], transfers_out: [] }];
    await route.fulfill({ json: week });
  });
  await page.goto('/#planner');
  await page.getByText('Now or wait?').click();
  const reasons = page.locator('.plan-reasons');
  await expect(reasons).toContainText('João Pedro');
  await expect(reasons).toContainText('Barry');
  await expect(reasons).toContainText('Waiting avoids the hit');
  await expect(page.locator('.plan-summary')).toContainText('Hold points unavailable');
  await expect(page.locator('.plan-summary')).toContainText('4-point hit');
  const pair = page.locator('.plan-moves button').first();
  await expect(page.locator('.finder-results')).toHaveCount(0);
  await pair.press('Enter');
  await expect(page.locator('.finder-filters select[name=position]')).toHaveValue('FWD');
  await expect(page.locator('.swap-review h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(pair).toBeFocused();
  await expect(page.locator('.player-finder')).toHaveCount(0);
  const explore = page.getByRole('button', { name: 'Explore alternatives' });
  await explore.click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.locator('.finder-filters select[name=position]')).toHaveValue('');
  await page.getByRole('radio', { name: new RegExp('GW' + (gw + 1)) }).click();
  await expect(page.locator('.player-finder')).toHaveCount(0);
});

test('a successful but empty archive response can be retried', async ({ page }) => {
  await page.route('**/historical_vault.json', route => route.fulfill({ json: { seasons: [] } }), { times: 1 });
  await page.goto('/#vault');
  await page.locator('#panel-vault').getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('.vault-team')).toBeVisible();
});

test('a slow sync cancelled on close cannot replace the demo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/api/sync?*', async route => { await gate; await route.fulfill({ json: { success: false } }); });
  await page.goto('/#lineup');
  await page.locator('.masthead .team-settings').click();
  await page.getByLabel('FPL Team ID').fill('41');
  const pending = page.waitForRequest('**/api/sync?*');
  await page.locator('dialog [type=submit]').click();
  const request = await pending;
  await page.keyboard.press('Escape');
  await expect.poll(() => request.failure()?.errorText).toContain('ABORTED');
  release();
  await expect(page.locator('.squad-source')).toContainText('Demo squad');
});
