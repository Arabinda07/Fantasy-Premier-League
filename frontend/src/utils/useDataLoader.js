import { useEffect, useState } from 'react';
import { forgetJson, getLatestMatchdayData, loadJson } from './loadLatestMatchday.js';

const datasets = {
  scout: ['players_full'],
  transfers: ['players_full'],
  rivals: ['players_full'],
  market: ['players_full'],
  fixtures: ['fixtures_all', 'teams_all'],
  math: ['players_full', 'accuracy_metrics'],
  vault: ['historical_vault'],
};

async function load(tab) {
  if (tab === 'initial') return getLatestMatchdayData();
  const entries = await Promise.all(datasets[tab].map(async name => [name, await loadJson(name)]));
  return Object.fromEntries(entries);
}

export default function useDataLoader(tab) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const required = tab === 'initial' || Boolean(datasets[tab]);

  useEffect(() => {
    if (!required) return;
    let current = true;
    load(tab).then(
      data => { if (current) setResult({ tab, attempt, data }); },
      error => { if (current) setResult({ tab, attempt, error }); },
    );
    return () => { current = false; };
  }, [tab, attempt, required]);

  const ready = required && result?.tab === tab && result.attempt === attempt;
  return {
    data: ready ? result.data : null,
    error: ready ? result.error : null,
    isLoading: required && !ready,
    retry: () => {
      datasets[tab]?.forEach(forgetJson);
      setAttempt(n => n + 1);
    },
  };
}
