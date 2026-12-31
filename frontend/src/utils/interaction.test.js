import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests' });
try {
  const render = async (name, props) => {
    const component = await vite.ssrLoadModule('/src/components/' + name + '.jsx');
    return renderToStaticMarkup(createElement(component.default, props));
  };
  await test('mobile menu exposes its initial state and target', async () => {
    const header = await render('Header', { liveData: {}, availableGameweeks: [], activeTab: 'pitch' });
    assert.match(header, /class="mobile-menu"[^>]*aria-expanded="false"/);
    assert.match(header, /aria-controls="main-menu"/);
  });
  await test('notes and collapsible sections identify their controlled content', async () => {
    for (const name of ['TelemetryPopover', 'CollapsibleSection']) {
      const html = await render(name, { title: 'Notes' });
      assert.match(html, /aria-controls="([^"]+)".*id="\1"/s);
      assert.match(html, /aria-expanded="false"/);
    }
  });
  await test('player and fixture previews announce dialogs outside swap mode', async () => {
    const props = { player: { web_name: 'Test', fixture_details: { away_team: 'Arsenal' } }, onFixture() {} };
    const html = await render('PlayerCard', props);
    assert.equal(html.match(/aria-haspopup="dialog"/g)?.length, 2);
    const swap = await render('PlayerCard', { ...props, swapping: true, selected: true });
    assert.equal(swap.match(/aria-haspopup="dialog"/g)?.length, 1);
    assert.match(swap, /aria-pressed="true"/);
  });
} finally {
  await vite.close();
}
