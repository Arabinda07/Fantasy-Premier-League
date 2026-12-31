import { useRef, useState } from 'react';
import { ChoiceGroup, Choice, Loading } from './Controls';
import PlayerCard from './PlayerCard';
import ErrorBoundary from './ErrorBoundary';
import MatchdayHandoverModal from './MatchdayHandoverModal';
import TransferBreakdownModal from './TransferBreakdownModal';
import { PLAN_COPY } from '../constants/copyTokens';
import { swapStarterBench } from '../utils/clientOptimizer';
import { benchSlot, currentLineup, lineupPoints, proposedLineup, setArmband, validPreview } from '../utils/lineup';
import useDeadline from '../utils/useDeadline';
import '../styles/lineup.css';

const chips = { none: 'No chip', '3xc': 'Triple Captain', bboost: 'Bench Boost', wildcard: 'Wildcard', freehit: 'Free Hit' };
const goals = { pure_xp: 'Max points', rank_protect: 'Protect lead', differential_chase: 'Climb rank' };
const money = n => Number.isFinite(n) ? '£' + n.toFixed(1) + 'm' : '—';
const points = n => Number.isFinite(n) ? n.toFixed(1) : '—';

function Briefing({ week, gameweek, onReview, onPlan, synced, replay, planCaptain }) {
  const count = week?.moves.length;
  if (!week) return <header>
    <h1>{PLAN_COPY.unavailable}</h1>
    <button type="button" onClick={onPlan}>Planner →</button>
  </header>;
  return (
    <header className="lineup-grid briefing">
      <div>
        <h1>{count ? count + (count === 1 ? ' transfer' : ' transfers') : 'Hold'}</h1>
        <p>{synced ? 'Estimated' : 'Assumes'} <b className="font-mono">{week.before ?? '—'} FT</b>
          <strong className="font-mono">{week.hit == null ? ' · Hit unknown' : week.hit ? ' · −' + week.hit + ' pts' : ' · No hit'}</strong>
        </p>
        {count > 0 && <ul className="move-list">
          {week.moves.map((move, i) => <li key={i}>
            <span>{move.out}</span><span aria-hidden="true">→</span><span className="sr-only"> replaced by </span><strong>{move.in}</strong>
          </li>)}
        </ul>}
        {planCaptain && <p>Plan captain · <strong>{planCaptain.web_name}</strong></p>}
        <div className="lineup-actions">
          <button type="button" className="wire-action is-primary" disabled={!onReview} onClick={onReview}>{count ? 'Review transfers' : 'Review plan'}</button>
          <button type="button" onClick={onPlan}>Planner →</button>
        </div>
        {!replay && <p>{PLAN_COPY.confirm}</p>}
      </div>
      <div>
        <table className="roll-table">
          <caption className="sr-only">GW{gameweek} transfer plan compared with holding. FT means free transfers.</caption>
          <thead><tr><th>GW{gameweek} points</th><th>Plan</th>{count > 0 && <th>Hold</th>}</tr></thead>
          <tbody>
            <tr><th>Net points</th><td>{points(week.net_xp)}</td>{count > 0 && <td>{points(week.hold_xp)}</td>}</tr>
            {week.hit !== 0 && <tr><th>Hit</th><td>{week.hit ?? '—'}</td>{count > 0 && <td>0</td>}</tr>}
            <tr><th>Bank</th><td>{money(week.bank)}</td>{count > 0 && <td>{money(week.bankBefore)}</td>}</tr>
            {gameweek < 38 && <tr><th>Next GW FT</th><td>{week.next ?? '—'}</td>
              {count > 0 && <td>{week.before == null ? '—' : Math.min(5, week.before + 1)}</td>}</tr>}
          </tbody>
        </table>
        {count > 0 && <p>{week.gain == null ? PLAN_COPY.noComparison :
          <strong className="font-mono">{week.gain > 0 ? '+' : ''}{points(week.gain)} pts vs holding</strong>}</p>}
      </div>
    </header>
  );
}

export default function TacticalPitch({ liveData, lineup, setLineup, onInspectPlayer, onOpenFixture,
  week, activeChip, onSelectChip, onNavigateTab, archive }) {
  const { gameweek, manager_profile: manager, is_completed: completed, synced } = liveData;
  const current = currentLineup(liveData);
  const empty = liveData.participated === false || !current.starters.length;
  const stale = synced && liveData.forecast_gameweek !== gameweek;
  const [dialog, setDialog] = useState(null);
  const [swapMode, setSwapping] = useState(false);
  const swapButton = useRef(null);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const planning = !empty && !completed && !archive && !stale;
  const { deadline, ready, passed } = useDeadline(liveData, planning);
  const replay = passed && !synced;
  const canEdit = planning && (!synced || (ready && !passed));
  const proposal = canEdit ? proposedLineup(liveData, week) : null;
  const chipAvailable = key => !['wildcard', 'freehit'].includes(key) || validPreview(liveData.chip_simulations?.[key]);
  const chip = canEdit && Object.hasOwn(chips, activeChip) && chipAvailable(activeChip) ? activeChip : 'none';
  const rebuild = chip === 'wildcard' || chip === 'freehit';
  const swapping = canEdit && !rebuild && swapMode;
  const view = canEdit ? (lineup.view ?? (proposal ? 'proposed' : 'current')) : 'current';
  const strategy = !rebuild && liveData.strategies?.[view];
  const base = view === 'proposed' ? proposal : strategy || current;
  const simulation = rebuild && liveData.chip_simulations?.[chip];
  const draft = canEdit && lineup.draft;
  const { starters, bench } = simulation || draft || base;
  const captain = starters.find(p => p.is_captain);
  const vice = starters.find(p => p.is_vice_captain);
  const rows = ['GK', 'DEF', 'MID', 'FWD'].map(pos => starters.filter(p => p.position === pos));
  const total = lineupPoints(starters, bench, chip);
  const comparing = view === 'proposed' && !rebuild;
  const label = simulation ? chips[chip] : strategy ? goals[view] : comparing ? 'Proposed XI' : 'Current XI';
  const other = comparing ? current : proposal;
  const otherCaptain = other?.starters.find(p => p.is_captain);
  const simulated = draft || strategy || chip !== 'none';

  function stopSwaps() {
    setSwapping(false);
    setSelected(null);
    setNotice('');
  }
  function chooseView(next) {
    stopSwaps();
    setLineup({ view: next });
    if (rebuild) onSelectChip('none');
  }
  function selectPlayer(player) {
    setNotice('');
    if (!selected) return setSelected(player);
    setSelected(null);
    if (selected === player) return;
    const [starter, sub] = starters.includes(selected) ? [selected, player] : [player, selected];
    const result = swapStarterBench(starters, bench, starter, sub);
    if (!result.success) {
      setNotice(!starters.includes(starter) || !bench.includes(sub) ? 'Choose one starter and one substitute.' : result.error);
      return;
    }
    setLineup({ view, draft: result });
    setNotice(sub.web_name + ' replaces ' + starter.web_name +
      (starter.is_captain ? ' as captain.' : starter.is_vice_captain ? ' as vice-captain.' : '.'));
    swapButton.current.focus();
  }
  function playerCard(p, slot) {
    const inOtherXI = other?.starters.some(q => q.player_code === p.player_code);
    const inOtherBench = other?.bench.some(q => q.player_code === p.player_code);
    const change = !other || strategy || rebuild ? '' :
      !inOtherXI && !inOtherBench ? (comparing ? 'In' : 'Out') :
      slot && inOtherXI ? (comparing ? 'Benched' : 'Will start') :
      !slot && inOtherBench ? (comparing ? 'From bench' : 'To bench') : '';
    const original = current.starters.concat(current.bench).find(q => q.player_code === p.player_code);
    const fixture = liveData.dixon_coles_fixtures?.find(f => f.home_team === p.team || f.away_team === p.team);
    const player = stale ? { web_name: p.web_name, position: p.position, team: p.team, player_code: p.player_code,
      is_captain: p.is_captain, is_vice_captain: p.is_vice_captain, actual_points: p.actual_points, forecastUnavailable: true }
      : { ...original, ...p, fixture_details: fixture ?? p.fixture_details ?? original?.fixture_details };
    return <PlayerCard key={p.player_code} player={player} slot={slot} change={change}
      swapping={swapping} selected={selected === p} chip={completed ? manager?.active_chip : chip}
      completed={completed} stale={stale} onFixture={onOpenFixture}
      onSelect={() => swapping ? selectPlayer(p) : onInspectPlayer(player)} />;
  }
  if (empty) return <div className="lineup"><h1>No squad for GW{gameweek}</h1>
    <p>{liveData.participated === false && 'No entry. '}Choose another gameweek.</p></div>;

  return (
    <div className="wire lineup" onKeyDown={e => {
      if (e.key !== 'Escape' || dialog || !swapping || e.target.tagName === 'SELECT') return;
      if (selected) setSelected(null);
      else stopSwaps();
      swapButton.current.focus();
    }}>
      <div className="lineup-top">
        <span className="wire-slug">GW{gameweek}{completed ? ' · Final score' : archive ? ' · Past forecast' : replay ? ' · Demo replay' : canEdit && week ? ' · This week' : ''}</span>
        {planning && (deadline ? <span className="font-mono">{passed ? 'Deadline passed' : 'Deadline'} · {deadline}</span>
          : ready ? <a href="https://fantasy.premierleague.com/my-team" target="_blank" rel="noopener noreferrer">Check deadline on FPL ↗</a>
          : <span>Checking deadline…</span>)}
      </div>
      {planning && synced && !ready ? <Loading split label="Loading squad…" /> : canEdit ? <Briefing week={week} gameweek={gameweek} synced={synced} replay={replay}
        planCaptain={proposal?.starters.find(p => p.is_captain)}
        onReview={ready ? () => setDialog('plan') : undefined} onPlan={() => onNavigateTab('transfers')} />
        : <header>
          <h1>{completed ? (liveData.event_points ?? '—') + ' points' : passed ? 'Deadline passed' : stale ? 'Forecast unavailable' : 'Past XI'}</h1>
          <p>{completed && liveData.event_rank ? 'GW rank #' + Number(liveData.event_rank).toLocaleString() + ' · ' : ''}
            {stale && !completed && liveData.forecast_gameweek ? 'Forecast from GW' + liveData.forecast_gameweek + ' · ' : ''}
            {completed ? 'Chip · ' + (chips[manager?.active_chip] ?? 'None') : 'Read-only'}</p>
        </header>}
      {canEdit && week && !proposal && <p>Proposed XI unavailable</p>}

      <div className="lineup-tools">
        <div className="lineup-actions">
          {canEdit && proposal && <ChoiceGroup value={rebuild || strategy ? '' : view} onChange={chooseView} label="Lineup" className="xi-views">
            <Choice value="current" label="Current XI" tabIndex={comparing ? -1 : 0} />
            <Choice value="proposed" label="Proposed XI" />
          </ChoiceGroup>}
          {canEdit && liveData.strategies && <label>Goal
            <select value={strategy && !rebuild ? view : ''} onChange={e => chooseView(e.target.value || 'current')}>
              <option value="">Current picks</option>
              {Object.entries(goals).map(([key, name]) => validPreview(liveData.strategies[key]) &&
                <option key={key} value={key}>{name}</option>)}
            </select>
          </label>}
          {canEdit && <label>Chip
            <select value={chip} onChange={e => { stopSwaps(); onSelectChip(e.target.value); }}>
              {Object.entries(chips).map(([key, name]) => <option key={key} value={key}
                disabled={!chipAvailable(key)}>{name}</option>)}
            </select>
          </label>}
        </div>
        {canEdit && <div className="lineup-actions">
          {!rebuild && <button type="button" ref={swapButton} aria-pressed={swapping}
            onClick={() => swapping ? stopSwaps() : setSwapping(true)}>{swapping ? 'Done swapping' : 'Try swaps'}</button>}
          {(lineup.draft || strategy || chip !== 'none') && <button type="button" onClick={() => {
            chooseView(view === 'proposed' ? 'proposed' : 'current');
            if (!rebuild) onSelectChip('none');
          }}>Reset</button>}
          <button type="button" className="lineup-review" disabled={!ready} onClick={() => setDialog('check')} aria-label="Review checklist">Checklist →</button>
        </div>}
      </div>

      <div className="lineup-grid">
        <section aria-labelledby="xi-title">
          <div className="xi-heading">
            <h2 id="xi-title">{completed ? 'Starting XI' : label} <small className="font-mono">{rows.slice(1).map(row => row.length).join('-')}</small></h2>
            {!completed && !stale && <strong className="font-mono" aria-live="polite">{points(total)} <small>xP</small></strong>}
          </div>
          {!completed && !stale && <p>{simulated && 'What-if · '}
            {chip === 'bboost' ? 'All 15 score. ' : ''}{total == null ? 'Points unavailable' : 'Includes captain'}{comparing && week.hit ? ' · Before ' + week.hit + '-point hit' : ''}
            {strategy && ' · Current squad only'}
            {rebuild && ' · Separate chip squad. Ignore the transfer plan.'}</p>}
          {swapping && <div className="swap-help" role="status">
            {selected ? <>{selected.web_name} selected · <button type="button" onClick={() => {
              setSelected(null);
              swapButton.current.focus();
            }}>Cancel (Esc)</button></>
              : (notice || 'Pick a starter and a substitute.')}
          </div>}
          <div className="xi-formation">
            {rows.map((row, i) => <div className="xi-row" key={i} role="group" aria-label={['Goalkeeper','Defenders','Midfielders','Forwards'][i]}>
              {row.map(p => playerCard(p))}
            </div>)}
          </div>
        </section>
        <aside>
          <section aria-labelledby="armbands-title">
            <h2 id="armbands-title">Captaincy</h2>
            <span className="sr-only" role="status">
              Captain {captain?.web_name ?? 'unassigned'}, vice-captain {vice?.web_name ?? 'unassigned'}
            </span>
            {['is_captain','is_vice_captain'].map((role, i) => {
              const player = i ? vice : captain;
              return <label className="armband" key={role}>{i ? 'Vice-captain' : 'Captain'}
                {canEdit && !rebuild ? <select value={player?.player_code ?? ''} onChange={e => {
                  stopSwaps();
                  setLineup({ view, draft: { starters: setArmband(starters, Number(e.target.value), role), bench } });
                }}>
                  {!player && <option value="">Choose player</option>}
                  {starters.map(p => <option key={p.player_code} value={p.player_code}>{p.web_name}</option>)}
                </select> : <strong>{player?.web_name ?? '—'}</strong>}
              </label>;
            })}
            {otherCaptain && canEdit && !rebuild && !strategy && <p>{comparing ? 'Current' : 'Proposed'} captain · {otherCaptain.web_name}
              {Number.isFinite(otherCaptain.expected_points) && <span className="font-mono"> ({points(otherCaptain.expected_points * (chip === '3xc' ? 3 : 2))} xP)</span>}</p>}
          </section>
          <section aria-labelledby="bench-title">
            <h2 id="bench-title">{chip === 'bboost' ? 'Scoring bench' : 'Bench order'}</h2>
            <ol className="xi-bench">
              {bench.map(p => <li key={p.player_code}>{playerCard(p, benchSlot(bench, p))}</li>)}
            </ol>
          </section>
        </aside>
      </div>
      <ErrorBoundary componentName="Matchday checklist">
        {canEdit && dialog === 'check' && <MatchdayHandoverModal onClose={() => setDialog(null)}
          liveData={liveData} starters={starters} bench={bench} deadline={deadline} replay={replay} label={label}
          week={comparing ? week : null} rebuild={rebuild} chip={chips[chip]} />}
      </ErrorBoundary>
      <ErrorBoundary componentName="Transfer breakdown">
        <TransferBreakdownModal isOpen={canEdit && dialog === 'plan'} onClose={() => setDialog(null)} week={week} replay={replay} synced={synced}
          players={proposal && dialog === 'plan' ? [...current.starters, ...current.bench, ...proposal.starters, ...proposal.bench] : null} />
      </ErrorBoundary>
    </div>
  );
}
