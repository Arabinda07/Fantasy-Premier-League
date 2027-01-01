# Matchday redesign · 1 January 2027

Publish each verified stage separately. Start the next session by checking the latest GitHub master, its Vercel deployment and this handoff. Preserve scheduled data updates and existing local edits.

## P0 · Navigation, Lineup and Forecaster

Published at c66d71fcc2. Vercel reported success. Use this GW19 version as the integration base. Earlier local GW18 checkpoints contain older forecasts and copy.

## P1.1 · Planner and transfer review

Open a proposed move to compare replacements in the same position. Explore alternatives opens general search. Changing weeks clears the comparison. The shared review keeps the remaining balance visible and moves starting bank and spend or saving into the comparison disclosure. Missing hold projections stay explicit.

GW19 unit tests, lint, copy check, build and seven targeted browser checks passed. Refreshed the eight Planner and transfer review screenshot candidates.

## P1.2 Prices and P1.3 Rivals

Prices separates squad, transfer targets and market. Rivals follows the selected manager and initially shows three unique picks per side. All picks contribute to the swing. Shared captaincy appears once.

## P2.1 Fixtures

Reading the table explains the scale, venues, swings and double or blank rules. All 38 opens at the selected week and keeps the five-week average window. The 390px test covers keyboard access and the sticky team column.

## P2.2 Match preview · 1 January 2027

Match results and clean sheet chances stay visible. Expected goals and scoring chances open separately from the score matrix. Missing probabilities stay unavailable and a published zero remains visible. The 360px test checks both primary sections fit, keyboard expansion and independent score visibility.

This release combines P1.2 through P2.2 on the published GW19 frontend at 0d412ff0. Only frontend source, tests, screenshot candidates and documentation are in scope. Unit tests, lint, copy, build and 30 browser cases passed. All five layout cases passed again with screenshot updates disabled. The production profile recorded 282,711 decoded initial JS bytes, no repeated data requests and zero unexpected shifts. The detector referenced in DESIGN.md was absent.

Start the next session from the latest GitHub master. Check Vercel and scheduled gameweek changes first. The local integration checkout has separate history and must never replace master.
