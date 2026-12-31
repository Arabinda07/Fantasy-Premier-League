export function matchForecast(fixtureData, forecasts) {
  const { home_team: home, away_team: away, fixture_id: id = fixtureData.id, event } = fixtureData;
  return forecasts?.find(f =>
    home && away && f.home_team === home && f.away_team === away &&
    (event == null || (f.event ?? f.gw) == null || Number(f.event ?? f.gw) === Number(event)) &&
    (id == null || Number(f.fixture_id) === Number(id)));
}
