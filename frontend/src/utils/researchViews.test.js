import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests' });
try {
  const render = async (name, props) => {
    const component = await vite.ssrLoadModule('/src/components/' + name + '.jsx');
    return renderToStaticMarkup(createElement(component.default, { onRetry() {}, ...props }));
  };
  const player = { web_name: 'Alex', team: 'Club', position: 'MID', gw: 7, expected_points: 4 };
  await test('scouting lists three scheduled matches, including doubles, with only matching odds', async () => {
    const fixturesData = [[6,'Past'], [10,'Later'], [9,'Third'], [7,'First'], [7,'Second']]
      .map(([event, away_team], id) => ({ id, event, home_team: 'Club', away_team }));
    const html = await render('PlayerDNAInspector', {
      gameweek: 7, player, fixturesData, onCompare() {},
      fixtures: [{ ...fixturesData[3], fixture_id: 3, home_cs_prob: 0 }],
    });
    assert.match(html, /Compare.*GW7.*First.*0% clean sheet.*GW7.*Second.*GW9.*Third/s);
    assert.doesNotMatch(html, /Past|Later|GW8/);
  });
  await test('a blank still shows the next scheduled opponent', async () => {
    const html = await render('PlayerDNAInspector', {
      gameweek: 7, player: { ...player, fixture_count: 0 },
      fixturesData: [{ event: 9, away_team: 'Club', home_team: 'Next' }],
    });
    assert.match(html, /No fixture this week.*GW9.*Next.*\(A\).*Away/s);
  });
  for (const [name, props] of [
    ['ComponentStudio', {}], ['FixtureHeatmap', {}], ['HistoricalVault', {}],
    ['HistoricalVault', { vaultData: { seasons: [{ season: '2020-21' }] } }],
    ['MarketVelocityTicker', { liveData: { gameweek: 7 } }],
  ]) {
    await test(name + ' offers retry when data is unavailable', async () => {
      assert.match(await render(name, props), /role="status".*Retry/s);
    });
  }
  await test('synced rivals cannot supply missing standings from cached profile totals', async () => {
    const html = await render('RivalThreatMatrix', { liveData: { synced: true, manager_profile: {
      league_id: 1, rivals: [{ manager_name: 'Alex', entry_id: 3, rank: 9, total_points: 321 }],
    } } });
    assert.match(html, /Table unavailable.*Retry/s);
    assert.doesNotMatch(html, /#9|321 pts/);
  });
  await test('a preview rejects a forecast for a different week', async () => {
    const fixtureData = { event: 7, home_team: 'Club', away_team: 'Other' };
    const html = await render('FixtureProbabilityDrawer', {
      isOpen: true, fixtureData, dixonColesList: [{ ...fixtureData, event: 8, home_win_prob: 1 }],
    });
    assert.match(html, /No forecast/);
  });
} finally {
  await vite.close();
}
