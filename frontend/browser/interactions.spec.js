import { test, expect } from './fixture.js';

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
  await expect(page.locator('#main-menu').getByRole('button', { name: 'Historical archive' })).toBeFocused();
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
