import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { comparePlayers, playerMarket, searchPlayers, linkedPlayer } from './playerComparison.js';
import { fplPriceInMillions } from '../constants/copyTokens.js';

const barry = { player_code: 1, web_name: 'Barry', position: 'FWD', team: 'Everton', cost: 57, expected_points: 3.52 };
const pedro = { player_code: 2, web_name: 'João Pedro', position: 'FWD', team: 'Chelsea', now_cost: 7.7, expected_points: 8.5046 };
const hume = { player_code: 3, web_name: 'Hume', position: 'DEF', team: 'Sunderland', now_cost: 4.2, expected_points: 0, p_start: 0 };
const squadPlayers = [barry, hume];
const allPlayers = [{ ...barry, now_cost: 5.7, expected_points: 3.3494 }, pedro, hume];
const selectedTransferPair = { outName: 'Barry', inName: 'João Pedro' };

test('saved Planner links require one valid identity even with malformed rows', () => {
  const lookup = players => linkedPlayer(players, 'joão pedro');
  assert.equal(lookup([{ web_name: 123 }, pedro]), pedro);
  assert.equal(lookup([{ ...pedro, player_code: 0 }]), null);
  assert.equal(lookup([pedro, { ...barry, player_code: '2' }]), null);
  assert.equal(lookup([pedro, { web_name: 'JOÃO PEDRO' }]), null);
});

test('only valid, unique player codes can be selected', () => {
  for (const player_code of [' ', 0, -1, false, {}, null, 'abc', 1.5]) {
    assert.equal(playerMarket([{ ...pedro, player_code }], []).length, 0);
  }
  assert.equal(playerMarket([pedro, { ...pedro, player_code: '2' }], []).length, 0);
});

test('invalid rows cannot make an ambiguous planned name look unique', () => {
  for (const duplicate of [{ ...pedro, player_code: null }, { ...pedro, player_code: 4, position: '???' }]) {
    const market = playerMarket([...allPlayers, duplicate], squadPlayers);
    assert.equal(comparePlayers(market, squadPlayers, selectedTransferPair), null);
    assert.equal(comparePlayers(market, squadPlayers, null, '2', '1').points, 5.2);
  }
});

test('manual choices require a matching outgoing player and use the selling price', () => {
  const squad = [{ ...barry, selling_price: 55 }, hume];
  const market = playerMarket(allPlayers, squad);
  const compare = out => comparePlayers(market, squad, null, '2', out);
  assert.deepEqual(compare().options.map(option => option.code), ['1']);
  assert.equal(compare().points, null);
  assert.equal(compare('3').cost, null);
  assert.equal(compare('1').cost, 2.2);
  assert.equal(compare('1').outgoing.estimated, false);
  assert.equal(comparePlayers(market, squad, null, '1', '1'), null);
  for (const value of [0, -1, '', false, Infinity, null, undefined]) assert.equal(fplPriceInMillions(value), null);
  assert.equal(fplPriceInMillions('55'), 5.5);
});

test('price filter is inclusive, search ignores accents, and missing values sort last', () => {
  const market = playerMarket([...allPlayers, { ...pedro, player_code: 4, web_name: 'A', now_cost: null, expected_points: null }], []);
  const results = filters => searchPlayers(market, { query: '', ...filters }).map(p => p.code);
  assert.deepEqual(results({ query: 'joao', position: 'FWD' }), ['2']);
  assert.deepEqual(results({ query: 'Chelsea', maxPrice: '7.7' }), ['2']);
  assert.deepEqual(results({ maxPrice: '5.7', sort: 'cheapest' }), ['3', '1']);
  assert.deepEqual(results({ sort: 'points' }), ['2', '1', '3', '4']);
  assert.deepEqual(results({ sort: 'dearest' }), ['2', '1', '3', '4']);
});

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests' });
try {
  const { default: Workbench } = await vite.ssrLoadModule('/src/components/TransferWorkbench.jsx');
  const render = (overrides = {}) => renderToStaticMarkup(createElement(Workbench, {
    allPlayers, squadPlayers, selection: { pair: selectedTransferPair }, ...overrides,
  }));
  await test('finder tab order follows the two mobile filter rows', () => {
    assert.match(render(), /name="query".*name="maxPrice".*name="position".*name="sort"/);
  });
  await test('comparison uses the player forecast for both sides and normalises squad costs', () => {
    const html = render();
    for (const value of ['+5.2', '£2.0m', '£5.7m', '£7.7m']) assert.ok(html.includes(value), value);
    assert.ok(!html.includes('£57.0m'));
  });
  await test('missing stats stay unknown and measured zeros stay visible', () => {
    const html = render({ allPlayers: [allPlayers[0], { ...pedro, p_start: 0, expected_points: null }] });
    assert.ok(!/>(85%|0\.00|[+-]\d+\.\d)</.test(html));
    assert.ok(html.includes('>0%</td>') && html.includes('>—</strong>'));
  });
  await test('ambiguous, missing, owned and mismatched players never produce a pair', () => {
    for (const overrides of [
      { squadPlayers: [barry, { ...barry, player_code: 4 }] },
      { allPlayers: [...allPlayers, { ...pedro, player_code: 4 }] },
      { allPlayers: [pedro] },
      { squadPlayers: [...squadPlayers, pedro] },
      { allPlayers: [allPlayers[0], { ...pedro, position: 'MID' }] },
    ]) assert.ok(render(overrides).includes('Couldn’t match'), JSON.stringify(overrides));
  });
} finally {
  await vite.close();
}
