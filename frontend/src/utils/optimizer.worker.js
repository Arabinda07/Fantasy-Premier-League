import { buildLiveMatchdayPayload } from './clientOptimizer.js';

self.onmessage = ({ data: { id, sync, players, strategy, fixtures } }) => {
  try {
    if (!Array.isArray(players) || !players.length) throw new Error('Missing player forecasts');
    const payload = buildLiveMatchdayPayload(sync, players, strategy, fixtures);
    self.postMessage({ id, payload });
  } catch {
    self.postMessage({ id, error: 'Unable to load your squad. Please try again.' });
  }
};
