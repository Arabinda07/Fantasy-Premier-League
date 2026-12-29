# AGENTS.md

Instructions for coding agents working in this repository.

## System Architecture & Codebase Tiers
This repository houses two coexisting systems governed by the ratified [Project Constitution](CONSTITUTION.md):
1. **Tier 1 — FPL Dugout Production Engine**:
   - [`model/`](model/): 11-component point-prediction engine ($C_1 \dots C_{11}$), Bayesian shrinkage, fixture modeling, and MILP squad solver.
   - [`frontend/`](frontend/): React + Vite matchday cockpit and interactive workbench.
   - [`knowledge/`](knowledge/): Open Knowledge Format (OKF v0.2) specifications, dataset schemas, and computation contracts.
2. **Tier 2 & 3 — Archives & Legacy Scrapers (Quarantined)**:
   - Root scripts (`collector.py`, `global_scraper.py`, `getters.py`, `parsers.py`, `teams_scraper.py`): Historical data collectors. Do not refactor or modernize unless explicitly tasked.
   - [`positions.py`](positions.py): Holds the `element_type` mapping (`'1' -> 'GK'`).
   - `data/2016-17/` through `data/2025-26/`: Read-only backtesting vaults. Active runs consume only `data/2026-27/`.

## Context On-Demand (Read When Applicable)
- **Schema changes or data pipelines**: Consult verified schemas in [`knowledge/datasets/`](knowledge/datasets/index.md) (`players_raw.md`, `merged_gw.md`, `model-dataset.md`, `predictions.md`, `fixture-predictions.md`).
- **Any change to `model/` or `knowledge/`**: Follow [`.agents/rules/okf-discipline.md`](.agents/rules/okf-discipline.md) for ground-truth sources and verification gates.
- **Statistical models or solver invariants**: Consult [`knowledge/models/`](knowledge/models/index.md) (empirical Bayes $M_0=500$, Poisson clean sheet formulations, conjugate venue symmetry, FPL 50% profit retention formula).
- **Frontend UI components or styling**: Consult [`DESIGN.md`](DESIGN.md) for surface scopes, tokenized CSS variables, and the repeatable component catalog.
- **Copy, tooltips, chip advice, or error states**: Consult [`docs/voice-and-tone-guide.md`](docs/voice-and-tone-guide.md) and import shared tokens from [`frontend/src/constants/copyTokens.js`](frontend/src/constants/copyTokens.js).
- **Squad Advice & Manager Lineup Ground Truth**: Consult [`knowledge/datasets/manager-squad.md`](knowledge/datasets/manager-squad.md). NEVER assume local `current_squad.json` contains fresh human transfers without checking [`data/2026-27/actual_squad.json`](data/2026-27/actual_squad.json) or running `python scripts/sync_live_squad.py --entry-id <ID>`. Proposed solver transfers must NEVER mutate actual squad ground truth.

## Verification
Run these without asking, and fix what your change breaks:
- **Python / Model**: `pytest`, plus `python knowledge/references/attesters/verify_schema.py` and `verify_solver.py` (default to the GW2 fixtures).
- **Frontend** (inside `frontend/`): `npm test`, `npm run check-copy` and `npm run build`.
- **Knowledge / Spec**: `python scripts/validate_okf.py`.

## Engineering Standards

### 1. Model Code (`model/`)
- Type annotations on all new functions, and a `pytest` for non-trivial math.

### 2. Frontend Code (`frontend/`)
- Strict compliance with [`DESIGN.md`](DESIGN.md). New UI follows **Direction J, "Matchday Radio Wire"** ([`ROUND-2-CONTEXT.md`](ROUND-2-CONTEXT.md)): warm charcoal ground, cream/zinc letterforms, hierarchy through size and weight.
- Tokens only: use the CSS custom properties in `:root` of `frontend/src/styles/index.css`.
- No decorative borders, boxes, pills or badge stacks. Colour is allowed only for FDR 1–5 and up/down deltas, always paired with a number or arrow.
- `.surface-scope-*` classes are tab namespaces only, with no per-tab accent.
- Typography: Use `--font-mono` (`JetBrains Mono`, `font-feature-settings: 'tnum' 1`) for all telemetry, predictions, and metrics; use `--font-sans` (`Plus Jakarta Sans`) for interface chrome.
- Reciprocal Registration: When creating a new repeatable UI component or variant, document it in the [`DESIGN.md`](DESIGN.md) catalog in the same change. (`ComponentStudio.jsx` is the Forecaster tab, not a component registry.)

### 3. Legacy Scrapers & Root Scripts
- Surgical changes only. Respect existing style without introducing wildcard imports or unilateral refactoring.
