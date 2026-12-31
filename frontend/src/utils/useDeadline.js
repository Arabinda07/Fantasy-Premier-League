import { useEffect, useState } from 'react';
import { deadlineInIndia } from './lineup';

export default function useDeadline({ gameweek, season }, planning) {
  const [deadlines, setDeadlines] = useState();
  useEffect(() => {
    if (!planning) return;
    const controller = new AbortController();
    fetch('/api/deadlines', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
      .then(response => response.ok ? response.json() : {})
      .then(times => setDeadlines(times ?? {}))
      .catch(() => { if (!controller.signal.aborted) setDeadlines({}); });
    return () => controller.abort();
  }, [planning]);
  const deadline = deadlineInIndia(deadlines?.[gameweek], season);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [deadline]);
  return { deadline, ready: deadlines != null, passed: deadline && Date.parse(deadlines[gameweek]) <= now };
}
