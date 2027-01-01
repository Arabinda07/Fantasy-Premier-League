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
  return <p>{out.web_name} <b className="font-mono">{out.expected_points.toFixed(1)}</b> →{' '}
    {incoming.web_name} <b className="font-mono">{incoming.expected_points.toFixed(1)}</b> pts before hits.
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
                  aria-controls={selection?.pair?.outName === move.out ? 'swap-review' : undefined}>
                  <span className="sr-only">Compare </span>{pair}<CaretRight aria-hidden="true" />
                </button>
              : pair}</li>;
          })}
        </ul> : <strong className="plan-hold">Hold</strong>}
        {moves.length > 0 && <p>{!comparable ? PLAN_COPY.noComparison :
          <>Full plan <b className="font-mono">{gain > 0 ? '+' : ''}{gain.toFixed(1)} pts</b> vs holding <span className="font-mono">({week.hold_xp.toFixed(1)} pts)</span></>}</p>}
        {capped && <p>5 FT limit reached</p>}
        {moves.length ? <details key={week.gw} className="plan-reasons">
          <summary>{replay ? 'Plan vs hold' : 'Now or wait?'}</summary>
          {bankBefore != null && bankBefore !== bank && <p>Starting bank <b className="font-mono">{money(bankBefore)}</b>
            {cost != null && cost !== 0 && <> · {cost > 0 ? 'Spend' : 'Saving'} <b className="font-mono">{money(Math.abs(cost))}</b></>}</p>}
          {players && moves.map(move => <MoveEvidence key={move.out} move={move} players={players} />)}
          {week.gw < 38 && before != null && <p>Holding leaves <b className="font-mono">{Math.min(5, before + 1)}</b> free {before === 0 ? 'transfer' : 'transfers'} next week.</p>}
          {hit > 0 ? <p>Waiting avoids the hit.</p>
            : replay && <p>Team totals depend on starters and captain.</p>}
        </details> : !capped && week.gw < 38 && next > before && before != null &&
          <p>Bank 1 FT</p>}
      </div>
      <div className="plan-impact">
        <p><strong className="font-mono">{Number.isFinite(net_xp) ? net_xp.toFixed(1) : '—'} pts</strong>
          <span>Expected{hit == null ? ' · Hit unknown' : hit ? <> after <b className="font-mono">{hit}-point hit</b></> : ' · No hit'}</span></p>
        <dl>
          <div><dt>{moves.length ? 'Bank after moves' : 'Bank'}</dt><dd>{money(bank)}</dd></div>
          <div><dt>{synced ? 'Estimated' : 'Assumes'} <span className="font-mono">{before ?? '—'}</span> FT</dt>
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
