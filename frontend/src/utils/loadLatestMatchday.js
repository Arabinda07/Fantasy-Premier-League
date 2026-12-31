const requests = new Map();

export function loadJson(name) {
  if (!requests.has(name)) {
    const request = fetch(`/data/${name}.json`, { signal: AbortSignal.timeout(20000) })
      .then(response => {
        if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
        return response.json();
      })
      .catch(error => {
        requests.delete(name);
        throw error;
      });
    requests.set(name, request);
  }
  return requests.get(name);
}

export function forgetJson(name) {
  requests.delete(name);
}

export function getMatchdayData(gw) {
  return loadJson(`live_matchday_gw${gw}`);
}

export async function getLatestMatchdayData() {
  const { availableGameweeks, latestGameweek } = await loadJson('matchday_index');
  if (!availableGameweeks?.includes(latestGameweek)) {
    requests.delete('matchday_index');
    throw new Error('No gameweeks available.');
  }
  return { availableGameweeks, gameweek: latestGameweek, data: await getMatchdayData(latestGameweek) };
}
