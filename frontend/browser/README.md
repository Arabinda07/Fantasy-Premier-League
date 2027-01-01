# Matchday verification

Run these commands from `frontend/` after `npm ci`. Use the pinned Playwright Chromium build on Windows for pixel comparisons. Install that browser with `npx playwright install chromium` if it is missing.

| Command | Purpose |
| --- | --- |
| `npm test` | Fast data, worker and rendered component checks |
| `npm run check-copy` and `npm run lint` | Copy and code checks |
| `npm run test:browser` | Chromium interaction, recovery, accessibility and screenshot checks on port 5184 |
| `npm run test:performance` | Production build and a separate Chromium profile on port 4189 |

The browser suite uses the latest local demo week, a fixed date in December 2026, local variable fonts, mocked FPL endpoints and synthetic connected manager IDs. The Planner hit test supplies its own move. No live account is required. Run against the checked-out app with no other edits in progress. The profile uses real resource timings. Compare several runs on the same machine before acting on a change in timing.

## Screenshot review

The 56 Windows images in [baselines/win32](baselines/win32) are **candidates pending owner review**. A passing comparison establishes repeatability only. Each width covers seven tabs and seven dialogs at a height of 844 CSS pixels. The suite checks layout and focus at 320px with 200% root text as a separate stress case. Axe runs at 360 and 1440px. Intentional scrolling within the fixture matrix is allowed.

The default run never updates snapshots. Inspect the expected, actual and difference images in `test-results/` on failure. For an intentional change, regenerate only the affected widths, for example with `npm run test:browser -- surfaces --grep 390px --update-snapshots=changed`. Review changes before accepting them. A new data publication may change the demo week and require an explicit fixture and image refresh. Do not update snapshots to silence a regression.

## Performance and usability

The profile caps decoded initial JavaScript at 305,000 bytes, close to the pre-wave build. It also checks that data paths are not fetched twice on the measured tab sequence and that unexpected layout shifts sum to less than 0.1. The latter is a smoke check, not field CLS. The manager tests log total sync time including player loading and a separate worker round trip using the shared player snapshot. Playwright timings include browser automation overhead.

Before the first P0 layout pass, a separate reviewer scored four questions using ten points each on the 390px and 1440px opening screenshots. The GW18 proposals were Barry to João Pedro and Calafiori to Hume (10), the assumed hit was four points (10), the remaining balance was £1.0m (9), and confirmation of transfers, captain and bench belongs on official FPL (10). The adjacent £1.7m rolling balance required a second look at the column heading. This 39/40 assessment uses a provisional rubric. The original 23/40 rubric was unavailable.

The P0 pass refreshed 48 candidate images after changes to navigation, Lineup, Forecaster and scouting. At 390 × 844 the mobile test checks that the first player begins within 300px, the XI fits above the bottom navigation and at least six forecast rows fit on screen. Fixed navigation appears partway down full-page phone captures. Scroll in the browser to check the content beneath it. The transfer names and confirmation reminder now follow the formation on phones.

For human verification, give a manager ten seconds on the opening view, hide it and ask those four questions without hints. Record time, device and unaided answers separately. Keyboard emulation and automated accessibility rules cannot verify screen-reader speech or physical mobile keyboard behaviour.
