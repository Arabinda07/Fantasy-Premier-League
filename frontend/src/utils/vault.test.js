import assert from 'node:assert/strict';
import { playerSeasons, seasonStory } from './vault.js';

const peak = { top_points_name: 'Salah', top_points: 344, top_scorer_name: 'Salah' };
const split = { top_points_name: 'Palmer', top_points: 244, top_scorer_name: 'Haaland' };
assert.match(seasonStory([peak, split], peak), /Best score/);
assert.match(seasonStory([peak, split], split), /Palmer.*Most points.*Haaland.*Most goals/);
assert.match(seasonStory([peak, {}], peak), /Most goals and points/);

const record = { player_code: 1, web_name: 'Salah', season: '2023-24' };
const starter = { ...record, is_starter: 1, minutes: 2500 };
const other = { ...record, web_name: 'M.Salah', season: '2024-25' };
const data = {
  dream_teams: { '2023-24': [starter] },
  hall_of_fame_points: [record, other, { ...other, player_code: 2 }],
  hall_of_fame_goals: [other],
};
assert.deepEqual(playerSeasons(data, record), [other, starter]);
assert.deepEqual(playerSeasons({}, record), [record]);
const unnamed = { season: '2023-24', web_name: 'Salah' };
assert.deepEqual(playerSeasons({ hall_of_fame_points: [{ ...unnamed, season: '2021-22' }] }, unnamed), [unnamed]);
assert.deepEqual(playerSeasons(data, { ...record, player_code: '1' }), [other, starter]);
