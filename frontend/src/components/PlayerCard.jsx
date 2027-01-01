import { getClubShortCode } from '../utils/playerMetadataHelper';
import { AUTO_SUB_LABELS } from '../constants/copyTokens';

export default function PlayerCard({ player, onSelect, onFixture, selected, swapping, change, slot, chip, stale, completed }) {
  const { web_name: name, position, fixture_details: fixture, actual_points: points } = player;
  const home = fixture?.home_team === player.team;
  const opponent = fixture ? (home ? fixture.away_team : fixture.home_team) : player.fixture_opponent;
  const venue = fixture ? (home ? 'H' : 'A') : player.fixture_venue;
  const mult = player.is_captain ? (chip === '3xc' ? 3 : 2) : 1;
  const value = completed ? points : stale ? null : player.expected_points;
  const score = Number.isFinite(value) ? (value * mult).toFixed(completed ? 0 : 1) : '—';
  const role = player.is_captain ? 'Captain' : player.is_vice_captain ? 'Vice' : '';
  const risk = player.fixture_count === 0 ? 'Blank' : player.fixture_count > 1 ? 'Double'
    : player.status === 'i' ? 'Injured' : player.status === 's' ? 'Suspended'
    : player.status === 'd' ? 'Doubtful' : player.cameo_risk >= 0.25 ? 'Cameo risk'
    : player.hook_hazard > 0.15 ? 'Early sub risk' : slot && AUTO_SUB_LABELS[player.auto_sub_label]?.badge;
  const matchup = opponent ? [getClubShortCode(opponent), venue && '(' + venue + ')'].filter(Boolean).join(' ') : getClubShortCode(player.team);
  return (
    <div className="xi-player">
      <button type="button" className="xi-pick" aria-pressed={swapping ? selected : undefined}
        aria-haspopup={swapping ? undefined : 'dialog'}
        onClick={() => onSelect(player)}>
        {slot && <span className="xi-slot font-mono">{slot}</span>}
        <span className="xi-name">
          <strong>{name}</strong>
          <small className={risk ? 'xi-warning' : undefined}>{[swapping && selected && 'Selected', role, change, !completed && !stale && risk].filter(Boolean).join(' · ')}</small>
        </span>
        <span className="xi-points font-mono">
          {mult > 1 && <small>×{mult} </small>}{score}
          <span className="sr-only">{completed ? ' points' : ' expected points'}, {position}</span>
          {completed && player.actual_bonus > 0 && <small> incl. {player.actual_bonus} bonus</small>}
        </span>
      </button>
      {fixture && onFixture && !stale ? (
        <button type="button" className="xi-fixture font-mono" aria-haspopup="dialog" onClick={() => onFixture(fixture)}
          aria-label={'Match preview for ' + name + ', ' + matchup}>{matchup}</button>
      ) : <span className="xi-fixture font-mono">{stale ? getClubShortCode(player.team) : matchup}</span>}
    </div>
  );
}
