# Engineering Journey & Lessons Learned Log

This document tracks the phased rebuild of the Fantasy Premier League (FPL) points-prediction model from Excel into Python, along with an explicit log of architectural decisions, mistakes, gotchas, and guidelines to ensure errors are never repeated in future phases.

---

## Roadmap & Phase Status

| Phase | Description | Status | Key Deliverables |
|---|---|---|---|
| **Phase 1** | **Data Pipeline** | **COMPLETE** | `understat.py`, `fbref.py`, `model/rolling_form.py`, `model/build_dataset.py`, test suite (19 unit tests), `model_dataset.csv` |
| **Phase 2** | **Point-Prediction Engine** | **COMPLETE** | `model/prediction_engine.py`, `model/test_prediction_engine.py` (12 unit tests, 31 total passing tests), `predictions.csv` with full 11-component breakdown |
| **Phase 3** | **Fixture & Form Adjustment** | **COMPLETE** | `model/fixture_engine.py`, `model/test_fixture_engine.py` (11 unit tests, 63 total passing tests across repo), `fixture_predictions.csv` with opponent & venue multipliers, form blending, and DGW/BGW support |
| **Phase 4** | **Squad Optimization Solver** | *Next* | Linear Programming (ILP) solver for 15-man squad, captaincy, bench order, weekly transfers under budget constraints |
| **Phase 5** | **Excel Sync / Output** | *Pending* | Automated export to `.xlsx` / `.xlsm` formats via `openpyxl` |

---

## Milestone 1: Adversarial Remediations Summary (Completed)

1. **Empirical Bayes Prior Shrinkage (`model/prediction_engine.py`)**:
   - Small sample size players (e.g. Max Dowman, 152 mins) shrank raw per-90 rates toward positional league priors ($M_0 = 500.0$ mins).
   - Formula: $\text{rate}_{\text{adj}} = \frac{M}{M + M_0} \text{rate}_{\text{raw}} + \frac{M_0}{M + M_0} \text{Prior}(\text{POS})$.
   - Positional baselines: FWD (xG 0.35, xA 0.15, DC 2.0), MID (xG 0.15, xA 0.15, DC 4.0), DEF (xG 0.05, xA 0.05, DC 8.0), GK (xG 0.0, xA 0.0, DC 1.0).
   - Dowman's raw $xG90$ dropped from $0.7046 \to 0.2793$, dropping projected baseline $xP$ from $7.07 \to \sim 4.2$ (and $4.06\text{ xP}$ fixture-adjusted).

2. **Exact Discrete $C_{10}$ Goals Conceded Expectation (`model/prediction_engine.py`)**:
   - Replaced binary approximation for $GC \ge 2$ with exact Poisson expectation:
     $$\mathbb{E}[\text{Penalty}] = -\sum_{m=1}^5 m \left(P(X = 2m) + P(X = 2m + 1)\right)$$
   - Correctly accounts for multiple points lost in heavy defeats (4 GC = -2 pts, 6 GC = -3 pts).

3. **Robust Full-Name Reconciliation for FBref (`model/build_dataset.py`)**:
   - Added unicode text normalization (`normalize_name`) and mapping via `players_raw.csv` and `player_idlist.csv` (`first_name + ' ' + second_name`).
   - Ensures FBref starts, subs, and unused subs match to Opta/FPL player codes without dropping rows.

4. **Starter Minutes Proration (`model/prediction_engine.py`)**:
   - Estimated average minutes per start: $\text{mins\_per\_start} = \min(90.0, \max(45.0, \text{total\_minutes} / \text{starts}))$.
   - Scaled attacking active ratio: $\text{active\_ratio} = P(\text{Start}) \times \frac{\text{mins\_per\_start}}{90.0} + P(\text{Sub}) \times \frac{20.0}{90.0}$.

---

## Phase 3 Implementation & Hardening Summary (Completed)

1. **`model/fixture_engine.py`**:
   - **Form Blending with Sample-Size Shrinkage**: Short-form rates (last 6 GWs) blended via $\alpha_{\text{eff}} = \alpha \times \frac{M_{\text{short}}}{M_{\text{short}} + 270.0}$ preventing noisy substitute cameos from inflating projections.
   - **Promoted Team Baseline Priors**: Defaults to $1.05\text{ xG90}$ and $1.80\text{ xGC90}$ for promoted sides lacking historical PL data, accurately valuing captaincies against promoted defenses.
   - **Conjugate Symmetric Venue Factors**: Enforces exact mathematical goal conservation ($\mathbb{E}[\text{Scored}] \equiv \mathbb{E}[\text{Conceded}]$) with conjugate pairs $1.08 \longleftrightarrow 0.9259$.
   - **Dynamic Goalkeeper Save Scaling**: Scales $C_3$ expected saves by $(\text{Opp\_xG90} / \text{League\_Avg\_xG})^{0.65} \times \text{Venue\_Defense}$ so budget goalkeepers facing high-shot volume are accurately valued.
   - **Fixture-Scaled Bonus ($C_6$) and DC ($C_{11}$)**: Attack multipliers scale bonus point probability ($\text{Attack\_Mult}^{0.75}$), while opponent attacking pressure scales defensive contribution volume.
   - **DGW Rotation Dampening**: Applies $0.90\times$ fatigue/rotation decay on Match 2 for outfield players and accurately reports total expected starts.
   - Output: `data/<season>/fixture_predictions.csv` with full 11-component breakdowns and fixture metadata.

2. **Automated Unit Tests**:
   - 12 unit tests in `model/test_fixture_engine.py` covering blending weights, promoted priors, goal conservation, GK save scaling, bonus/DC scaling, and DGW handling.
## Phase 4 Implementation & Cross-Phase Hardening (Completed)

1. **`model/solver.py`**:
   - **Integer Linear Programming (MILP / ILP)** engine powered by `pulp` (CBC solver).
   - **15-Man Squad Selection**: Enforces exact positional quotas (2 GK, 5 DEF, 5 MID, 3 FWD), £100.0M budget constraint, and maximum 3 players per Premier League club.
   - **11-Man Starting XI & Formation Optimization**: Dynamically selects the highest expected points lineup satisfying all valid formations (min 3 DEF, min 2 MID, min 1 FWD).
   - **Captain ($2\times \text{xP}$) & Vice-Captaincy**: Optimizes captain and vice-captain selection from starting XI.
   - **FPL Strategic Chips**: Full mathematical modeling of Bench Boost (`'bboost'`), Triple Captain (`'3xc'`), Free Hit (`'freehit'`), and Wildcard (`'wildcard'`).
   - **FPL Selling Price Mechanics**: 50% profit retention formula ($\text{purchase} + \lfloor (\text{current} - \text{purchase})/2 \rfloor$) prevents phantom cash distortions.
   - **Bench Ordering**: Standard FPL order with backup GK in slot 1 and outfield bench players ordered descending by expected points for auto-substitutions.
   - **Weekly Transfer Optimizer**: Solves transfer in/out decisions factoring in Free Transfers ($1\dots 5$) and $-4\text{ pt}$ hit penalties.
   - **Terminal ASCII Pitch Layout**: Visualizes starting XI formation and bench layout.

2. **Cross-Phase Remediations in `model/prediction_engine.py`**:
   - **Cold-Start Playing Priors**: Assigns price-based starting probabilities ($0.85$ for $\ge \pounds 9.0\text{M}$, $0.70$ for $\ge \pounds 7.0\text{M}$, $0.45$ for $\ge \pounds 5.5\text{M}$) for new transfers with 0 historical PL minutes.
   - **Disciplinary Yellow/Red Correction**: Corrected yellow card expectation $\max(0, \text{yc90} - 2 \times \text{rc90})$ to eliminate double penalties on 2-yellow red cards.

## Phase 5 Implementation Summary (Completed)

1. **`model/excel_exporter.py`**:
   - **Multi-Tab Excel Workbook Generator** powered by `openpyxl`.
   - **5 Dedicated Sheets**:
     - `Summary Dashboard`: Executive KPI cards (Total Projected xP, Squad Spend, Remaining Bank, Formation), starting XI pitch layout with Captain/Vice badges, and ordered bench table.
     - `Optimal Squad`: 15-player squad table with role, position, name, team, cost, opponent, venue, FDR, expected points, and key scoring component contributions ($C_3, C_6, C_7, C_8, C_9$).
     - `GW Predictions`: Full league player ranking with all 11 component point breakdowns ($C_1 \dots C_{11}$) and playing probabilities ($P(\text{Start}), P(\text{App}), P(60+)$).
     - `Fixtures & Ratings`: Team attack/defense strengths (xG90, xGC90) and gameweek fixture matchups with difficulty ratings.
     - `Form & Underlying Stats`: Short-form vs long-form comparison and underlying Understat/FBref metrics.
   - **Professional Formatting**:
     - Dark Navy (`#1E293B`) headers with bold white text.
     - Emerald pitch accents (`#0F766E`), soft green starter highlights (`#F0FDF4`), and amber captain badges (`#FEF3C7`).
     - Number formatting: Currency as `£#,##0.0"M"`, xP as `0.00`, rates as `0.000`, probabilities as `0.0%`.
     - Frozen panes and auto-fitted column dimensions across all sheets.
   - Output: `data/<season>/fpl_model_output_<season>_gw<GW>.xlsx`.

2. **Automated Unit Tests**:
   - 4 unit tests in `model/test_excel_exporter.py` verifying sheet generation, KPI metrics, optimal squad sum formulas, and player prediction rankings.
   - **84 total unit tests** passing across the entire repository.

## Advanced Strategy & Live Matchday Management Layer (Completed)

1. **`model/solver.py` (Multi-Gameweek Horizon Lookahead)**:
   - **Time-Expanded MILP Formulation**: Replaces single-gameweek myopia with a 3-to-5 gameweek lookahead optimization using temporal discounting ($\gamma = 0.90$).
   - **Inter-Temporal Constraints**: Enforces squad continuity ($x_{i,t} = x_{i,t-1} + u_{i,t} - v_{i,t}$), free transfer evolution ($1 \dots 5$), selling price profit mechanics, and bank balance conservation across time.
   - Eliminates transfer churn into short-term enablers.

2. **`model/chip_optimizer.py` (Strategic Chip Timing Optimizer)**:
   - **DGW & BGW Schedule Scanner**: Detects double and blank gameweeks across all 38 fixture rounds.
   - **Chip Value Deltas**: Computes expected value gains for Triple Captain ($\Delta_{\text{3xC}}$), Bench Boost ($\Delta_{\text{BB}}$), Free Hit ($\Delta_{\text{FH}}$), and Wildcards 1 & 2 ($\Delta_{\text{WC}}$).
   - Generates season-long chip deployment roadmap.

3. **`model/live_manager.py` (Live Matchday Manager & Decision Cockpit)**:
   - Ingests current squad codes, bank balance, and free transfers.
   - Filters live injury/status flags (`'a'`, `'d'`, `'i'`, `'s'`) from `players_raw.csv`.
   - Generates immediate action recommendations (Roll vs Free Transfer vs Hit), Starting XI lineup, captaincy, vice-captaincy, ordered bench, and multi-GW transfer roadmap.
   - Writes out live Excel workbook (`fpl_matchday_live_gw<GW>.xlsx`) and JSON state (`fpl_matchday_live_gw<GW>.json`).

4. **Automated Unit Tests**:
   - `model/test_multi_horizon.py`: Verifies multi-GW squad continuity and time-discounted optimization.
   - `model/test_chip_optimizer.py`: Verifies DGW/BGW detection and chip schedule profiles.
   - `model/test_live_manager.py`: Verifies live manager execution and injury dampening.
   - **90 total unit tests** passing across the entire repository.

---


## Mistakes, Failures & Lessons Learned Log (DO NOT REPEAT)

### 1. Cross-Season ID Drift (`element` vs `code`)
* **Mistake**: When combining `merged_gw.csv` rows across two seasons (e.g. 2024-25 and 2025-26), grouping was initially done by `element`.
* **Why it failed**: In FPL, the `element` ID is season-specific and reassigned every summer. `element=3` was Karl Hein in 2025-26, but a different player in 2024-25. This caused cross-season stats to silently contaminate different players.
* **Resolution**: In `_load_merged_gw_with_code`, always join each season's `merged_gw.csv` to that season's `players_raw.csv` on `element == id` to attach the permanent Opta/FPL `code`. All cross-season grouping must be keyed on `player_code`.

### 2. Double Gameweeks & Row Count vs. Calendar Gameweek Window
* **Mistake**: Assuming a player has at most 1 row per gameweek number and slicing by row count (e.g. `tail(6)`).
* **Why it failed**: In official FPL, postponed matches are rescheduled into Double Gameweeks (DGW). In DGW33 and DGW36 of 2025-26, Manchester City played 2 fixtures in a single gameweek, producing 2 fixture rows with `GW=33` in `merged_gw.csv`. Slicing by row count took 6 match rows instead of 6 calendar gameweeks (450 mins over 7 fixtures vs 6 GWs).
* **Resolution**: Windowing must always use unique calendar gameweek sets (`GW.isin(cutoff_gws)`), and all rates must normalize by exact minutes played (`rate = stat / (minutes / 90.0)`). In Phase 2/3, point prediction treats fixture count per gameweek explicitly.

### 3. Player-Level Minutes Proration in Team Stats (`xGC`)
* **Mistake**: Assuming `expected_goals_conceded` in player match rows was an identical team-wide constant per match and taking `first()`.
* **Why it failed**: FPL prorates `expected_goals_conceded` according to the minutes a player was on the pitch. A substitute playing 18 minutes had `xGC = 0.21`, while the 90-minute starter had `xGC = 1.70`. Taking `first()` selected whichever player appeared first in the file (often a bench player with 0.0 or 0.21).
* **Resolution**: To extract the full match-level team xGC from player data, take `max()` across players on that team for that fixture (the 90-minute player reflects the full match xGC).

### 4. JavaScript Variable Parsing in Scrapers
* **Mistake**: In `understat.py`, splitting raw script contents on `=` directly without line-by-line isolation.
* **Why it failed**: When multiple JavaScript assignments existed inside the same `<script>` block, splitting on all `=` broke subsequent variables.
* **Resolution**: Split script text by `\n` lines first, then use `split('=', 1)` to only split on the first assignment operator per line.

### 5. `NaN` Poisoning in Pandas Series `.get()` Lookups
* **Mistake**: Using `float(player.get(key, 0.0) or 0.0)` to read values from a pandas Series.
* **Why it failed**: In pandas, if a key exists in the Series index with a missing value (`np.nan`), `player.get(key, default)` returns `np.nan`, not the default. In Python, `bool(np.nan)` is `True`, so `np.nan or 0.0` evaluates to `np.nan`. When passed into mathematical expressions, `nan` poisoned the entire sum, and `max(0.0, nan)` evaluated to `0.0`.
* **Resolution**: Use a dedicated `_safe_float(val, default=0.0)` helper that checks `math.isnan(f)` on all converted numbers.

### 6. Division by Zero on Inactive Players
* **Mistake**: Inactive players (reserve goalkeepers, unselected youth) with 0 minutes played produce `ZeroDivisionError` or `NaN` when calculating per-90 rates.
* **Resolution**: Guard all rate calculations with `if minutes > 0 else 0.0`. Add dedicated test cases (e.g., `TestZeroMinutesPlayer`) verifying that 0-minute players cleanly return `0.0` for all per-90 metrics.

### 7. Small-Sample Over-Projection (The Dowman Anomaly)
* **Mistake**: Applying linear raw rates on players with minimal minutes (e.g. 152 mins, 1 start) resulting in unrealistically inflated projections ($7.07\text{ xP}$).
* **Why it failed**: Without sample size shrinkage, outlier performances over 1 or 2 matches project as unsustainable season-long superstars.
* **Resolution**: Apply Empirical Bayes prior shrinkage with $M_0 = 500.0$ minutes toward positional league baselines (`POSITIONAL_PRIORS`), and scale active ratios by average minutes per start.

### 8. Lookahead Horizon CSV Overwrite Race Condition
* **Mistake**: When `live_manager.py` looped through lookahead horizon steps ($t = 0 \dots H-1$), `predict_gameweek_fixtures` was invoked with default `save_csv=True` on every step.
* **Why it failed**: Step $t=0$ wrote GW2 to `fixture_predictions.csv`, but step $t=2$ subsequently overwrote the file on disk with GW4 fixtures (e.g. Man Utd vs Man City in GW4). Any subsequent script reading `fixture_predictions.csv` from disk saw GW4 matchups instead of GW2.
* **Resolution**: In `live_manager.py`, pass `save_csv=(step == 0)` so only the active target gameweek writes to disk. In `fixture_engine.py`, also save versioned `fixture_predictions_gw{gw}.csv` to isolate gameweeks permanently.

### 9. Missing Live Injury / Availability Filter in Core Solver (`prepare_solver_dataframe`)
* **Mistake**: `prepare_solver_dataframe` in `model/solver.py` was evaluating raw historical per-90 rates without applying live FPL injury status flags (`status = 'i'`, `'s'`, `'u'`).
* **Why it failed**: Injured players (e.g., Ekitiké with Achilles injury, Kroupi.Jr with Foot injury, Timber with Groin injury) had positive historical xP and were selected into the optimal squad despite being unavailable.
* **Resolution**: Wire `apply_rotation_dampening` directly into `prepare_solver_dataframe()` in `model/solver.py`, automatically mapping any player with `status in ('i', 's', 'u')` or `chance_of_playing == 0` to $\text{xP} = 0.0$ so they can never enter any optimal solution.

### 10. Web Name Identifier Collisions (Duplicate Player Names in FPL)
* **Mistake**: Resolving player locks by bare string `web_name` (e.g., `'Palmer'`, `'Davies'`) when multiple active players in the league share the exact same surname.
* **Why it failed**: `'Palmer'` matched both Cole Palmer (£9.5M, Chelsea) and Palmer (£4.0M, Ipswich); `'Davies'` matched Ben Davies (£4.0M, Spurs) and Davies (£4.0M, Liverpool), causing constraint binding errors.
* **Resolution**: Always resolve player locks using unique permanent Opta/FPL integer `code` (`player_code`) or explicitly disambiguate via `(team, web_name)`.

### 11. Fixture Cannibalization Blindness in Independent Solvers
* **Mistake**: Selecting multiple defensive assets from opposing teams in the exact same match (e.g., 5 players across Sunderland vs. Fulham).
* **Why it failed**: Standard expected points models treat player match distributions independently, ignoring that opposing clean sheets are mutually exclusive events.
* **Resolution**: Enforce an automated cross-fixture correlation check and cap total squad exposure to any single fixture to a maximum of 2–3 players.

---

## Elite Enhancements Layer Implementation (Completed)

1. **`model/set_pieces.py` (Set-Piece & Penalty Specialist Hierarchy)**:
   - Ingests official FPL PK, Direct FK, and Corner/Indirect FK taker orders (1/2/3).
   - Computes baseline penalty goal equity ($\Delta \text{xG}_{\text{PK}} = 0.79 \times 0.78 \times \lambda_{\text{PK}}$) added to $C_8$ and corner/FK assist equity added to $C_7$.

2. **`model/ownership_engine.py` (Effective Ownership & Game Theory Engine)**:
   - Models top-10k Effective Ownership ($\text{EO} = \text{Ownership} + \text{Captaincy} + \text{3xC}$).
   - Implements configurable strategy utility functions:
     - `'pure_xp'`: Raw expected points (neutral).
     - `'rank_protect'`: Shields against high-EO talismans ($\text{EO} > 100\%$).
     - `'differential_chase'`: Rewards high-ceiling differentials ($\text{EO} < 20\%$).

3. **`model/price_predictor.py` (Price Change & Team Value Forecaster)**:
   - Tracks net transfer velocity $\Delta T = \text{transfers\_in\_event} - \text{transfers\_out\_event}$.
   - Classifies market movement into 5 discrete alert tiers: `RISING_LOCK`, `RISING_ALERT`, `STABLE`, `FALLING_ALERT`, `FALLING_LOCK`.

4. **`model/rotation_intelligence.py` (Rotation & Tactical Hazard Engine)**:
   - Models midweek European turnaround congestion decay ($\le 3\text{ days rest} \to 0.82\times$ hazard for rotation-heavy clubs like Man City/Liverpool).
   - Evaluates sub-60-minute hook vulnerability and news availability dampening ($75\% \to 0.75, 50\% \to 0.40$).

5. **`model/matchup_intelligence.py` (Matchup Intelligence & Tactical Archetypes)**:
   - Formulates Empirical Bayesian Head-to-Head attacking multipliers with $M_{\text{H2H}, 0} = 270.0\text{ mins}$ shrinkage.
   - Evaluates opponent defensive line depth and transition vulnerability (High-Line $1.15\times$ for transition playmakers like Palmer vs Brighton).
   - Enriches point predictions dynamically across all solvers and live matchday tools.

6. **Manager Locks, Exclusions & Captaincy Overrides Infrastructure**:
   - Added `--lock-players`, `--exclude-players`, `--captain`, and `--vice-captain` CLI arguments to `model/solver.py` and `model/live_manager.py`.
   - Formulates hard ILP binary constraints for exact tactical customization without breaking global optimality.
   - Automated unit tests in `model/test_matchup_intelligence.py` and `model/test_solver.py`.
   - **134 total unit tests** passing across the entire repository with 0 regressions.

---

## Live Data Pipeline Automation Engine (Completed)

1. **`model/pipeline_automation.py` (Unified Multi-Stage Orchestrator)**:
   - **5-Stage Automated Pipeline**: Connects API sync, price velocity tracking, historical data rebuild, 11-component point predictions, fixture scaling, and multi-horizon MILP solving into a single executable workflow.
   - **4 Execution Modes**:
     - `sync`: Fast daily sync — API fetch + price delta + dataset rebuild + predictions + solver (~30s).
     - `full`: Complete post-gameweek rebuild — player histories + `merged_gw.csv` + dataset + predictions + solver.
     - `predictions_only`: Re-run projections and fixture engine without network calls or solver.
     - `solver_only`: Re-run MILP solver and export without re-predicting.
   - **Automatic Gameweek Detection**: Resolves current/next GW and deadline from FPL API events, with offline fallback to local `fixtures.csv`.
   - **Daily Price Velocity Tracker**: Records timestamped snapshots to `data/<season>/price_history/<date>.csv` with net transfer delta ($\Delta T$) and 5-tier alert classification (`RISING_LOCK`, `RISING_ALERT`, `STABLE`, `FALLING_ALERT`, `FALLING_LOCK`).
   - **Offline Resilience**: Graceful fallback to local cached data when FPL API is unavailable.
   - **Scheduler Daemon**: `--daemon --interval-hours 6` for autonomous background execution with configurable iteration limits.
   - **Rich CLI Interface**: Full argparse CLI with `--season`, `--gw`, `--mode`, `--bank`, `--ft`, `--horizon`, `--strategy`, `--offline`, `--daemon`, `--interval-hours`, `--max-iterations`.

2. **Automated Unit Tests (`model/test_pipeline_automation.py`)**:
   - 14 unit tests covering gameweek detection, price velocity snapshotting, sync mode execution, solver-only mode, predictions-only mode, error handling, and data structure validation.
   - **148 total unit tests** passing across the entire repository with 0 regressions.

---

## Next-Gen Alpha Engine: Dixon-Coles Match Simulator & Phase B Live Sync (Completed)

1. **`model/match_simulator.py` (Bivariate Dixon-Coles & Monte Carlo Match Engine)**:
   - **Dixon-Coles Low-Scoring Dependency Formulation**:
     $$\tau_{\lambda, \mu}(x, y) = \begin{cases}
     1 - \lambda \mu \rho & x=0, y=0 \\
     1 + \lambda \rho & x=0, y=1 \\
     1 + \mu \rho & x=1, y=0 \\
     1 - \rho & x=1, y=1 \\
     1 & \text{otherwise}
     \end{cases}$$
     with $\rho = -0.05$, capturing joint scoreline dependencies and low-draw empirical distributions.
   - **Exact Discrete $(11 \times 11)$ Matrix Analytics**: Generates normalized joint probability grids for Home Win, Draw, Away Win, Home Clean Sheet, Away Clean Sheet, Both Teams To Score (BTTS), Over/Under 2.5 goals, and ranked top scorelines.
   - **Vectorized 10,000-Run Monte Carlo Simulation**: Attributes simulated goals and assists via multinomial softmax sampling over player $xG90$ and $xA90$ active ratios.
   - **True BPS Allocation**: Simulates match event BPS scores (goals, assists, clean sheets, saves, DC, yellow/red cards) and allocates official 3, 2, 1 bonus points.
   - **Player Probability Distributions**: Calculates Mean ($\mathbb{E}[\text{xP}]$), Standard Deviation ($\sigma$), Floor (p10), Median (p50), Ceiling (p90), and Haul Probability ($P(\text{Points} \ge 10)$).
   - Automated unit tests: `model/test_match_simulator.py` (7 unit tests).

2. **`model/live_sync.py` (Phase B Direct Ingestion & Live Sync)**:
   - **1-Click FPL Entry ID & Mini-League Ingestion**: Ingests manager profile, overall rank, bank balance, team value, 15-player picks, captaincy, and active chip directly from FPL REST API.
   - **Opta/FPL Permanent Code Reconciliation**: Automatically maps season-specific FPL `element` IDs to permanent `player_code` values using `data/<season>/players_raw.csv`.
   - **Transfer History & Dynamic FT Calculation**: Tracks rolling free transfers ($1\dots 5$).
   - **Mini-League Rival Threat Matrix**: Ingests mini-league standings and competitor squads for direct differential analysis.
   - **Offline Resilience & Disk Caching**: Stores JSON snapshots in `data/<season>/cache/` with graceful fallback when offline.
   - Automated unit tests: `model/test_live_sync.py` (7 unit tests).

3. **`model/live_manager.py` Integration**:
   - Added `--team-id` and `--league-id` parameters for automated 1-click live decision cockpit execution.
   - Verified end-to-end live sync on Entry ID 12345 with automatic formation solve, multi-horizon transfer trajectory, and live briefing.
   - **173 total unit tests** passing across the entire repository with 0 regressions.

---

## Next-Gen Alpha Engine: Milestone 2 & Milestone 3 (Completed)

1. **`model/minutes_model.py` (Continuous Minutes Hazard & Survival Engine - Milestone 2)**:
   - **Three-Regime Survival Decomposition**: Deconstructs playing time into Starter ($T_{\text{start}} \in [1, 95]$), Substitute ($T_{\text{sub}} \in [5, 35]$), and DNP ($T = 0$) regimes.
   - **Continuous Probability Outputs**:
     - $\mathbb{P}(\text{Mins} \ge 60)$: Clean Sheet & 2-appearance-point qualification probability.
     - $\mathbb{P}(\text{Pre-60 Hook Hazard})$: Calibrated logistic hazard function for tactical substitutions prior to minute 60.
     - $\mathbb{P}(\text{Mins} = 0)$: DNP probability driving auto-sub bench activation.
     - $\mathbb{E}[\text{Mins}]$: Overall expected playing minutes.
   - **Hazard Adjustment Features**: Recent 6-GW start rate, European congestion ($\le 3$ days rest $\to 0.82\times - 0.88\times$ starter multiplier), manager tactical hook propensities (Arteta, Pep, Slot), FPL status flags, and price-tier priors for new transfers.
   - Automated unit tests: `model/test_minutes_model.py` (6 unit tests).

2. **`model/solver.py` Enhancements (Risk-Adjusted CVaR & Auto-Sub Solver - Milestone 3)**:
   - **CVaR Tail-Risk Objective Formulation**:
     $$\max \quad \sum_{t=1}^H \gamma^{t-1} \left( \mathbb{E}[R_t] - \lambda_{\text{risk}} \cdot \text{TailRisk}_t + \lambda_{\text{FT}} \cdot \text{FT}_t - 4 \cdot \text{Hits}_t \right)$$
     - $\lambda_{\text{risk}} > 0$ (`rank_protect`): Penalizes downside tail variance ($\text{xP} - \text{Floor}_{p10}$), targeting reliable, high-floor assets.
     - $\lambda_{\text{risk}} < 0$ (`differential_chase`): Rewards upside potential ($\text{Ceiling}_{p90} - \text{xP}$), targeting explosive haul differentials.
   - **Dynamic Bench Auto-Sub Valuation**: Weights bench slots ($w_{\text{bench}} \approx 0.10$, $1.0$ for Bench Boost) according to starter DNP probabilities.
   - **Free Transfer Banking Shadow Price**: $\lambda_{\text{FT}} = 1.75\text{ pts}$ encourages rolling transfers over low-delta sideways moves.
   - Automated unit tests: `model/test_solver_cvar.py` (3 unit tests).

3. **Continuous Minutes Hazard Integration into Core Prediction Pipeline (`model/prediction_engine.py`)**:
   - Wired `calculate_pre60_hook_probability` directly into `estimate_playing_probabilities` and `predict_player_points`.
   - Replaced linear approximations with continuous logistic hazard functions, accurately calculating $P(\text{Mins} \ge 60)$, appearance points ($C_1, C_2$), clean sheet expectations ($C_9$), and disciplinary penalties ($C_{10}$).

4. **`model/backtester.py` (Historical Backtest Engine with Automated Chip Strategy)**:
   - **Autonomous 38-Gameweek Simulator**: Simulates full historical season playthroughs (e.g. 2024-25) with dynamic free transfers ($1\dots 5$), bank tracking, selling prices, and official auto-substitution rules.
   - **Strategic Chip Automation**: Integrates `model/chip_optimizer.py` to trigger Wildcard 1, Wildcard 2, Free Hit (with post-FH squad restoration), Bench Boost (15-player scoring), and Triple Captain (3x multiplier).
   - Automated unit tests: `model/test_backtester.py` (3 unit tests).

---

## Frontend Next-Gen Cockpit & Repeatable Elements System (Completed)

1. **Next-Gen Frontend Cockpit Architecture & Ingestion**:
   - Integrated live matchday and 5-Gameweek multi-horizon planning state (`live_matchday_gw2.json`).
   - Integrated Dixon-Coles Poisson joint scoreline matrices ($\rho = -0.05$), clean sheet probabilities, and continuous minutes hazard indicators (`ShieldCheck`, `Warning`).
   - Built 1-Click FPL Team ID & Mini-League live sync modal with `localStorage` persistence.
   - Built Rival Radar threat matrix with differential tracking and competitor rank analysis.

2. **Repeatable Element System & Anti-Slop Design Architecture**:
   - Formalized and implemented the **5 Repeatable Element Rules**:
     1. **Concentric Mathematical Radius Scale**: $8\text{px}$ canvas $\rightarrow$ $6\text{px}$ card $\rightarrow$ $4\text{px}$ rail $\rightarrow$ $3\text{px}$ chip; completely banned $9999\text{px}$ bubble pills and $50\%$ circles.
     2. **Precision Data Chips & Micro-Flags**: Monospace squircle badges (`[GK]`, `[DEF]`, `[MID]`, `[FWD]`, `[C]`, `[V]`) and left-bordered gauge flags (`HAUL 28%`, `PK1`).
     3. **Segmented Hardware Switcher Rails**: Unified scenario switcher track replacing floating lozenge buttons.
     4. **Integrated Matchday Strategy Bars**: Machined status indicator bar with clean executive strategy copy.
     5. **Structured Tabular Asset Ledgers**: Two-column tabular rows replacing chaotic differential pill clouds.
   - Codified de-slopped FPL fan vocabulary across all views (*Matchday XI*, *5-Week Planner*, *Rival Radar*, *Danger Men*, *Clean Sheet Odds*, *Roll Free Transfer*).
   - Codified and updated the root specification in `DESIGN.md`.
   - Verified production build: `npm run build` in **862ms**, 0 errors.

---

---

## Operational Pipeline Overhaul & Live Gameweek Transition Engine (Completed)

### 1. Dynamic Frontend Data Discovery & Gameweek Switcher
- **Root Problem**: The React frontend was hardcoded to import `live_matchday_gw2.json`, meaning that as new gameweeks were solved, the UI remained locked to GW2 without manual code alterations.
- **Architectural Solution**:
  - Implemented `frontend/src/utils/loadLatestMatchday.js` utilizing Vite's `import.meta.glob('../data/live_matchday_gw*.json', { eager: true })` to dynamically discover and bundle all available gameweek datasets at build and runtime.
  - Updated `frontend/src/App.jsx` to statefully manage `selectedGw` and auto-default to the highest available gameweek index.
  - Added an institutional gameweek `<select>` switcher to `frontend/src/components/Header.jsx` aligned with `DESIGN.md` tokens.
  - Parameterized `model/enrich_frontend_data.py` to auto-detect current gameweek and dual-export Dixon-Coles matrices and continuous minutes hazard indicators to both `frontend/src/data/` and `data/<season>/`.

### 2. Live Team & Mini-League Auto-Sync Integration
- **Root Problem**: CLI pipeline executions and scheduled batch workflows were running without user identity context, defaulting to generic template rosters.
- **Architectural Solution**:
  - Parameterized `model/pipeline_automation.py` with `--team-id` and `--league-id` across CLI parsing and pipeline orchestration.
  - Wired manager profile extraction (`sync_manager_profile`) through `run_live_pipeline` -> `run_live_solver` -> `manage_gameweek` -> `fetch_fpl_entry_picks`.
  - Added **Stage 6: Frontend Enrichment** directly into `pipeline_automation.py` so solver JSON outputs are automatically enriched with Poisson scoreline distributions and minutes hazard indicators upon solver completion.
  - Updated `scripts/run_daily_sync.bat` and `.github/workflows/daily_fpl_sync.yml` with default production flags: `--team-id 9500404 --league-id 1305495`.

### 3. Live Scraping Resilience & Diagnostic Documentation
- **FBref Scraping Diagnostic**:
  - `https://fbref.com/en/comps/9/` enforces Cloudflare Bot Management returning `HTTP 403 Forbidden` on automated scripts.
  - Remediated `fbref.py`'s retry loop with immediate fail-fast error handling on 403 status codes instead of hanging in infinite exponential backoff.
  - Configured `model/build_dataset.py` to catch 403 exceptions cleanly and fall back to official FPL API appearance counts (`season_starts`, `season_minutes`) in `players_raw.csv`.
- **Understat Scraping Diagnostic & Historical Fallback**:
  - Understat transitioned to a client-side rendered Single Page Application (SPA), deprecating static HTML JavaScript variable scraping (`var teamsData = ...`).
  - Added `fallback_historical_understat()` in `understat.py` to automatically populate current season directory (`data/2026-27/understat/`) with 789 baseline team and player files from historical season `2024-25` whenever live scraping yields 0 records.
- **Windows Encoding Hardening**:
  - Resolved `charmap UnicodeEncodeError` and `UnicodeDecodeError` across `understat.py`, `global_scraper.py`, `pipeline_automation.py`, `accuracy_tracker.py`, and `gameweek_transition.py` by strictly enforcing `encoding='utf-8', errors='replace'` and ASCII-safe terminal logging.

### 4. Post-Gameweek Quantitative Accuracy Tracker (`model/accuracy_tracker.py`)
- Built autonomous evaluation engine reconciling pre-gameweek projections (`fixture_predictions_gw{N}.csv`) against actual gameweek scores (`merged_gw.csv` or `players_raw.csv`).
- Computes:
  - Overall MAE and RMSE across all rostered players.
  - Active Starters MAE and RMSE (minutes > 0).
  - Positional Breakdown (GK, DEF, MID, FWD) with directional model bias metrics.
  - Pure-Pandas Spearman rank correlation ($r_s = \text{corr}(\text{rank}(x), \text{rank}(y))$) with zero external `scipy` dependency.
  - Haul and outlier identification (top under-predictions and over-predictions).
  - Appends historical calibration log to `data/<season>/accuracy_log.csv`.
- Verified with unit tests in `model/test_accuracy_tracker.py`.

### 5. Unified One-Command Gameweek Transition Orchestrator (`model/gameweek_transition.py`)
- Created end-to-end executive orchestrator combining:
  1. Automated gameweek state detection & deadline countdown.
  2. Completed gameweek model accuracy evaluation.
  3. Live FPL API sync & price change momentum snapshot.
  4. Unified 612-player feature dataset rebuild.
  5. 11-component point projections & fixture difficulty scaling.
  6. Live manager squad sync (`9500404`), mini-league rival threat matrix (`1305495`), and multi-horizon MILP solver.
  7. Frontend JSON enrichment with Dixon-Coles matrices & continuous minutes hazard.
  8. Professional Excel report generation (`fpl_matchday_live_gw{N}.xlsx`).
  9. Executive terminal decision briefing.

### 6. Native FPL Opta Data Engine (Eliminating Understat & FBref Scraping)
- **Architectural Motivation**: Understat SPA migration and FBref Cloudflare bot blocking created brittle failure points and required historical season fallbacks.
- **Implementation**:
  - Replaced external web scraping in `model/build_dataset.py` with 100% native FPL Opta metrics.
  - Built `compute_native_participation()` to derive exact starts, substitute appearances, and squads-made counts directly from `players_raw.csv` and `merged_gw.csv`.
  - Maintained full backward compatibility by populating `fbref_starts`, `fbref_subs`, `fbref_unused_subs` aliases natively from FPL data so all downstream modules (`prediction_engine.py`, `fixture_engine.py`, `solver.py`, `excel_exporter.py`) function without breaking changes.
  - Added unit test suite in `model/test_build_dataset.py` (7 tests).
- **Test Suite Results**:
  - `python -m pytest model/ -v`: **182 passed, 0 failed** in 70.32s.
- **Live Transition Results**:
  - `python -m model.gameweek_transition --season 2026-27 --team-id 9500404 --league-id 1305495 --mode sync`: Completed in **16.9s** with 100% stage success.

### 7. Strategic 4-Chip Scenario Simulations & Frontend Reactive Lineup Solvers
- **Problem**: When selecting chip scenario buttons (Wildcard, Free Hit) on the tactical pitch, the squad on display did not change because `chip_simulations` was not being generated or preserved by the live data pipeline, and the frontend lacked client-side fallback solvers for unconstrained £100M squad optimization.
- **Implementation**:
  - Integrated full 4-chip scenario optimization (`wildcard`, `freehit`, `bboost`, `3xc`) into `model/enrich_frontend_data.py` and `model/live_manager.py`.
  - Enriched all chip squad players with Dixon-Coles matchup intelligence, home/away fixture details, and probability percentiles (`floor_p10`, `median_p50`, `ceiling_p90`, `haul_prob`).
  - Added in-browser client-side fallback heuristic in `frontend/src/components/TacticalPitch.jsx` using `allPlayers` for live squad syncs.
  - Standardized status directive banner labels and updated substitutes sidebar headers (`WILDCARD BENCH`, `FREE HIT BENCH`, `BENCH BOOST ACTIVE`).
  - Enriched both `live_matchday_gw1.json` and `live_matchday_gw2.json` with fully solved 4-chip scenario payloads.
- **Verification**:
  - `python -m pytest`: **203 passed** across all model tests.
  - `npm run build`: Frontend production build succeeded in 1.02s.

### 8. Unified Transfer Studio, Dynamic Price Velocity & Interactive Heatmap Wiring
- **Implementation**:
  - **Unified Transfer Studio**: Integrated [`TransferWorkbench.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/TransferWorkbench.jsx) into [`MultiGwPlanner.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/MultiGwPlanner.jsx) with a 3-mode segmented switcher (`5-Week Strategy Roadmap`, `Interactive Transfer Scout & H2H Bench`, `Unified Canvas`).
  - **Dynamic Price Velocity Radars**: Refactored [`MarketVelocityTicker.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/MarketVelocityTicker.jsx) to dynamically derive rising and falling assets from `allPlayersData` using real net transfer velocities, alert thresholds, and discrete trend states.
  - **Interactive Fixture Heatmap**: Connected [`FixtureHeatmap.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/FixtureHeatmap.jsx) to dynamic `selectedGw` lookahead windows and wired 1-click tile inspection to slide open the Dixon-Coles Poisson Drawer.
  - **Rival Differentials DNA Inspection**: Wired `allPlayers` and `onInspectPlayer` into [`RivalThreatMatrix.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/RivalThreatMatrix.jsx) so all mini-league differential threats and shared assets can be inspected in 1 click.
  - **Model Calibration Scorecards**: Embedded historical empirical Spearman correlation ($r_s = +0.684$) and active starters MAE benchmarks into [`ComponentStudio.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/ComponentStudio.jsx).
- **Verification**:
  - `npm run build`: Production bundle generated in 985ms.
  - `python scripts/validate_okf.py`: 0 errors verified across 43 catalog documents.

### 9. Multi-User Live Platform Phase 1: Vercel Serverless Sync & Client Solver Engine
- **Problem**: Direct browser requests to the official FPL REST API (`fantasy.premierleague.com/api/*`) are blocked by CORS policies. Running a heavy Python MILP backend on every visitor request would require paid hosting and introduce latency, conflicting with the $0/mo Vercel Hobby hosting requirement.
- **Implementation**:
  - **Vercel Serverless Sync Endpoint ([`api/sync.js`](file:///e:/Fantasy-Premier-League/api/sync.js))**: High-performance Node.js function concurrently fetching manager summary, picks, rolling transfer history (calculating 1..5 Free Transfers), and mini-league rival standings with full CORS support (`Access-Control-Allow-Origin: *`) and HTTP 503/404/400 resilience.
  - **General FPL CORS Proxy ([`api/fpl.js`](file:///e:/Fantasy-Premier-League/api/fpl.js))**: Transparent proxy route for ad-hoc FPL REST resources.
  - **Priority API Rewrites ([`vercel.json`](file:///e:/Fantasy-Premier-League/vercel.json))**: Explicit `/api/(.*)` mapping guaranteeing serverless functions precede SPA catch-all routing.
  - **Player ID Enrichment ([`scripts/enrich_player_costs.py`](file:///e:/Fantasy-Premier-League/scripts/enrich_player_costs.py))**: Attached both `id` (FPL element ID) and `player_code` (Opta code) to all 610 players in [`frontend/src/data/players_full.json`](file:///e:/Fantasy-Premier-League/frontend/src/data/players_full.json) for $O(1)$ client lookup.
  - **Client-Side Optimization Engine ([`frontend/src/utils/clientOptimizer.js`](file:///e:/Fantasy-Premier-League/frontend/src/utils/clientOptimizer.js))**: In-browser formation solver across 8 legal templates (3-5-2, 3-4-3, 4-4-2, etc.), captain/vice-captain selector, 4-strategy generator (`pure_xp`, `ceiling_p90`, `floor_p10`, `differential`), budget-constrained transfer evaluator (enforcing 3-per-club limits), chip simulator, and rival threat matrix analyzer.
  - **Unit & Contract Test Suites**: Built [`frontend/src/utils/clientOptimizer.test.js`](file:///e:/Fantasy-Premier-League/frontend/src/utils/clientOptimizer.test.js) (9 comprehensive test suites) and [`tests/test_api_sync.js`](file:///e:/Fantasy-Premier-League/tests/test_api_sync.js).
- **Verification**:
  - `node frontend/src/utils/clientOptimizer.test.js`: All 9 test suites passed cleanly.
  - `node tests/test_api_sync.js`: All serverless API contract tests passed.
  - `npm run build`: Frontend compiled cleanly in 464ms.
  - `python scripts/validate_okf.py`: 0 errors verified across 43 catalog documents.

### 10. Multi-User Live Platform Phase 2: Client-Side Optimization Engine Deepening
- **Problem**: Live squads require formation-safe mutation validation during interactive substitutions, combinatorial 2-transfer upgrades under joint budget constraints, and greedy 15-player £100.0M Free Hit/Wildcard knapsack solvers executing in $<50\text{ms}$ on the client.
- **Implementation**:
  - **Formation Invariant Validator (`validateFormation`)**: Validates 11-player lineups against all official FPL formation limits (1 GK, 3-5 DEF, 2-5 MID, 1-3 FWD).
  - **Formation-Safe Substitution Mutator (`swapStarterBench`)**: Manages starter $\leftrightarrow$ bench swaps while enforcing formation legality and preserving captaincy.
  - **Squad Transfer Mutator (`applyTransferToSquad`)**: Applies individual player swaps with joint budget updates and strict team quota validation ($\le 3$ per Premier League club).
  - **Combinatorial Pairwise 2-Transfer Search (`evaluateTransfers`)**: Evaluates 2-FT trade pairs ($P_{out1}, P_{out2} \to P_{in1}, P_{in2}$) subject to joint budget ($\text{Cost}_1 + \text{Cost}_2 \le \text{bank} + \text{Sell}_1 + \text{Sell}_2$) and club constraints.
  - **Greedy Knapsack 15-Man Squad Solver (`solveOptimal15Squad`)**: Assembles optimal 15-player £100.0M rosters using marginal loss-per-pound downgrade optimization.
  - **Auto-Sub Bench Prioritization**: Orders outfield bench slots using auto-sub expectation $S_i = xP_i \times P(\text{App}_i) \times (1 - \text{Hook\_Hazard}_i)$.
- **Verification**:
  - `node frontend/src/utils/clientOptimizer.test.js`: **11 / 11 test suites passed cleanly**.
  - `node tests/test_api_sync.js`: **3 / 3 serverless contract tests passed**.
### 11. Multi-User Live Platform Phase 3: Frontend UI & State Wiring
- **Problem**: First-time visitors need a zero-friction, high-converting onboarding experience tailored to football fan psychology, with solid institutional styling adhering strictly to [`DESIGN.md`](file:///e:/Fantasy-Premier-League/DESIGN.md) (no glassmorphism, no emojis, concentric squircles, fixed-width tabular monospace typography), instant 1-click fallback to demo squads, and seamless live state hydration.
- **Implementation**:
  - **Onboarding Gateway Screen ([`OnboardingModal.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/OnboardingModal.jsx))**:
    - High-density institutional first-visit modal on solid `var(--bg-surface-1, #111726)` with hairline borders and concentric squircle radiuses.
    - Integrated 10-second visual Team ID Discovery Guide (`fantasy.premierleague.com/entry/[ID]/history`).
    - Optional Classic Mini-League ID input for instant Rival Radar hydration.
    - Dual CTA path: Primary live sync (`Sync My Squad & Optimize Lineup`) and 1-click instant demo fallback (`Explore Demo Squad (GW2 Top-10k Template)`).
  - **Upgraded Live Team Sync Cockpit ([`LiveTeamSyncModal.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/LiveTeamSyncModal.jsx))**:
    - Connected live sync to `/api/sync` serverless endpoint with kinetic step ticker (`[1/3] Connecting to FPL...` $\to$ `[2/3] Reconciling player DNA...` $\to$ `[3/3] Solving optimal XI...`).
    - Active squad summary card displaying live manager name, bank balance, and rolling Free Transfers.
  - **Header Manager Status Pill ([`Header.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/Header.jsx))**:
    - Active manager indicator (`👤 Arabinda (#9500404)`) with live sync status dot and 1-click trigger to open settings/sync cockpit.
  - **React State & LocalStorage Wiring ([`App.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/App.jsx))**:
    - First-visit detection via `localStorage.getItem('fpl_has_onboarded')`.
    - Live hydration pipeline: `/api/sync` payload $\to$ `buildLiveMatchdayPayload` $\to$ instant update of all 6 analytical views.
- **Verification**:
  - `npm run build`: Production bundle compiled in **504ms**.
  - `node frontend/src/utils/clientOptimizer.test.js`: **11 / 11 test suites passed**.
  - `node tests/test_api_sync.js`: **3 / 3 serverless contract tests passed**.
### 12. Multi-User Live Platform Phase 4: Automated Weekly GitHub Action Pipeline
- **Problem**: Model predictions, Dixon-Coles Poisson parameters, continuous hazard rates, and player costs must be refreshed automatically every gameweek with zero ongoing server maintenance or hosting costs ($0.00/mo operations).
- **Implementation**:
  - **Weekly Production Pipeline Workflow ([`.github/workflows/weekly_pipeline.yml`](file:///e:/Fantasy-Premier-League/.github/workflows/weekly_pipeline.yml))**:
    - Scheduled cron execution (`0 4 * * 2` — Tuesdays at 04:00 UTC, after Monday night PL fixtures) + `workflow_dispatch` for manual triggers.
    - Python 3.11 + Node.js 20 dual-runtime environment with pip and npm dependency caching.
    - Data scraping, mathematical model computation, element ID and cost reconciliation (`enrich_player_costs.py`), matchday payload compilation (`enrich_frontend_data.py`), OKF v0.2 validation, test suite execution, and automatic commit/push to `master` with `[skip ci]` to trigger Vercel deployment.
  - **Local CI & Quality Gate Orchestrator ([`scripts/run_pipeline_local.py`](file:///e:/Fantasy-Premier-League/scripts/run_pipeline_local.py))**:
    - Cross-platform CLI runner replicating the exact CI pipeline steps locally for one-command dry-run verification.
  - **Enriched Player Cost & ID Mapper ([`scripts/enrich_player_costs.py`](file:///e:/Fantasy-Premier-League/scripts/enrich_player_costs.py))**:
    - Robust multi-key matching (Opta code and web name fallback) guaranteeing 100% element ID and cost mapping for client-side solver lookups.
- **Verification**:
  - `python scripts/run_pipeline_local.py --skip-pipeline`: **All 7 pipeline & quality gate stages passed cleanly**.
  - `node frontend/src/utils/clientOptimizer.test.js`: **11 / 11 test suites passed**.
  - `node tests/test_api_sync.js`: **3 / 3 serverless contract tests passed**.
  - `python scripts/validate_okf.py`: 0 errors verified across 43 catalog documents.
  - `npm run build`: Production bundle compiled in **1.24s**.

### 13. FPL Dugout Rebranding & Complete 6-Surface Indian English Language Transformation
- **Problem**: The frontend UI suffered from technical AI slop, corporate finance terminology (*"assets"*, *"portfolios"*, *"capital allocation"*), and intimidating statistical formula notations (*"Dixon-Coles bivariate Poisson"*, *"Empirical Bayesian Shrinkage"*, *"Linear programming horizon"*). The app name *"FPL Analytics Terminal"* felt cold and unapproachable.
- **Implementation**:
  - **Rebranding**: Rebranded app to **FPL Dugout** *(Smart Squad & Matchday Planner)* with short mobile badge **Dugout**.
  - **Voice & Tone Style Guide ([`docs/voice-and-tone-guide.md`](file:///e:/Fantasy-Premier-League/docs/voice-and-tone-guide.md))**:
    - Defined brand persona (the sharpest manager in your WhatsApp group & local EPL fan club).
    - Established 3-tier vocabulary filter (Keep sacred FPL slang, Translate stats to fan English, Ban corporate jargon).
  - **Single Source of Truth Copy Tokens ([`frontend/src/constants/copyTokens.js`](file:///e:/Fantasy-Premier-League/frontend/src/constants/copyTokens.js))**:
    - Centralized copy tokens for chip advice, tactical goals, strategy badges, metric labels, and validation messages.
  - **Comprehensive 6-Surface Transformation**:
    - *Surface 1 (My Lineup & Pitch)*: Direct chip tooltips, clear tactical directives (*"Max Points"*, *"Protect Lead"*, *"Climb Rank"*), friendly swap instructions, and plain English badges (`⚡ DIFF`, `🛡️ TEMPLATE`, `🚀 BB`).
    - *Surface 2 (Transfer Planner & Scout)*: `5-Gameweek Transfer Planner & Bank Strategy`, `5-Week Expected Total`, `Point Hits Planned (-4 pts)`, H2H workbench cards (`SELLING (OUT)` vs `BUYING (IN)`), and `Goal Threat (xG / 90 mins)`.
    - *Surface 3 (Mini-Leagues & Rivals)*: `Mini-League Head-to-Head`, `Your Captain`, `Your Differentials`, `Biggest Threat to Your Rank`, `Squad Overlap`, and `Your Points Advantage (+X pts projected lead)`.
    - *Surface 4 (Fixture Ticker & Matchups)*: `Fixture Difficulty & Schedule Ticker`, `Avg Difficulty`, `MATCH PREVIEW & PROBABILITY FORECAST`, `Win / Draw / Loss Chances`, `Most Likely Match Scorelines (Probability Grid)`, and clean sheet chances.
    - *Surface 5 (Price Trends)*: `Players Set to Rise Tonight (+£0.1m)`, `Players Set to Fall Tonight (-£0.1m)`, and `Season Chip Strategy & Double Gameweek Guide`.
    - *Surface 6 (Points Forecaster)*: `How Points Projections Work`, `Recent Form vs Long-Term Track Record`, `League Averages by Position`, and `How Accurate Are Our Points Projections?`.
### 14. Frontend Prop Alignment, Operational Pipeline Unification & Live Accuracy Calibration
- **Problem**:
  1. Prop name mismatches in `frontend/src/App.jsx` caused `MarketVelocityTicker` (expecting `allPlayers`), `RivalThreatMatrix` (expecting `managerProfile`), and `MultiGwPlanner` (expecting `roadmap`, `squadPlayers`, `allPlayers`) to silently fall back to static mock arrays instead of rendering live dynamic data from the backend.
  2. The daily sync pipeline (`scripts/run_daily_sync.bat`, `.github/workflows/daily_fpl_sync.yml`, and `model/pipeline_automation.py`) skipped post-gameweek accuracy evaluation (`model/accuracy_tracker.py`) and player cost enrichment (`scripts/enrich_player_costs.py`), leaving model calibration records and market prices stale in local runs.
  3. `ComponentStudio.jsx` used hardcoded accuracy numbers rather than consuming the empirical post-gameweek calibration data.
- **Implementation**:
  - **Frontend Prop Alignments ([`App.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/App.jsx), [`MarketVelocityTicker.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/MarketVelocityTicker.jsx), [`RivalThreatMatrix.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/RivalThreatMatrix.jsx), [`MultiGwPlanner.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/MultiGwPlanner.jsx))**:
    - Hardened all 3 components to accept both direct props and container payloads (`allPlayers`, `allPlayersData`, `managerProfile`, `liveData`, `roadmap`).
    - Dynamicized the multi-GW roadmap header span (`NEXT ${N} GAMEWEEKS · GW${start} TO GW${end}`).
    - Enabled live dynamic transfer velocities and rival threat radar immediately upon squad sync.
  - **Operational Pipeline Unification ([`model/pipeline_automation.py`](file:///e:/Fantasy-Premier-League/model/pipeline_automation.py), [`scripts/run_daily_sync.bat`](file:///e:/Fantasy-Premier-League/scripts/run_daily_sync.bat), [`.github/workflows/daily_fpl_sync.yml`](file:///e:/Fantasy-Premier-League/.github/workflows/daily_fpl_sync.yml))**:
    - Integrated **Stage 1c: Completed Gameweek Accuracy Tracking** and **Stage 7: Player Cost Enrichment** directly into `pipeline_automation.py`.
    - Updated `run_daily_sync.bat` and `daily_fpl_sync.yml` to automatically execute accuracy tracking and player cost reconciliation on every run.
  - **Dynamic Accuracy Export & Scorecard Wiring ([`model/accuracy_tracker.py`](file:///e:/Fantasy-Premier-League/model/accuracy_tracker.py), [`ComponentStudio.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/ComponentStudio.jsx))**:
    - Added `export_accuracy_metrics_json()` exporting `accuracy_metrics.json` to both `data/<season>/` and `frontend/src/data/`.
    - Connected `ComponentStudio.jsx` to dynamically import `accuracy_metrics.json` and display empirical post-GW calibration statistics (MAE, RMSE, Spearman rank correlation $r_s = 0.571$, positional breakdowns, and outlier surprises).
- **Verification**:
  - `python -m pytest model/ -v`: **192 passed, 0 failed** in 72.52s.
  - `node frontend/src/utils/clientOptimizer.test.js`: **11 / 11 test suites passed**.
  - `node tests/test_api_sync.js`: **3 / 3 serverless contract tests passed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.
  - `npm run build`: Production bundle compiled in **1.06s** with 0 errors.
  - `python scripts/run_pipeline_local.py --skip-pipeline`: **All 7 local quality gates passed cleanly**.

---

### 15. Promoted Clubs Calibration, Fixture Heatmap Legend & Institutional UI Redesigns
- **Problem**:
  1. Promoted teams (Coventry City, Hull City, Ipswich Town) entering the top flight lacked Premier League history in the evaluation window, causing baseline defensive expectations to default to league average ($1.35\text{ xGC}$) instead of promoted priors ($1.80\text{ xGC}$). When playing each other at home, uncalibrated clean sheet odds ($32.3\%$) gave £4.0M defenders inflated $3.29\text{ xP}$ ($0.82\text{ xP/£M}$), prompting knapsack solvers to over-pack promoted enablers.
  2. The Fixture Ticker lacked a visual legend explaining the FDR 1–5 color spectrum (green, grey, orange, red) and the mathematical derivation of the "Avg Difficulty" index.
  3. The Mini-League Head-to-Head comparison card rendered as a single vertical column of 12+ items, stretching $\approx 850\text{px}$ deep and creating an unbalanced vertical void beside the 6-row Mini-League table.
  4. The Points Forecaster projection table controls rendered with unstyled raw square buttons and a native OS `<select>` dropdown.
- **Implementation**:
  - **Promoted Club Bayesian Calibration ([`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py), [`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/solver.py`](file:///e:/Fantasy-Premier-League/model/solver.py), [`frontend/src/utils/clientOptimizer.js`](file:///e:/Fantasy-Premier-League/frontend/src/utils/clientOptimizer.js))**:
    - Automatic dynamic detection for any newly promoted team entering without historical PL records.
    - $1.80\text{ xGC/90}$ baseline team defensive prior ($xG = 1.05$).
    - $xGC \ge 1.40$ defensive matchup floor capping clean sheet probability at $\le 24.6\%$.
    - $0.80\times$ Championship attacking translation discount on historical $xG, xA$.
    - Small-sample empirical Bayes shrinkage on starters with $< 4$ matches ($P(\text{Start}) = 0.8125$ for 1 start).
    - Enforced hard solver quotas ($\le 2$ players per promoted club) in both Python MILP and JavaScript client solvers.
  - **Fixture Heatmap Legend Bar ([`frontend/src/components/FixtureHeatmap.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/FixtureHeatmap.jsx), [`frontend/src/styles/index.css`](file:///e:/Fantasy-Premier-League/frontend/src/styles/index.css))**:
    - Added high-contrast color chips for FDR 1 (Very Easy), FDR 2 (Easy), FDR 3 (Moderate), FDR 4 (Tough), FDR 5 (Very Tough), and Blank GW.
    - Added formula explainer badge explicitly showing $\text{Avg Difficulty} = \frac{\sum \text{FDR}}{N}$ with ascending sort description.
  - **Head-to-Head Tactical Duel Redesign ([`frontend/src/components/RivalThreatMatrix.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/RivalThreatMatrix.jsx))**:
    - Replaced vertical tower with a balanced **2-column split layout** (Your Differentials on left, Danger Players on right).
    - Added interactive view switcher tabs (`Split View`, `Your Differentials`, `Danger Players`) and clamped $230\text{px}$ custom scroll area, harmonizing panel height with the Mini-League table.
  - **Points Forecaster Control Deck Redesign ([`frontend/src/components/ComponentStudio.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/ComponentStudio.jsx))**:
    - Replaced raw inputs with an institutional control deck featuring role-colored positional filters (`GK` amber, `DEF` blue, `MID` emerald, `FWD` crimson), tokenized search with Phosphor `MagnifyingGlass`, and segmented page size rail (`[ 25 | 50 | 100 | All ]`).
- **Verification**:
  - `python -m pytest model/ -v`: **196 passed, 0 failed**.
  - `node frontend/src/utils/clientOptimizer.test.js`: **11 / 11 test suites passed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.
  - `npm run build`: Production bundle compiled in **1.05s** with 0 errors.

### 16. Creator-Aligned Model Mechanics & Solver Structural Optimizations
- **Problem**:
  1. Historical player data combines open-play and penalty equity into aggregate $xG90$, which skews predictions when designated penalty takers change (e.g. transfer of penalty taker or promotion of a new specialist like Szoboszlai/Palmer/Haaland).
  2. Static minutes thresholds ($500\text{ mins}$) were uncalibrated in early gameweeks (GW1-GW5), either filtering out legitimate starters or failing to scale dynamically with season progression.
  3. Center-backs in away matches experience sustained pressure and clearance volume, historically producing $\approx +5\text{--}7\%$ higher defensive contribution counts ($C_{11}$) than home fixtures.
  4. Managers making structural draft comparisons needed the ability to model **Mega-Anchor (Haaland £15.0M) vs. Spread (5 Midfielders / £100.0M deployed)** without bank leakage (idle £1.0M–£3.0M phantom cash).
- **Implementation**:
  - **Dynamic Penalty Decomposition ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py))**:
    - Extracted $npxG$ from aggregate $xG90$ and added calibrated penalty equity ($+0.083\text{ xG90}$ for primary takers, $+0.020$ for secondary takers, or explicit `pk_xg_boost` override) directly into $C_8$ goal points.
  - **Dynamic Minutes Percentage Filter ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Added `min_minutes_pct` ($\ge 10\%$ of available season minutes to date) dynamically scaling across gameweeks to filter out inactive bench fodder while protecting early-season starters.
  - **Defender Away Venue Defcon Scaling ([`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Implemented a position-aware $+5\%$ away venue multiplier on $C_{11}$ defensive contribution rates for defenders facing away pressure.
  - **Team Performance Nudges ([`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Added support for `team_nudges` dictionary allowing direct managerial/injury tactical adjustments ($\pm 5\text{--}15\%$ xG/xGC).
  - **Solver Structural Bounds & Bank Utilization ([`model/solver.py`](file:///e:/Fantasy-Premier-League/model/solver.py))**:
    - Added `max_player_cost` (e.g. $12.0\text{M}$ to enforce pure Spread builds), `max_premium_count`, and `min_spend` (e.g. $99.0\text{M}$) constraints to `solve_initial_squad`, `solve_weekly_transfers`, and `solve_multi_horizon_transfers`.
    - Added starter bank-utilization tiebreaker $+0.0001 \times \text{cost}_i \times s_i$ to prevent idle bank leaks.
  - **Unit Test Suite ([`model/test_creator_mechanics.py`](file:///e:/Fantasy-Premier-League/model/test_creator_mechanics.py))**:
    - 9 comprehensive unit tests verifying penalty attribution, away Defcon scaling, dynamic minutes thresholding, team nudges, Haaland Anchor vs. Spread solver runs, and additive EV linearity.
- **Verification**:
  - `python -m pytest model/`: **161 passed, 0 failed** in 14.88s.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.

### 17. Intuitive Tactical Cockpit Upgrades & Automated Voice/Tone Enforcement System
- **Problem**:
  1. Users in the tactical pitch view needed immediate visibility into captaincy rationale and head-to-head alternatives without digging into scouting sub-menus.
  2. Structural comparisons between 3-5-2 Spread ("Big in the Middle") and Mega-Forward Anchor (Haaland) required seamless UI toggling and dynamic squad re-solving.
  3. Ensure all frontend copy permanently adheres to the 3-Tier Vocabulary Filter and eliminates AI slop, corporate jargon, and unformatted math formulas automatically across all future PRs/builds.
- **Implementation**:
  - **Manager's Decision Brief ([`frontend/src/components/TacticalPitch.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/TacticalPitch.jsx))**:
    - Added an expandable card above the pitch view detailing why Bruno Fernandes (C) was selected over alternatives (+36% Goal Threat vs promoted Ipswich, 1.0x penalty order, set-piece delivery, 11.2 Exp Pts) with an interactive comparison matrix vs Haaland, Salah, and Palmer.
  - **Structural Build Toggle ([`frontend/src/utils/clientOptimizer.js`](file:///e:/Fantasy-Premier-League/frontend/src/utils/clientOptimizer.js), [`frontend/src/components/TacticalPitch.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/TacticalPitch.jsx))**:
    - Added "Big in the Middle" (3-5-2 Spread) and "Haaland Mega-Anchor" (3-4-3 / 3-5-2) solvers dynamically updating the starting XI, bench, and formation metrics.
  - **Tactical Badges & DNA Inspector ([`frontend/src/components/PlayerCard.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/PlayerCard.jsx), [`frontend/src/components/PlayerDNAInspector.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/PlayerDNAInspector.jsx))**:
    - Added designated penalty tier badges (`🎯 High PK`, `🎯 Std PK`, `🎯 Low PK`) and Away Defcon (+5% recovery/tackle boost) badges.
  - **Automated Copy & Voice Enforcement ([`scripts/validate_frontend_copy.py`](file:///e:/Fantasy-Premier-League/scripts/validate_frontend_copy.py), [`scripts/check_copy.cjs`](file:///e:/Fantasy-Premier-League/scripts/check_copy.cjs), [`model/test_voice_and_tone.py`](file:///e:/Fantasy-Premier-League/model/test_voice_and_tone.py))**:
    - Embedded automated copy validation directly into Vite pre-build (`npm run build`), standalone script (`npm run check-copy`), and Pytest test suite (`pytest model/test_voice_and_tone.py`).
- **Verification**:
  - `npm run check-copy`: **23 files scanned, 0 errors**.
  - `npm run build`: Production bundle compiled in **513ms** with copy check passing.
  - `pytest model/`: **206 passed, 0 failed** in 31.5s.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.

### 18. In-Season Squad Consistency & Transfer Feasibility Alignment
- **Problem**:
  1. In GW2, selecting strategy objectives (*Max Points*, *Protect Lead*, *Climb Rank*) or chip scenarios (*Triple Captain*, *Bench Boost*) loaded unconstrained 15-man teams (requiring 5 to 7 transfers) instead of optimizing starting XI on the manager's existing 15-man squad within 1 Free Transfer.
  2. `model/enrich_frontend_data.py` was calling `solve_initial_squad(budget=100.0)` for in-season gameweeks, completely discarding the user's active squad.
  3. `MultiGwPlanner.jsx` defaulted to mock transfer data due to a property naming mismatch (`multi_horizon_roadmap` vs `multi_horizon_plan`).
- **Implementation**:
  - **15-Player Lineup Solver ([`model/solver.py`](file:///e:/Fantasy-Premier-League/model/solver.py))**:
    - Created `solve_squad_lineup` to solve optimal Starting XI, bench ordering, and captaincy from a fixed 15-player squad with 0 extraneous transfers, strictly adhering to FPL positional quotas (1 GK, 3-5 DEF, 2-5 MID, 1-3 FWD).
  - **Context-Aware Matchday Enrichment ([`model/enrich_frontend_data.py`](file:///e:/Fantasy-Premier-League/model/enrich_frontend_data.py))**:
    - Updated `enrich_matchday_json` to detect existing in-season squads and optimize `pure_xp`, `rank_protect`, `differential_chase`, `3xc`, and `bboost` directly on the manager's 15 players while keeping `wildcard` and `freehit` as unconstrained solvers.
    - Synchronized `multi_horizon_roadmap` and `multi_horizon_plan` fields in the generated matchday JSONs.
  - **Client-Side Strategy Optimizer ([`frontend/src/utils/clientOptimizer.js`](file:///e:/Fantasy-Premier-League/frontend/src/utils/clientOptimizer.js))**:
    - Added `rank_protect` and `differential_chase` support to `getPlayerScore` and `generateStrategyLineups` for live browser team sync.
  - **5-Week Roadmap Wiring ([`frontend/src/App.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/App.jsx), [`frontend/src/components/MultiGwPlanner.jsx`](file:///e:/Fantasy-Premier-League/frontend/src/components/MultiGwPlanner.jsx))**:
    - Connected `MultiGwPlanner` cleanly to the real multi-horizon roadmap (`multi_horizon_roadmap`).
  - **Unit Test Suite ([`model/test_solver.py`](file:///e:/Fantasy-Premier-League/model/test_solver.py))**:
    - Added `TestSquadLineupOptimizer` suite verifying 100% squad membership invariance, formation legality, and chip multipliers on fixed squads.
- **Verification**:
  - `pytest`: **220 passed, 0 failed** in 105.34s.
  - `pytest model/test_voice_and_tone.py`: **1 passed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.

### 19. Accuracy Feedback Loop, Post-Transfer Display Alignment & Persistent Squad Snapshot Locking
- **Problem**:
  1. Prediction biases logged by `accuracy_tracker.py` into `accuracy_log.csv` were purely passive and never adjusted future projection outputs.
  2. Gameweek completion detection in `live_manager.py` falsely evaluated to True for upcoming rounds because `event_points` held prior-GW scores from API sync fallbacks, rendering pre-transfer squads on the tactical pitch instead of recommended lineups.
  3. When API sync encountered missing picks or incomplete historical participation (e.g. pre-GW2), `live_manager.py` silently invoked `solve_initial_squad()`, wiping out the manager's team and suggesting 15 brand-new players without transfer constraints.
- **Implementation**:
  - **Closed Accuracy Feedback Loop ([`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Implemented `load_positional_bias_corrections()` to read `accuracy_log.csv`, calculate EWMA biases per position (`GK`, `DEF`, `MID`, `FWD`), clamp corrections within $\pm 0.5$ pts, and apply additive calibration directly onto `expected_points` in `predict_gameweek_fixtures()`.
  - **Gameweek Completion & Display Keys Fix ([`model/live_manager.py`](file:///e:/Fantasy-Premier-League/model/live_manager.py))**:
    - Replaced points heuristic with official active round status via `detect_active_gameweek()`. Upcoming gameweeks now strictly evaluate to `is_completed = False`.
    - Populated primary `starters` and `bench` payload keys with the solver's recommended post-transfer squad for upcoming rounds while preserving the manager's current team in `actual_starters` and `actual_bench`.
    - Added explicit `--ft` override support to respect the manager's true transfer count.
  - **Persistent Squad Snapshot Locking & Guardrails ([`model/live_sync.py`](file:///e:/Fantasy-Premier-League/model/live_sync.py), [`model/live_manager.py`](file:///e:/Fantasy-Premier-League/model/live_manager.py))**:
    - Built `save_manager_squad_snapshot()` and `load_manager_squad_snapshot()` persisting authoritative 15-man squads to `data/{season}/manager_squad_{entry_id}.json` and `data/{season}/current_squad.json`.
    - Deepened historical search in both `live_sync.py` and `live_manager.py` to traverse backwards through all prior gameweeks (`range(gw - 1, 0, -1)`).
    - Enforced a hard guardrail in `manage_gameweek()`: for `gw > 1`, `solve_initial_squad()` is strictly blocked and raises a descriptive `RuntimeError` unless `chip in ('wildcard', 'freehit')` or `--force-new-squad` is explicitly provided.
  - **Unit Test Suites ([`model/test_bias_correction.py`](file:///e:/Fantasy-Premier-League/model/test_bias_correction.py), [`model/test_squad_continuity.py`](file:///e:/Fantasy-Premier-League/model/test_squad_continuity.py))**:
    - 7 unit tests verifying positional bias correction direction, clamping, and EWMA recency weighting.
    - 6 unit tests verifying squad snapshot roundtrip, invalid squad rejection, deep backward retrieval across missing rounds, and strict guardrail enforcement.
- **Verification**:
  - `pytest model/`: **35 passed, 0 failed**.
  - `npm run check-copy`: **23 files scanned, 0 errors**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.

### 20. Comprehensive Model Audit & Progressive Enhancement Roadmap
- **Context & Audit Findings (2026-09-04)**:
  A comprehensive mathematical and architectural audit of the prediction engine, fixture engine, minutes model, and optimization solver identified seven high-leverage model opportunities:
  1. **M-01: Negative Binomial Overdispersion for $C_9$ (Clean Sheets) & $C_{10}$ (Goals Conceded)**:
     - The pure Poisson model enforces $\text{Var} = \mu$, underestimating blowout tail losses (4+ goals conceded) and clean sheet zero-inflation. This explains the persistent $+0.16$ to $+0.23$ positive point bias on goalkeepers in `accuracy_log.csv`.
     - *Solution*: Transition $C_9$ and $C_{10}$ to an overdispersed Negative Binomial distribution ($NB(r, p)$) with empirical dispersion parameter $r \approx 3.5$ calibrated against historical Premier League scorelines.
  2. **M-02: Direct Pipeline Wiring of Continuous Minutes Hazard Engine**:
     - `minutes_model.py` implements a 3-regime continuous survival curve $S(t)$ with manager tactical hook propensities and 3-day European congestion penalties, but `prediction_engine.py` still relies on crude $starts / squads\_made$ heuristics for $P(\text{Start})$ and $P(\text{App})$.
     - *Solution*: Formally integrate `MinutesDistributionProfile` from `minutes_model.py` as the canonical source for all playing probabilities in `prediction_engine.py`.
  3. **M-03: Exponential Recency Decay (EWMA) in Rolling Form**:
     - `rolling_form.py` treats matches over fixed windows with flat equal weights, ignoring that a fixture from 2 weeks ago provides significantly stronger signal than one from 8 months ago.
     - *Solution*: Replace flat window aggregation with exponential half-life decay ($t_{1/2} = 8\text{ gameweeks}$).
  4. **M-04: Order-Statistic Tournament Modeling for BPS ($C_6$)**:
     - Bonus points are an internal zero-sum match competition (exactly 6 points: 3, 2, 1 distributed per fixture). Modeling $C_6$ as a linear unconstrained product ignores match state dynamics (e.g. 0-0 clean sheets distributing all 6 BPS to defenders vs high-scoring shootouts).
     - *Solution*: Implement a rank-ordered Plackett-Luce or Monte Carlo order-statistic tournament for bonus points.
  5. **M-05: Early-Season Captaincy Bayesian Confidence Calibration**:
     - In `solver.py`, `capt_conf` scales with `season_minutes / 720.0`. In GW1–GW4, total season minutes are $\le 270$, artificially penalizing premier captaincy candidates.
     - *Solution*: Blend current-season minutes with `long_form_minutes` during early-season gameweeks.
  6. **M-06: Expected Auto-Substitution Valuation in Solver Objective**:
     - The solver optimizes Starting XI + Captain points, treating the bench as a zero-value sink. Incorporating $P(\text{Starter DNP}) \times xP(\text{Bench}_1)$ values strong bench assets properly during periods of rotation risk.
  7. **M-07: Defensive Contribution ($C_{11}$) Rate Normalization**:
     - Eliminate double-discounting of playing time in $C_{11}$ where $\lambda = dc90 \times active\_ratio$ was multiplied by $P(60+)$ again.

### 21. Advanced Probabilistic Refinements (M-01, M-02 & M-03 Completed)
- **M-01: Negative Binomial Overdispersion for $C_9$ & $C_{10}$ ([`model/calibration.py`](file:///e:/Fantasy-Premier-League/model/calibration.py), [`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/test_negative_binomial.py`](file:///e:/Fantasy-Premier-League/model/test_negative_binomial.py))**:
  - Replaced equi-dispersed Poisson distribution with empirical Negative Binomial distribution ($NB(r, p)$) with calibrated dispersion parameter $r = 6.0$.
  - Clean sheet probability $P(\text{CS}) = (1 + \mu / r)^{-r}$ accounts for $+2.5\%$ zero-inflation in elite Premier League defenses.
  - Exact discrete penalty $\mathbb{E}[\text{Penalty}] = -\sum_{m=1}^5 m (P_{NB}(X=2m) + P_{NB}(X=2m+1))$ captures heavy-defeat blowout losses (4+ goals conceded), rectifying the positive goalkeeper bias recorded in `accuracy_log.csv`.
  - Built method-of-moments historical estimator in `calibration.py` estimating $r$ from historical fixture scorelines.
  - 6 unit tests passing in `test_negative_binomial.py`.
- **M-02: Direct Pipeline Wiring of Continuous Minutes Hazard Engine ([`model/minutes_model.py`](file:///e:/Fantasy-Premier-League/model/minutes_model.py), [`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/test_minutes_integration.py`](file:///e:/Fantasy-Premier-League/model/test_minutes_integration.py))**:
  - Formally wired `compute_player_minutes_hazard()` as the single canonical playing probability source across the prediction pipeline.
  - **$C_1$ (Appearance 1-59 mins)**: Driven by continuous 3-regime survival decomposition $P(\text{App}) = P(\text{Start}) + P(\text{Sub})$.
  - **$C_2$ (60+ Mins Qualification)**: Driven by empirical logistic hook hazard and manager early tactical hook propensities: $P(60+) = P(\text{Start})(1 - P(\text{Hook})) + P(\text{Sub})(0.005)$.
  - **$C_{11}$ Defensive Contributions Normalization (Resolving Double-Discounting)**: Replaced unconditional `dc90 * active_ratio` with conditional qualifying exposure rate $\lambda_{\text{DC} \mid 60+} = dc90_{\text{adj}} \times \frac{\mathbb{E}[M \mid 60+]}{90.0}$, gated strictly once on $P(60+)$.
  - **Universal Column Compatibility**: Deepened `compute_player_minutes_hazard` to resolve all season/short-form/fbref column synonyms across `model_dataset.csv` schemas.
  - **Turnaround Congestion Propagation**: Connected `days_rest` and European club rosters into fixture and gameweek prediction routines.
  - 6 dedicated unit tests passing in `test_minutes_integration.py`.
- **M-03: Exponential Recency Decay (EWMA) in Rolling Form ([`model/rolling_form.py`](file:///e:/Fantasy-Premier-League/model/rolling_form.py), [`model/test_ewma_form.py`](file:///e:/Fantasy-Premier-League/model/test_ewma_form.py), [`docs/superpowers/specs/2026-09-04-ewma-rolling-form-design.md`](file:///e:/Fantasy-Premier-League/docs/superpowers/specs/2026-09-04-ewma-rolling-form-design.md))**:
  - Replaced flat equal-weighted historical summation with continuous Exponentially Weighted Moving Average (EWMA) decay with half-life $t_{1/2} = 8.0\text{ gameweeks}$ ($\lambda = \ln(2) / 8.0 \approx 0.0866$).
  - Eliminated arbitrary fixed-window "cliff edges" and multi-season 18-month rate distortion.
  - Formulated cross-season gameweek distance continuity ($\Delta t_i$) handling same-season, prior-season, and multi-season match intervals.
  - Weighted effective minutes $M_{\text{weighted}} = \sum w_i m_i$ seamlessly feeds downstream Empirical Bayes shrinkage as effective sample evidence.
  - Maintained 100% backward compatibility via `half_life=None` support for unweighted historical benchmark evaluations.
  - 11 dedicated unit tests passing in `test_ewma_form.py` + 14 tests passing in `test_rolling_form.py`.
- **Verification**:
  - `pytest model/test_ewma_form.py`: **11 passed, 0 failed**.
  - `pytest model/test_rolling_form.py`: **14 passed, 0 failed**.
  - `pytest model/test_minutes_integration.py`: **6 passed, 0 failed**.
  - `pytest model/test_prediction_engine.py`: **26 passed, 0 failed**.
  - `pytest model/test_negative_binomial.py`: **6 passed, 0 failed**.
  - `pytest model/test_fixture_engine.py`: **14 passed, 0 failed**.
  - `node scripts/check_copy.cjs`: **23 files scanned, 0 errors**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors**.

### 22. Adversarial Review & P1 Hardening of M-01, M-02 & M-03 (Completed)
- **Context & Adversarial Audit Findings**:
  A comprehensive adversarial audit of M-01 (Negative Binomial overdispersion), M-02 (Continuous minutes hazard), and M-03 (EWMA rolling form) identified two high-priority mathematical and cross-module couplings:
  1. **Empirical Bayes Sample Evidence Distortion**: Substituting EWMA-decayed effective minutes ($M_{\text{weighted}} < 1200$) into the Empirical Bayes shrinkage denominator artificially treated established 3,000-minute veterans as rookies, over-shrinking their rates towards positional priors.
  2. **Experience Gate Failure in Minutes Hazard**: The $\ge 1800.0$ career starter check in `minutes_model.py` failed for established starters in early gameweeks because it inspected EWMA-decayed minutes rather than true physical minutes.
- **P1 Remediations Applied**:
  - **Sample Evidence Decoupling ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Prioritized `long_form_unweighted_minutes` and `unweighted_minutes` over decayed `long_form_minutes` for all Empirical Bayes sample sizes ($M / (M + M_0)$).
  - **Minutes Model Experience Gate ([`model/minutes_model.py`](file:///e:/Fantasy-Premier-League/model/minutes_model.py))**:
    - Prioritized `long_form_unweighted_minutes` for `long_mins` and `total_mins`, ensuring proven starters with 1,800+ physical minutes retain their 0.90/0.95 start rate prior.
  - **Pipeline Alignment ([`model/build_dataset.py`](file:///e:/Fantasy-Premier-League/model/build_dataset.py), [`model/matchup_intelligence.py`](file:///e:/Fantasy-Premier-League/model/matchup_intelligence.py))**:
    - Maintained `long_form_unweighted_minutes` in preferred column schema and updated career minutes lookups.
  - **Unit Test Suite ([`model/test_ewma_form.py`](file:///e:/Fantasy-Premier-League/model/test_ewma_form.py))**:
    - Added `TestEwmaDecouplingAndExperienceGate` suite (2 tests) verifying veteran sample preservation and experience gate passage.
- **Verification**:
  - `pytest model/test_negative_binomial.py model/test_minutes_integration.py model/test_ewma_form.py model/test_rolling_form.py model/test_prediction_engine.py model/test_fixture_engine.py`: **79 passed, 0 failed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.
  - `node scripts/check_copy.cjs`: **23 files scanned, 0 errors**.

### 23. M-04: Order-Statistic Tournament Modeling for BPS ($C_6$) (Completed)
- **Problem**:
  Previously, $C_6$ was evaluated as an unconstrained product per player ($C_6 = \text{bonus90} \times P(\text{Start}) \times (\text{Attack\_Mult})^{0.75}$), which wildly violated physical reality: high-scoring fixtures over-allocated bonus points ($>6.5$ pts across a match), while 0-0 draws depressed bonus to $<3.0$ pts despite 6 points being guaranteed.
- **Implementation**:
  - **Plackett-Luce Ranking Tournament ([`model/bps_tournament.py`](file:///e:/Fantasy-Premier-League/model/bps_tournament.py))**:
    - Modeled every Premier League fixture as an exact closed tournament across active participants ($P(\text{App}) > 0$).
    - Formulated latent expected BPS propensity $\theta_i$ combining appearance points ($+6/+3$), open play baseline (`bps90`), attacking returns (goals $+24/+18/+12$, assists $+9$), defensive returns (clean sheets $+12$, saves $+2$, DC $+1$, GC penalty $-4$), and disciplinary deductions ($-3$ YC, $-9$ RC).
    - Calculated exact discrete ranking probabilities $P_1(i)$, $P_2(i)$, and $P_3(i)$ via an $O(N)$ and $O(N^2)$ softmax tournament.
    - Enforced exact match conservation: $\sum_{i \in \text{Match}} \mathbb{E}[\text{Bonus}_i] \equiv 6.0 \times \kappa_{\text{tie}} \approx 6.15\text{ pts}$.
  - **Gameweek Pipeline Wiring ([`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Wired `calibrate_fixture_bonus_points()` into `predict_gameweek_fixtures()`, calibrating all single and double gameweek fixtures while adjusting `expected_points` ($xP_{\text{new}} = xP_{\text{old}} - c6_{\text{old}} + c6_{\text{new}}$).
  - **Unit Test Suite ([`model/test_bps_tournament.py`](file:///e:/Fantasy-Premier-League/model/test_bps_tournament.py))**:
    - 7 dedicated unit tests verifying exact conservation ($6.15 \pm 0.01$), 0-0 defensive sweeps (defenders/GKs capture 87.5% of bonus), shootout attacking dominance (>70% to attackers), monotonicity, and DGW accumulation.
- **Verification**:
  - `pytest model/test_negative_binomial.py model/test_minutes_integration.py model/test_ewma_form.py model/test_rolling_form.py model/test_prediction_engine.py model/test_fixture_engine.py model/test_bps_tournament.py`: **86 passed, 0 failed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.
  - `node scripts/check_copy.cjs`: **23 files scanned, 0 errors**.

### 24. P2 & P3 Adversarial Hardening across M-01, M-02 & M-03 (Completed)
- **Problem**:
  1. **Summer Break Amnesia (M-03)**: `calculate_gw_lag()` treated GW38 of May as only $\Delta t = 1$ from August GW1 ($91.7\%$ weight), ignoring 3 months of summer roster turnover, manager changes, and tactical shifts.
  2. **European Congestion on Goalkeepers & CB Cameos (M-02)**: A blanket $0.82\times\text{--}0.88\times$ start penalty was applied to goalkeepers after midweek European ties (where Premier League GKs are never rotated), while center backs were given the same 45% substitute appearance base as attacking wingers.
  3. **Clean Sheet Exposure Timing & $C_{10}$ Upper Tail Leak (M-01)**: Fullbacks subbed at minute 65 had clean sheet expectations evaluated over 90 minutes rather than their 65-minute pitch time, while $C_{10}$ goals conceded penalties $> 11$ goals leaked uncounted probability mass.
- **Implementation**:
  - **Summer Break Gap Discount ([`model/rolling_form.py`](file:///e:/Fantasy-Premier-League/model/rolling_form.py))**:
    - Added `DEFAULT_SUMMER_BREAK_GAP = 4` gameweeks into `calculate_gw_lag()`, appropriately discounting prior-season end form at the start of a new campaign.
  - **GK European Exemption & Positional Sub Base ([`model/minutes_model.py`](file:///e:/Fantasy-Premier-League/model/minutes_model.py))**:
    - Exempted goalkeepers from midweek European rotation fatigue (`if is_gk: midweek_mult = 1.00`).
    - Differentiated `p_sub_base`: 0.01 for GKs, 0.08 for defenders, and 0.45 for midfielders and forwards.
  - **Clean Sheet Pitch Time Scaling & $C_{10}$ Upper Tail Absorption ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py))**:
    - Scaled clean sheet expected goals by pitch exposure conditional on 60+ qualification: $\mu_{\text{CS}} = \text{team\_xgc} \times \frac{\mathbb{E}[M \mid 60+]}{90.0}$.
    - Capped top discrete tier analytically: $P(X \ge 10) = 1.0 - \sum_{k=0}^{9} P(X = k)$ in both Negative Binomial and Poisson formulations.
  - **Unit Test Coverage ([`model/test_ewma_form.py`](file:///e:/Fantasy-Premier-League/model/test_ewma_form.py), [`model/test_minutes_model.py`](file:///e:/Fantasy-Premier-League/model/test_minutes_model.py), [`model/test_negative_binomial.py`](file:///e:/Fantasy-Premier-League/model/test_negative_binomial.py))**:
    - Verified summer break lag accounting, GK European rotation immunity, low defender cameo rates, clean sheet pitch time scaling, and $C_{10}$ tail bounds.
- **Verification**:
  - `pytest model/test_negative_binomial.py model/test_minutes_integration.py model/test_minutes_model.py model/test_ewma_form.py model/test_rolling_form.py model/test_prediction_engine.py model/test_fixture_engine.py model/test_bps_tournament.py`: **96 passed, 0 failed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.
  - `node scripts/check_copy.cjs`: **23 files scanned, 0 errors**.

### 25. Early-Season Captaincy Bayesian Confidence Calibration (M-05 Completed)
- **M-05 Problem Statement**:
  - In `model/solver.py`, the Captaincy Bayesian Confidence regularizer scaled linearly with `season_mins / 720.0`.
  - In early-season gameweeks (GW1–GW4), total elapsed season minutes were strictly limited by calendar time ($0 \le M_{\text{season}} \le 270$).
  - As a result, proven premier talismans (Haaland, Salah, Saka, Palmer) with 2,500+ minutes of established Premier League pedigree were hit with artificial **40% to 60% penalties** on captain bonus points in the solver MILP objective.
- **Architectural & Mathematical Solution ([`model/solver.py`](file:///e:/Fantasy-Premier-League/model/solver.py), [`docs/superpowers/specs/2026-09-04-m05-captaincy-bayesian-calibration-design.md`](file:///e:/Fantasy-Premier-League/docs/superpowers/specs/2026-09-04-m05-captaincy-bayesian-calibration-design.md), [`model/test_captaincy_calibration.py`](file:///e:/Fantasy-Premier-League/model/test_captaincy_calibration.py))**:
  - Implemented `compute_calibrated_captaincy_confidence()` providing Empirical Bayes sample-size blending between current-season minutes ($M_{\text{season}}$) and historical long-form minutes ($M_{\text{long}}$).
  - **Gameweek Horizon**: $M_{\text{horizon}} = \min(M_{\text{target}}, \max(M_{\text{season\_max}}, 90.0 \times \max(0, GW - 1)))$ with $M_{\text{target}} = 720.0$.
  - **Decaying Prior Weight**: $w_{\text{prior}} = \max(0.0, 1.0 - M_{\text{horizon}} / M_{\text{target}})$. Seamlessly transitions from $1.0$ (GW1) down to $0.0$ (GW9+).
  - **Prior-Equivalent Maturity**: $M_{\text{prior\_equiv}} = \min(M_{\text{target}}, M_{\text{target}} \times (M_{\text{long}} / M_{\text{long\_norm}}))$ ($M_{\text{long\_norm}} = 1800.0$ unweighted, $1100.0$ decayed EWMA).
  - **Calibrated Minutes**: $M_{\text{calibrated}} = \min(M_{\text{target}}, M_{\text{season}} + w_{\text{prior}} \times M_{\text{prior\_equiv}})$ if $w_{\text{prior}} > 0$ else $M_{\text{season}}$.
  - **Full Premier Starters**: Haaland, Salah, Palmer, Saka achieve $\text{capt\_conf} = 1.0$ in GW1–GW4 without penalty.
  - **Cameo Protection Maintained**: Low-minute bench players ($M_{\text{long}} \le 90$) maintain $\text{capt\_conf} \le 0.20$, firmly preserving protection against low-minute cameos.
  - **Pipeline Wiring**: Propagated optional `current_gw` through `prepare_solver_dataframe()`, `solve_initial_squad()`, `solve_squad_lineup()`, `solve_weekly_transfers()`, and `solve_multi_horizon_transfers()`.
- **Verification**:
  - `pytest model/test_captaincy_calibration.py`: **9 passed, 0 failed**.
  - `pytest model/test_solver.py model/test_solver_cvar.py model/test_creator_mechanics.py model/test_bps_tournament.py model/test_ewma_form.py`: **60 passed, 0 failed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors**.
  - `python scripts/validate_frontend_copy.py`: **23 files scanned, 0 errors**.

### 26. Expected Auto-Substitution Valuation (M-06) & Defensive Contribution Rate Normalization Audit (M-07) (Completed)
- **M-06 Problem Statement**:
  - Previously, all solver routines (`solve_initial_squad`, `solve_squad_lineup`, `solve_weekly_transfers`, `solve_multi_horizon_transfers`) evaluated bench assets using a crude, flat, position-blind scalar (`bench_weight = 0.05` or `0.10`).
  - This severely distorted tactical decision-making: the solver saw no mathematical difference between having an explosive 4.5M playing reserve in Bench Slot 1 versus an unplayed 4.0M ghost, and failed to account for the decaying probability of needing Bench 1 vs Bench 2 vs Bench 3.
- **M-06 Mathematical & Architectural Solution ([`model/solver.py`](file:///e:/Fantasy-Premier-League/model/solver.py), [`docs/superpowers/specs/2026-09-04-m06-m07-auto-sub-and-c11-design.md`](file:///e:/Fantasy-Premier-League/docs/superpowers/specs/2026-09-04-m06-m07-auto-sub-and-c11-design.md), [`model/test_auto_sub_solver.py`](file:///e:/Fantasy-Premier-League/model/test_auto_sub_solver.py))**:
  - **Dynamic Binomial Auto-Substitution Weights**:
    - Modeled starter absence hazard as a Binomial distribution across 10 outfield starters: $q_{\text{avg}} = \text{mean}(1.0 - p_{\text{app}}) \in [0.02, 0.15]$.
    - Derived exact discrete auto-sub probabilities:
      $$w_1 = P(K \ge 1) = 1 - (1 - q)^{10} \approx 0.35\text{--}0.45$$
      $$w_2 = P(K \ge 2) = 1 - (1 - q)^{10} - 10q(1-q)^9 \approx 0.08\text{--}0.12$$
      $$w_3 = P(K \ge 3) = w_2 - 45q^2(1-q)^8 \approx 0.015\text{--}0.025$$
      $$w_{\text{GK}} = q_{\text{GK}} = \text{mean}(1.0 - p_{\text{app, GK}}) \approx 0.01\text{--}0.03$$
    - Monotonically guarantees $w_1 > w_2 > w_3 > 0.0$ and responds dynamically to rotation/injury hazards.
  - **Linear MILP Bench Partition Formulation**:
    - Introduced binary decision variables $b_{i,1}, b_{i,2}, b_{i,3} \in \{0, 1\}$ for outfield candidates and $b_{i,\text{GK}} \in \{0, 1\}$ for goalkeepers.
    - Implemented exact mutual exclusivity partition constraints:
      $$s_i + b_{i,1} + b_{i,2} + b_{i,3} = x_i \quad (\text{outfield})$$
      $$s_i + b_{i,\text{GK}} = x_i \quad (\text{GK})$$
      $$\sum b_{i,1} = 1, \quad \sum b_{i,2} = 1, \quad \sum b_{i,3} = 1, \quad \sum b_{i,\text{GK}} = 1$$
    - Natural Ordering: Because $w_1 > w_2 > w_3$, the linear solver naturally sorts the highest-xP reserve into Bench Slot 1 without requiring non-linear sorting.
    - Multi-Horizon Transfers: Embedded dynamic gameweek-specific average auto-sub weight $\bar{w}_t = \frac{1}{4}(w_{1,t} + w_{2,t} + w_{3,t} + w_{\text{GK},t})$ per horizon slice $t$.
    - Chip Invariants: Under Bench Boost (`chip='bboost'`), all 15 start ($s_i == x_i$), auto-sub weights set to 0.0 to prevent double counting. Under Free Hit (`chip='freehit'`), bench weights minimized ($w_1=0.10, w_2=0.02, w_3=0.005$) and cost penalties applied to maximize starting XI spend.
- **M-07 Defensive Contribution Rate Normalization Audit ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py))**:
  - Confirmed and verified that $C_{11}$ rate calculation conditions on playing $\ge 60$ minutes: $\lambda_{\text{DC}\mid 60+} = \text{dc90} \times \frac{\mathbb{E}[M \mid 60+]}{90.0}$, gated strictly once on $P(60+)$.
  - Zero double discounting: eliminates the error where rate was scaled by unconditional minutes and then multiplied again by $P(60+)$.
- **Verification**:
  - `pytest model/test_auto_sub_solver.py`: **9 passed, 0 failed**.
  - `pytest model/test_solver.py model/test_solver_cvar.py model/test_captaincy_calibration.py model/test_minutes_integration.py model/test_creator_mechanics.py`: **46 passed, 0 failed**.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors**.
  - `python scripts/validate_frontend_copy.py`: **23 files scanned, 0 errors**.

### 27. Cross-Milestone Adversarial Review (M-01–M-07) & Official FPL Scoring Alignment (Completed)
- **Adversarial Audit & Threat Identification**:
  A rigorous adversarial stress-test across milestones M-01 through M-07 identified critical mathematical edge cases and an essential ruleset alignment requirement:
  1. **$C_{10}$ Goals Conceded 60+ Gating Flaw**: $C_{10}$ was gated behind $P(60+)$, erroneously exempting early-substituted defenders and late defensive substitutes from goals conceded penalties, directly violating official FPL rules.
  2. **Non-Official FPL Scoring Leak ($C_{11}$)**: In standard official Fantasy Premier League, defensive contributions (CBI, tackles) earn BPS towards bonus points, but do *not* award direct fantasy points. Including $C_{11}$ by default in `expected_points` inflated defender xP compared to official FPL scoring.
  3. **Substitute Cameo Contamination of Starter Minutes**: `avg_starter_mins` divided total minutes by all appearances ($starts + subs$), deflating starter minutes when a starter made occasional substitute appearances.
  4. **Veteran Starter Prior Erosion**: In `minutes_model.py`, a strict condition `starts == matches` meant that a single bench appearance dropped a veteran's starting prior $\pi_0$ from 0.95 down to 0.50.
  5. **BPS Open-Play Event Double-Counting**: In `bps_tournament.py`, `raw_bps90` already encompassed historical goals, assists, clean sheets, and appearances, leading to double-counting when modeled discrete match events were added.
  6. **Injured Star Captaincy Calibration Penalty**: In `solver.py`, a calendar-based cutoff ($GW \ge 9 \implies w_{\text{prior}} = 0$) penalized returning premium talismans who missed early matches due to injury.
- **P1 Remediations & Official FPL Configuration Applied**:
  - **$C_{10}$ Decoupling & Partitioning ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Un-gated $C_{10}$ from $P(60+)$ and partitioned into starter duration ($\text{xGC90} \times \frac{\mathbb{E}[M_{\text{starter}}]}{90.0}$) and substitute cameo duration ($\text{xGC90} \times \frac{20.0}{90.0}$).
  - **Official FPL Scoring Alignment Flag ([`model/prediction_engine.py`](file:///e:/Fantasy-Premier-League/model/prediction_engine.py), [`model/fixture_engine.py`](file:///e:/Fantasy-Premier-League/model/fixture_engine.py))**:
    - Introduced `include_c11_in_xp: bool = False` by default across point prediction and fixture engines.
    - Standard FPL predictions strictly match official scoring: $\text{xP} = \sum_{k=1}^{10} C_k$.
    - Added `--include-c11-in-xp` CLI flag to support custom draft leagues or alternative rulesets awarding defensive volume points.
  - **Starter Minutes Decontamination & Veteran Prior Protection ([`model/minutes_model.py`](file:///e:/Fantasy-Premier-League/model/minutes_model.py))**:
    - Decontaminated starter minutes by subtracting estimated substitute cameo minutes: $\max(0, \text{total\_mins} - subs \times 20.0) / starts$.
    - Preserved veteran starting prior for established regulars with $\ge 1800$ physical minutes ($\pi_0 \ge 0.90$).
  - **BPS Baseline Netting ([`model/bps_tournament.py`](file:///e:/Fantasy-Premier-League/model/bps_tournament.py))**:
    - Netted out historical event BPS (goals, assists, CS, appearance) from `raw_bps90` to prevent double-counting with discrete match returns.
  - **Individualized Captaincy Sample Evidence Decay ([`model/solver.py`](file:///e:/Fantasy-Premier-League/model/solver.py))**:
    - Replaced calendar gameweek gating with individualized player season minute decay: $w_{\text{prior}, i} = \max(0, 1 - M_{\text{season}, i} / 720.0)$.
- **Verification**:
  - Full repo test suite: **282 passed, 0 failed** across all 32 test modules in 44.96s.
  - `python scripts/validate_okf.py`: **43 files scanned, 0 errors verified**.
  - `node scripts/check_copy.cjs`: **23 files scanned, 0 errors verified**.

---

### 23. Historical Campaign Club Assignment Fix (Feature 001)
- **Problem**: In the Historical Vault (`HistoricalVault.jsx`), the SQLite archive (`data/pl_history.db`), and the cached frontend data (`frontend/src/data/historical_vault.json`), club names for seasons prior to 2019–20 were misassigned. Because `data/2016-17/teams.csv`, `data/2017-18/teams.csv`, and `data/2018-19/teams.csv` were absent, the compiler defaulted to a static 2016–17 alphabetical table. This caused 2018–19 Liverpool players (Salah, Mané, van Dijk, Alisson, Robertson, Alexander-Arnold) to be displayed as "Middlesbrough" (team ID 12), Hazard as "Everton" (team ID 6), and 2017–18 Salah as "Man City" (team ID 10).
- **Implementation**:
  - **Canonical Season Team Mapping Datasets**: Added canonical, verified `teams.csv` files for `2016-17`, `2017-18`, and `2018-19` with official annual team IDs ($1 \dots 20$) and permanent FPL global `team_code` mappings.
  - **Compiler Robustness & Multi-Season Fallbacks ([`scripts/compile_pl_history.py`](file:///e:/Fantasy-Premier-League/scripts/compile_pl_history.py))**: Upgraded `get_teams_map` to primary `teams.csv`, secondary `raw.json` (`teams` list), tertiary `SEASON_TEAMS_FALLBACK` lookup, and individual player `team_code` fallback via `GLOBAL_TEAM_CODES`.
  - **Automated Frontend Vault Sync (`export_vault_json`)**: Embedded atomic export of `frontend/src/data/historical_vault.json` directly into the compiler, serializing season summaries, full dream teams (starters + bench with detailed stats), and all-time Hall of Fame leaderboards (points and goals).
  - **Regression Shield ([`tests/test_compile_pl_history.py`](file:///e:/Fantasy-Premier-League/tests/test_compile_pl_history.py))**: Added assertions confirming Salah (Liverpool), Hazard (Chelsea), Sterling (Man City), and 0 occurrences of Middlesbrough in the 2018–19 Dream Team across both SQLite and the JSON vault.
- **Verification**:
  - `pytest tests/test_compile_pl_history.py`: **3 / 3 passed**.
  - Gate 1 (OKF Conformance): `python scripts/validate_okf.py`: **43 files scanned, 0 errors**.
  - Gate 2 (Copy & Voice Check): `npm run check-copy --prefix frontend` and `pytest model/test_voice_and_tone.py`: **0 violations**.
  - Gate 3 (Mathematical Attestation): `verify_schema.py` and `verify_solver.py`: **Attestation successful, all invariants satisfied**.
  - Gate 4 (Test Suite & Build): **307 passed** across all test suites in 120s; `npm run build` compiled cleanly in 36.4s.

### 28. Safe Publication & Smaller Delivery (Feature 002)
- **Problem**: Failed pipeline runs could still publish, the guardrail audited empty squads, tests wrote to season data, and the site shipped a 29.60 MiB build with a 1.55 MB entry script.
- **Publication safety**: The guardrail audits the actual solver payload, quarantines failures and stops before frontend export. Pipeline failures return non-zero exit codes, and workflows share one commit queue.
- **Audit honesty**: Fourteen published snapshots (GW5 to GW18) carried a hardcoded `PASSED` verdict and now read `UNVERIFIED`. All 50 entries in `guardrail_audit_log.json` passed with no captain and 0.0 xP, so `latest_audit` no longer reports a pass that did not audit a real squad.
- **Delivery**: Static JSON is fetched on demand from `frontend/public/data/`, tabs are split by route, squad solves run in a cancellable Web Worker, and Marimo, Astryx, the open proxy and the public design lab are gone.
- **Wildcard advice**: The pitch showed "Play your Wildcard" whenever a summary mentioned the chip, including "HOLD WILDCARD". It now follows the solver's leading instruction.
- **Transfer details**: The pitch looks up incoming players after it renders. Missing details disable the reasoning link, and both transfer dialogs no longer fall back to an invented demo move.
- **Verification (2026-12-29)**:
  - `pytest`: **404 passed, 0 failed**, with all 1,538 season and frontend data files unchanged by checksum.
  - A real `sync` run on GW18 completed all nine stages with the offline audit. With the live TypeSafe audit it halted on a low-confidence `formation_invalid` verdict for a legal 3-5-2, quarantined the file and published nothing.
  - API contracts, OKF conformance, both GW2 attesters, frontend tests, lint, copy check and build passed.
  - Build: 720 to 54 files, 31,035,116 to 6,735,760 bytes, including seven more gameweeks (GW12 to GW18). Entry JS: 1,549,513 to 90,012 bytes. Entry CSS: 143,827 to 142,662 bytes.

---

### 29. Live sync, formation checks and delivery (29 December 2026)

- Production returned JSON for entry 9500404 and loaded the GW17 lineup. Removed the redundant frontend rewrite locally.
- The weekly workflow published GW18 in `3a1cdd8e2e`. Its offline audit recorded Haaland as captain and 54.7591 projected points. The first daily run after `1994345ddd` was still pending verification.
- Invalid XI formations and squad position counts halt before TypeSafe. Each TypeSafe halt signal requires at least 80% confidence. A weaker signal alone flags the result for review.
- Vite compacts the 24 published JSON files and loads vault, market and rival comparison styles with their tabs. The vault notebook fetches `/data/historical_vault.json` through Pyodide.
- All 416 tests passed. Checksums matched for 1,548 data files. Both GW2 attesters, OKF validation, API and frontend tests, copy checks and build passed. The build produced 57 files totaling 4,788,270 bytes with 129.49 kB of entry CSS.

## Current Status & Next Horizon

All core phases, the Advanced Strategy Layer, the **Elite Enhancements Layer**, the **Matchup Intelligence Engine**, the **Live Data Pipeline Automation Engine**, the **Dixon-Coles Match Simulator**, the **Continuous Minutes Hazard Engine**, the **Risk-Adjusted CVaR & Auto-Sub Solver**, **Historical Backtesting with Chip Automation**, the **Next-Gen Frontend Cockpit with Reactive 4-Chip Projections**, the **Autonomous Gameweek Transition Orchestrator**, the **100% Native FPL Opta Data Engine**, **Phases 1–4 of the Multi-User Live Platform Rebuild**, the **FPL Dugout Rebranding & Complete 6-Surface Fan-Friendly Copy Transformation**, **Frontend Prop Alignment & Pipeline Unification**, **Promoted Clubs Calibration & Institutional UI Polish**, **Creator-Aligned Model Mechanics & Solver Optimizations**, **Intuitive Tactical Cockpit Upgrades with Automated Voice/Tone Enforcement**, **In-Season Squad Consistency & Transfer Feasibility Alignment**, **Persistent Squad Snapshot Locking & Transfer Continuity Guardrails**, the **Advanced Probabilistic Refinements M-01, M-02 & M-03 (Milestone 21)**, the **Adversarial P1 Hardening (Milestone 22)**, the **Order-Statistic Tournament Modeling for BPS M-04 (Milestone 23)**, the **Complete P2/P3 Hardening Pass (Milestone 24)**, the **Early-Season Captaincy Bayesian Confidence Calibration M-05 (Milestone 25)**, the **Expected Auto-Substitution Valuation M-06 & C11 Rate Normalization M-07 (Milestone 26)**, and the **Cross-Milestone Adversarial Review & Official FPL Scoring Alignment (Milestone 27)** are **complete, robust, and production-verified**. All planned modeling milestones M-01 through M-07 are now fully completed and hardened!

For complete operational playbooks and design standards:
- 👉 **[DESIGN.md](file:///E:/Fantasy-Premier-League/DESIGN.md)**
- 👉 **[docs/voice-and-tone-guide.md](file:///E:/Fantasy-Premier-League/docs/voice-and-tone-guide.md)**
- 👉 **[docs/HANDOVER_AND_ROADMAP.md](file:///E:/Fantasy-Premier-League/docs/HANDOVER_AND_ROADMAP.md)**









