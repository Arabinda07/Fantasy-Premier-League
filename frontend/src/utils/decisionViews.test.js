import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests' });
try {
  const render = async (name, props) => {
    const component = await vite.ssrLoadModule('/src/components/' + name + '.jsx');
    return renderToStaticMarkup(createElement(component.default, { isOpen: true, ...props }));
  };
  await test('settings distinguishes a missing bank from zero and omits missing weeks', async () => {
    const view = bank => render('LiveTeamSyncModal', { currentProfile: { bank } });
    assert.doesNotMatch(await view(null), /£0.0m|GWundefined|NaN/);
    assert.match(await view(0), /£0\.0m/);
  });
  await test('both forms accept positive IDs only and describe recovery', async () => {
    for (const name of ['OnboardingModal', 'LiveTeamSyncModal']) {
      const html = await render(name);
      assert.equal(html.split('pattern="[1-9][0-9]*"').length, 3);
      assert.match(html, /aria-describedby=/);
    }
  });
  await test('waiting at the limit earns no extra transfer and no invented points', async () => {
    const view = week => render('TransferBreakdownModal', { week: { gw: 18, moves: [], ...week } });
    assert.match(await view({ before: 5, next: 5 }), /5 FT limit reached/);
    const move = { moves: [{ out: 'Old', in: 'New' }], net_xp: 50 };
    assert.match(await view(move), /Hold points unavailable/);
    assert.doesNotMatch(await view(move), /vs holding|NaN/);
    assert.match(await view({ ...move, hold_xp: 47, gain: 3 }), /\+3\.0 pts.*vs holding/s);
  });
  await test('scouting an owned player filters replacements and keeps the outgoing player selected', async () => {
    const owned = { player_code: 1, position: 'MID', web_name: 'Old', expected_points: 4 };
    const incoming = { ...owned, player_code: 2, web_name: 'New', expected_points: 6 };
    const props = { allPlayers: [owned, incoming, { ...owned, player_code: 3, position: 'GK', web_name: 'Keeper' }],
      squadPlayers: [owned], comparePlayer: owned };
    assert.doesNotMatch(await render('TransferWorkbench', props), /Keeper/);
    const html = await render('TransferWorkbench', { ...props, selection: { inCode: '2' } });
    assert.match(html, /Player difference.*\+2\.0/s);
    assert.match(html, /before hits/i);
  });
} finally {
  await vite.close();
}
