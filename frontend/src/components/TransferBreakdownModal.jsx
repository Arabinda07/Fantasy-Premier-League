import { CaretRight } from '@phosphor-icons/react';
import { Dialog } from './Controls';
import { PLAN_COPY } from '../constants/copyTokens';
import { linkedPlayer } from '../utils/playerComparison';
import '../styles/planner.css';

const money = value => Number.isFinite(value) ? '£' + value.toFixed(1) + 'm' : '—';

function MoveEvidence({ move, players }) {
  const out = linkedPlayer(players, move.out);
  const incoming = linkedPlayer(players, move.in);
  if (!out || !incoming || out.position !== incoming.position ||
      ![out.expected_points, incoming.expected_points].every(Number.isFinite)) return null;
  return <p>{out.web_name} projects <b className="font-mono">{out.expected_points.toFixed(1)}</b> pts,
    {' '}{incoming.web_name} <b className="font-mono">{incoming.expected_points.toFixed(1)}</b> pts before hits.
    {incoming.news && <> {incoming.web_name} · {incoming.news}</>}</p>;
}

export function PlanSummary({ week, synced, onCompare, selection, replay, players }) {
  const { moves, before, after, next, hit, bankBefore, bank, net_xp, gain, cost } = week;
  const comparable = Number.isFinite(gain) && Number.isFinite(week.hold_xp) && Number.isFinite(net_xp);
  const capped = before === 5 && week.gw < 38;
  return (
    <div className="plan-summary">
      <div>
        {moves.length ? <ul className="plan-moves">
          {moves.map((move, index) => {
            const pair = <><span>{move.out}</span><span><span aria-hidden="true">→</span><span className="sr-only"> replaced by </span></span><strong>{move.in}</strong></>;
            return <li key={index}>{onCompare
              ? <button type="button" onClick={event => onCompare(move, event.currentTarget)}
                  aria-expanded={selection?.pair?.inName === move.in && selection?.pair?.outName === move.out}
                  aria-controls={selection ? 'swap-review' : undefined}>
                  <span className="sr-only">Compare </span>{pair}<CaretRight aria-hidden="true" />
                </button>
              : pair}</li>;
          })}
        </ul> : <strong className="plan-hold">{before === 5 ? 'Hold at the five-transfer limit' : 'Keep your squad'}</strong>}
        {moves.length > 0 && <p>{!comparable ? PLAN_COPY.noComparison :
          <>Full plan <b className="font-mono">{gain > 0 ? '+' : ''}{gain.toFixed(1)} pts</b> vs holding <span className="font-mono">({week.hold_xp.toFixed(1)} pts)</span></>}</p>}
        {capped && <p>Waiting won’t earn a sixth transfer.</p>}
        {moves.length ? <details className="plan-reasons">
          <summary>{replay ? 'Plan and hold comparison' : 'Move now or wait?'}</summary>
          {players && moves.map(move => <MoveEvidence key={move.out} move={move} players={players} />)}
          <p>{!comparable ? 'A player difference alone can’t tell you how many points the team gains.'
            : gain > 0 ? 'The plan projects more points this week.'
            : gain < 0 ? 'Holding projects more points this week.' : 'Both options project the same points this week.'}</p>
          {hit > 0 && <p>Waiting avoids the hit.{Number.isFinite(net_xp) && ' It’s already included in the plan’s projection.'}</p>}
          {!replay && <p>Waiting gives you time to check team news before the deadline.</p>}
        </details> : !capped && week.gw < 38 && next > before && before != null &&
          <p>Waiting banks another free transfer for next week.</p>}
      </div>
      <div className="plan-impact">
        <p><strong className="font-mono">{Number.isFinite(net_xp) ? net_xp.toFixed(1) : '—'} pts</strong>
          <span>Projected{hit == null ? ' · Hit unknown' : hit ? <> after a <b className="font-mono">{hit}-point hit</b></> : ' · No hit'}</span></p>
        <dl>
          <div><dt>Bank</dt><dd>{bankBefore !== bank && money(bankBefore) + ' → '}{money(bank)}</dd></div>
          {cost != null && cost !== 0 && <div><dt>{cost > 0 ? 'Spend' : 'Saving'}</dt><dd>{money(Math.abs(cost))}</dd></div>}
          <div><dt>{synced ? 'Estimated' : 'Plan assumes'} <span className="font-mono">{before ?? '—'}</span> free {before === 1 ? 'transfer' : 'transfers'}</dt>
            <dd>{after ?? '—'} left{next != null && week.gw < 38 && ' · ' + next + ' next GW'}</dd></div>
        </dl>
      </div>
    </div>
  );
}

export default function TransferBreakdownModal({ isOpen, onClose, week, replay, synced, players }) {
  if (!isOpen || !week) return null;
  return (
    <Dialog isOpen onClose={onClose} variant="detail" aria-labelledby="breakdown-title">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title" id="breakdown-title">GW{week.gw} transfer plan</h2>
          <button type="button" className="modal-close-btn" data-dismiss>Close</button>
        </div>
        <div className="decision-body">
          <PlanSummary week={week} synced={synced} replay={replay} players={players} />
          {replay ? <p>{PLAN_COPY.replay}</p> : week.moves.length > 0 && <p>{PLAN_COPY.verify}</p>}
        </div>
      </div>
    </Dialog>
  );
}
