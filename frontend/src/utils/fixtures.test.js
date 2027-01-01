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
  const fixtureData = { home_team: 'Arsenal', away_team: 'Leeds', fixture_id: 1 };
  await test('both matches count in doubles and blanks contribute no rating', async () => {
    const html = await render('FixtureHeatmap', {
      selectedGw: 37, teamsData: [{ id: 1, name: 'Arsenal', short_name: 'ARS' }],
      fixturesData: [
        { ...fixtureData, id: 1, event: 37, team_h: 1, team_a: 2, away_short: 'LEE', team_h_difficulty: 2 },
        { id: 2, event: 37, team_a: 1, team_h: 3, home_team: 'Chelsea', home_short: 'CHE', team_a_difficulty: 5 },
      ],
    });
    assert.match(html, />CHE</);
    assert.match(html, /aria-current="true">GW37</);
    assert.match(html, />Double</);
    assert.match(html, />3\.5</);
    assert.match(html, /Blank/);
    assert.doesNotMatch(html, /GW39/);
  });
  await test('no invented odds for a missing or mismatched forecast', async () => {
    const html = await render('FixtureProbabilityDrawer', {
      isOpen: true, fixtureData, dixonColesList: [{ ...fixtureData, fixture_id: 2, home_win_prob: 0.68 }],
    });
    assert.doesNotMatch(html, /%/);
    assert.match(html, /No forecast/);
  });
  await test('published zeroes survive and unpublished scores stay unavailable', async () => {
    const html = await render('FixtureProbabilityDrawer', {
      isOpen: true, fixtureData, dixonColesList: [{
        ...fixtureData, home_win_prob: 0, away_cs_prob: 0.31,
        most_likely_scorelines: [{ score: '0-1', prob: 0.123 }],
      }],
    });
    assert.match(html, />0%</);
    assert.match(html, />31%</);
    assert.match(html, /Clean sheet chance.*<details><summary>Expected goals and scoring chances.*Both teams to score.*<details><summary>Score probabilities/s);
    assert.match(html, /<td>—<\/td><td>12\.3%<\/td>/);
    assert.doesNotMatch(html, /NaN|undefined/);
  });
} finally {
  await vite.close();
}
