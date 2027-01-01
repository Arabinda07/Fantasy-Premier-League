import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests' });
try {
  const { default: Forecaster } = await vite.ssrLoadModule('/src/components/ComponentStudio.jsx');
  const players = [
    { player_code: 1, web_name: 'Missing', position: 'FWD' },
    { player_code: 2, web_name: 'Keeper', position: 'GK', expected_points: 7.8, now_cost: 50,
      fixture_opponent: 'Arsenal', fixture_venue: 'H', p_60_plus: 0.92, c3_saves: 2.7, news: 'Fitness test' },
  ];
  const html = renderToStaticMarkup(createElement(Forecaster, { players, accuracy: {} }));
  assert.match(html, /Keeper.*7\.8.*Missing/s);
  for (const text of ['£5.0m', 'Arsenal (H)', 'ARS (H)', 'Fitness test']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html.slice(html.indexOf('<ol')), /1\.56|Saves|92%/);
  const { default: Inspector } = await vite.ssrLoadModule('/src/components/PlayerDNAInspector.jsx');
  const report = renderToStaticMarkup(createElement(Inspector, { player: players[1], gameweek: 7 }));
  for (const text of ['1.56', 'Saves', '92%', 'Minutes are estimates']) assert.ok(report.includes(text), text);
  assert.doesNotMatch(html, /NaN|£0\.0m|Infinity/);
  const partial = renderToStaticMarkup(createElement(Forecaster, {
    players: [players[0], { player_code: 3, web_name: 'Blank', fixture_count: 0, expected_points: 0, p_60_plus: 0 }],
    accuracy: { evaluated_gw: 17, starters_mae: 1.67 },
  }));
  assert.match(partial, /GW17.*1\.67 pts.*Blank.*0%.*0\.0.*Missing/s);
  assert.doesNotMatch(partial, /82%|NaN|Infinity|£0\.0m/);
  assert.match(renderToStaticMarkup(createElement(Forecaster)), /Player forecasts unavailable/);
} finally {
  await vite.close();
}
