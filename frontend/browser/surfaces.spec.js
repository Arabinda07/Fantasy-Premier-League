import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixture.js';

const tabs = { lineup: 'pitch', planner: 'transfers', rivals: 'rivals', fixtures: 'fixtures', market: 'market', studio: 'math', vault: 'vault' };
const dialogs = {
  settings: '.masthead .team-settings',
  transfers: 'button:text-is("Review transfers")',
  checklist: 'button[aria-label="Review checklist"]',
  player: '.xi-pick',
  match: '.xi-fixture',
  history: '.vault-line button',
};

async function check(page, name, width, enlarged = false) {
  const dialog = await page.locator('dialog[open]').count();
  const root = dialog ? page.getByRole('dialog') : page.locator('#root');
  await page.evaluate(async () => { await document.fonts.ready; });
  const issues = await root.evaluate(node => {
    const errors = [];
    const fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family);
    for (const family of ['Plus Jakarta Sans Variable', 'JetBrains Mono Variable']) {
      if (!fonts.includes(family)) errors.push('Missing ' + family);
    }
    const describe = el => el.className || el.innerText?.slice(0, 35) || el.tagName;
    const controls = [];
    for (const el of node.querySelectorAll('main,header,section,nav,h1,h2,dl,dd,dt,button,select,input,summary,a,td,th,.modal-content,.vault-line,.vault-record > *,.vault-season > *')) {
      const rect = (el.closest('label.review-item') ?? el).getBoundingClientRect();
      if (!rect.width || !rect.height || el.closest('dialog:not([open]), .sr-only')) continue;
      const label = describe(el);
      if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth && !el.matches('select,input') &&
          !['auto','scroll'].includes(getComputedStyle(el).overflowX)) errors.push(label + ' clipped by ' + (el.scrollWidth - el.clientWidth));
      if (!el.closest('.heatmap-table') && (rect.left < -1 || rect.right > innerWidth + 1)) errors.push(label + ' outside viewport');
      if (!el.matches('button,select,input,summary,dd,dt,.vault-record > *, .vault-season > *')) continue;
      if (el.matches('button,select,input,summary') && (rect.height < 43.9 || rect.width < 43.9))
        errors.push(label + ' target ' + Math.round(rect.width) + 'x' + Math.round(rect.height));
      for (const [other, box] of controls) {
        if (other.contains(el) || other.parentElement !== el.parentElement) continue;
        if (Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 1 &&
            Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1) errors.push(label + ' overlaps ' + describe(other));
      }
      controls.push([el, rect]);
    }
    if (node.scrollWidth > innerWidth + 1 || document.documentElement.scrollWidth > innerWidth) errors.push('page overflow');
    return [...new Set(errors)].slice(0, 12);
  });
  expect.soft(issues, name + ' at ' + width).toEqual([]);
  if (enlarged) return;
  if (width === 360 || width === 1440) {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect.soft(violations.map(v => [v.id, v.nodes.slice(0, 2).map(n => [n.target, n.failureSummary])]), name).toEqual([]);
  }
  const file = name + '-' + width + '.png';
  const options = { animations: 'disabled', fullPage: !dialog, caret: 'hide' };
  await expect.soft(page).toHaveScreenshot(file, { ...options, maxDiffPixelRatio: 0.0002 });
}

test.describe.configure({ mode: 'parallel', timeout: 180000 });
for (const width of [360, 390, 768, 1440, 320]) {
  test.describe(width + 'px', () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true, firstVisit: true });
    test('tabs and dialogs', async ({ page }) => {
      const enlarged = width === 320;
      if (enlarged) await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('font-size', '200%', 'important'));
      });
      const inspect = name => check(page, name, width, enlarged);
      const dialog = page.getByRole('dialog');
      await page.goto('/');
      await expect(dialog).toBeVisible();
      await expect(dialog.locator(':focus')).toHaveCount(1);
      await page.keyboard.press('Tab');
      await expect(dialog.locator(':focus')).toHaveCount(1);
      await page.keyboard.press('Shift+Tab');
      await inspect('onboarding');
      if (enlarged) {
        await page.setViewportSize({ width, height: 440 });
        await dialog.getByLabel('FPL Team ID').focus();
        await expect(dialog.getByLabel('FPL Team ID')).toBeInViewport();
        await dialog.evaluate(el => { el.scrollTop = el.scrollHeight; });
        await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport();
        await page.setViewportSize({ width, height: 844 });
      }
      await dialog.getByRole('button', { name: /demo/i }).tap();
      await expect(dialog).toHaveCount(0);
      for (const [tab, panel] of Object.entries(tabs)) {
        await page.goto('/#' + tab);
        await expect(page.locator('#panel-' + panel)).toBeVisible();
        if (tab === 'lineup') await expect(page.getByRole('button', { name: 'Review transfers' })).toBeEnabled();
        if (tab === 'planner') {
          await expect(page.getByRole('button', { name: 'Explore alternatives' })).toBeVisible();
          await expect(page.locator('.player-finder')).toHaveCount(0);
          if (width === 390) expect((await page.locator('.plan-moves, .plan-hold').boundingBox()).y).toBeLessThan(350);
        }
        if (tab === 'market') {
          const first = page.locator('button.price-row').first();
          await expect(first).toBeVisible();
          if (width === 390) expect((await first.boundingBox()).y).toBeLessThan(350);
        }
        await inspect(tab);
        if (tab === 'market') {
          for (const name of ['Transfer targets', 'Market']) {
            await page.getByRole('radio', { name, exact: true }).click();
            await inspect(name === 'Market' ? 'demand' : 'targets');
          }
        }
        for (const [name, selector] of Object.entries(dialogs)) {
          if (tab !== (name === 'history' ? 'vault' : 'lineup')) continue;
          const trigger = page.locator(selector).first();
          await trigger.focus();
          await trigger.press('Enter');
          await expect(dialog).toBeVisible();
          await expect(dialog).toHaveAccessibleName(/.+/);
          if (name === 'player') await expect(dialog.getByText(/GW19/).first()).toBeVisible();
          await inspect(name);
          if (name === 'match' && width === 360) {
            const goals = dialog.getByText('Both teams to score');
            const toggle = dialog.getByText('Expected goals and scoring chances');
            await expect(dialog.locator('.match-outcomes')).toBeInViewport({ ratio: 1 });
            await expect(dialog.locator('.scout-stats').first()).toBeInViewport({ ratio: 1 });
            await expect(goals).toBeHidden();
            await toggle.press('Enter');
            await expect(goals).toBeVisible();
            await expect(dialog.getByRole('table')).toHaveCount(0);
            await toggle.press('Enter');
            await expect(goals).toBeHidden();
          }
          if (enlarged) {
            for (const summary of await dialog.locator('summary').all()) await summary.click();
            await page.setViewportSize({ width, height: 440 });
            await dialog.evaluate(el => { el.scrollTop = el.scrollHeight; });
            await expect(dialog.getByRole('button', { name: /close/i }).first()).toBeInViewport();
            await inspect(name + ' expanded');
            await page.setViewportSize({ width, height: 844 });
          }
          await expect(dialog.locator(':focus')).toHaveCount(1);
          await page.keyboard.press('Tab');
          // A dialog with just a Close button may yield focus to browser chrome.
          if (await page.evaluate(() => document.activeElement === document.body)) await page.keyboard.press('Shift+Tab');
          await expect(dialog.locator(':focus')).toHaveCount(1);
          await page.keyboard.press('Escape');
          await expect(dialog).toHaveCount(0);
          await expect(trigger).toBeFocused();
          await trigger.tap();
          await expect(dialog).toBeVisible();
          await dialog.getByRole('button', { name: /close/i }).first().tap();
          await expect(dialog).toHaveCount(0);
          await page.evaluate(() => window.scrollTo(0, 0));
        }
      }
    });
  });
}
