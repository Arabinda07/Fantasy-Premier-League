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
  await test('Rivals uses league totals, then closest tracked points when rank is unknown', async () => {
    const profile = { entry_id: 3, overall_rank: 999, overall_points: 90, rivals: [
      { entry_id: 1, rank: 1, manager_name: 'Leader', total_points: 120 },
      { entry_id: 2, rank: 2, manager_name: 'Near', total_points: 92 },
    ] };
    const view = league_standings => render('RivalThreatMatrix', { liveData: { manager_profile: profile, league_standings } });
    const demo = await view();
    assert.match(demo, /Rank unknown.*2 pts behind.*Near.*Rivals.*Leader/s);
    assert.doesNotMatch(demo, /999|#3/);
    const synced = await view({ standings: { results: [{ entry: 2, rank: 2, total: 92 }, { entry: 3, rank: 3, total: 81 }] } });
    assert.match(synced, /#3.*11 pts behind.*Near/s);
    const partial = await view({ standings: { results: [{ entry: 2, rank: 2, total: 92 }] } });
    assert.match(partial, /Rank unknown.*Gap unknown/s);
    const missingTotal = await view({ standings: { results: [{ entry: 2, rank: 2 }, { entry: 3, rank: 3, total: 81 }] } });
    assert.match(missingTotal, /#3.*Gap unknown/s);
  });
  await test('Prices keeps the published margin independent of estimated sales', async () => {
    const owned = { web_name: 'Keeper', player_code: 1, position: 'GK', now_cost: 55, gw: 18 };
    const target = { ...owned, player_code: 2, web_name: 'Target', now_cost: 60 };
    const view = bank => render('MarketVelocityTicker', {
      allPlayers: [owned, target], liveData: { gameweek: 18, actual_starters: [owned], manager_profile: { bank: 1.7 } },
      week: { gw: 18, moves: [{ out: 'Keeper', in: 'Target' }], bank },
    });
    const html = await view(1);
    for (const text of ['£1.0m', '£0.9m', '£5.5m', 'estimated', 'Transfer targets', 'Market']) assert.ok(html.includes(text), text);
    assert.doesNotMatch(html, /£6.0m|Most bought|Most sold|price-moves/);
    assert.match(await view(0), /£0.1m short/);
    assert.doesNotMatch(await view(null), /£0.0m|£1.2m|NaN/);
  });
  await test('Prices labels only the estimated rows when sales are mixed', async () => {
    const players = [1, 2].map(player_code => ({ player_code, web_name: 'Player ' + player_code, gw: 18, position: 'DEF', now_cost: 50 }));
    const renderSquad = actual_starters => render('MarketVelocityTicker', {
      allPlayers: players, liveData: { gameweek: 18, actual_starters },
    });
    const estimates = await renderSquad(players);
    assert.match(estimates, /Sell.*estimated/);
    assert.doesNotMatch(estimates, />est[.]</);
    const mixed = await renderSquad([{ ...players[0], selling_price: 47 }, players[1]]);
    assert.match(mixed, /£4.7m/);
    assert.equal(mixed.match(/>est[.]</g)?.length, 1);
  });
  await test('a Dream Team points leader is not a recorded captain', async () => {
    const season = '2025-26';
    const html = await render('HistoricalVault', { vaultData: {
      seasons: [{ season }], dream_teams: { [season]: [
        { season, is_starter: 1, position: 'FWD', web_name: 'Striker', total_points: 200 },
      ] },
    } });
    assert.match(html, /Striker/);
    assert.doesNotMatch(html, /\(C\)/);
  });
  await test('expired demos keep reviews local and omit live transfer instructions', async () => {
    const week = { gw: 18, moves: [{ out: 'A', in: 'B' }] };
    const props = { liveData: { gameweek: 18 }, starters: [], bench: [], deadline: 'Tue', week, isOpen: true };
    for (const name of ['MatchdayHandoverModal', 'TransferBreakdownModal']) {
      const html = await render(name, { ...props, replay: true });
      assert.match(html, /Demo replay/);
      assert.doesNotMatch(html, /before making changes|fantasy.premierleague.com|Match all 15|bring in/);
    }
    assert.match(await render('MatchdayHandoverModal', props), /fantasy.premierleague.com\/my-team/);
  });
  await test('demo reviews wait for the deadline check', async () => {
    const html = await render('TacticalPitch', {
      liveData: { gameweek: 18, starters: [{ player_code: 1, position: 'GK', web_name: 'Keeper' }] },
      lineup: {}, week: { moves: [{ out: 'A', in: 'B' }] },
    });
    assert.doesNotMatch(html, /bring in/);
    assert.match(html, /<button[^>]*disabled[^>]*>Review transfers/);
    assert.match(html, /<button[^>]*disabled[^>]*aria-label="Review checklist"/);
  });
  await test('Planner waits for deadlines and keeps past squads read-only', async () => {
    const week = { gw: 18, moves: [{ out: 'Barry', in: 'João Pedro' }], net_xp: 59.2637 };
    const props = { liveData: { gameweek: 18, season: '2026-27', synced: true, forecast_gameweek: 18,
      starters: [{ web_name: 'Barry' }] },
      roadmap: [week], allPlayers: [{ gw: 18 }] };
    const loading = await render('MultiGwPlanner', props);
    assert.match(loading, /Checking deadline/);
    assert.doesNotMatch(loading, /Barry|before making changes|Compare players/);
    for (const overrides of [{ archive: true }, ...[{ is_completed: true }, { participated: false }, { actual_starters: [] },
      { forecast_gameweek: 17 }].map(change => ({ liveData: { ...props.liveData, ...change } }))]) {
      const html = await render('MultiGwPlanner', { ...props, ...overrides });
      assert.match(html, /GW18/);
      assert.doesNotMatch(html, /Barry|before making changes|Compare players|Retry|Checking deadline/);
    }
  });
  await test('transfer review shows the full spend once and labels the demo assumption', async () => {
    const week = { gw: 18, moves: [{ out: 'Barry', in: 'João Pedro' }, { out: 'Calafiori', in: 'Hume' }],
      bankBefore: 1.7, bank: 1, before: 1, after: 0, next: 1, cost: 0.7, hit: 4, net_xp: 59.2637 };
    const html = await render('TransferBreakdownModal', { week, isOpen: true, replay: true });
    for (const value of ['Barry', 'João Pedro', 'Calafiori', 'Hume', '£1.7m', '£1.0m', '£0.7m', '59.3', '4-point hit']) {
      assert.equal(html.split(value).length, 2, value);
    }
    assert.match(html, /assumes/i);
    assert.doesNotMatch(html, /[+-]\d+\.\d pts vs/);
  });
  await test('unavailable forecasts keep the selected week and actual score only', async () => {
    const html = await render('PlayerDNAInspector', {
      gameweek: 17, fixtures: [{ home_team: 'Club', away_team: 'Wrong opponent' }],
      player: { team: 'Club', web_name: 'Player', gw: 18, forecastUnavailable: true,
        actual_points: 0, expected_points: 9, status: 'a', news: 'Old news', season_starts: 13 },
    });
    assert.match(html, /GW17/);
    assert.match(html, /Points scored/);
    assert.doesNotMatch(html, /GW18|Expected points|Old news|Wrong opponent|Season starts/);
  });
  await test('a chip preview leaves the first XI choice reachable by keyboard', async () => {
    const { Choice, ChoiceGroup } = await vite.ssrLoadModule('/src/components/Controls.jsx');
    const html = renderToStaticMarkup(createElement(ChoiceGroup, { value: '' },
      createElement(Choice, { value: 'current', tabIndex: 0 }), createElement(Choice, { value: 'proposed' })));
    assert.match(html, /tabindex="0".*tabindex="-1"/i);
  });
} finally {
  await vite.close();
}
