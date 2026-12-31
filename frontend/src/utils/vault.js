export function seasonStory(seasons, current) {
  const { top_points_name: leader, top_points: points, top_scorer_name: scorer } = current;
  if (!leader) return 'Season leader unavailable.';
  if (seasons.length > 1 && seasons.every(row => Number.isFinite(row.top_points) && row.top_points <= points)) {
    return `${leader} set the highest FPL score in the archive.`;
  }
  if (leader === scorer) return `${leader} led the league for both goals and FPL points.`;
  if (scorer) return `${scorer} topped the scoring charts. ${leader} took the FPL crown.`;
  return `${leader} topped the FPL points table.`;
}

export function playerSeasons(data, player) {
  if (!(Number(player.player_code) > 0)) return [player];

  // Dream Team rows also include minutes and starting status.
  const seasons = new Map([[player.season, player]]);
  for (const row of [
    ...data.hall_of_fame_points ?? [],
    ...data.hall_of_fame_goals ?? [],
    ...Object.values(data.dream_teams ?? {}).flat(),
  ]) {
    if (row.season && String(row.player_code) === String(player.player_code)) {
      seasons.set(row.season, { ...seasons.get(row.season), ...row });
    }
  }
  return [...seasons.values()].sort((a, b) => b.season.localeCompare(a.season));
}
