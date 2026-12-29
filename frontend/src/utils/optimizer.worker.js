import { buildLiveMatchdayPayload } from './clientOptimizer.js';
import { loadJson } from './loadLatestMatchday.js';

self.onmessage = async ({ data: { id, sync, strategy, fixtures } }) => {
  try {
    const players = await loadJson('players_full');
    const payload = buildLiveMatchdayPayload(sync, players, strategy, fixtures);
    self.postMessage({ id, payload });
  } catch {
    self.postMessage({ id, error: 'Unable to load your squad. Please try again.' });
  }
};
