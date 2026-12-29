# Implementation plan

Keep the matchday and manager contracts. Audit the solver payload before atomic export, quarantine failed artifacts, propagate stage failures and serialize workflow pushes. Isolate writers under pytest temporary roots. Limit the API to manager sync.

Serve static JSON and a gameweek manifest from public/data. Fetch per route, retry failures and discard stale worker results. Split views and remove unused public exports. Roll back frontend, data paths and exporters together if the build or matchday contract fails.
