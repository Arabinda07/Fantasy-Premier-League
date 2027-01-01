---
name: FPL-Quantitative-Analytics-Terminal
version: 2.0.0
description: Matchday radio-wire decision cockpit for Fantasy Premier League management (Direction J, locked 2026-09-21).
colors:
  canvas: "#18181B"
  surface-1: "#1C1C20"
  surface-2: "#232328"
  surface-subtle: "#2A2A30"
  primary-emerald: "oklch(0.72 0.19 155)"
  captaincy-amber: "oklch(0.78 0.17 75)"
  hazard-crimson: "oklch(0.63 0.22 25)"
  defensive-blue: "oklch(0.65 0.18 250)"
  assist-cyan: "oklch(0.74 0.14 210)"
  pitch-base: "oklch(0.24 0.08 158)"
  pitch-stripe: "oklch(0.20 0.07 158)"
  text-primary: "#F4F4F5"
  text-secondary: "#D4D4D8"
  text-muted: "#A2A2AB"
  text-inverse: "#18181B"
  on-primary: "{colors.text-inverse}"
  on-amber: "{colors.text-inverse}"
  on-crimson: "{colors.text-primary}"
  on-blue: "{colors.text-primary}"
  on-cyan: "{colors.text-inverse}"
  pos-gk: "{colors.captaincy-amber}"
  pos-def: "{colors.defensive-blue}"
  pos-mid: "{colors.primary-emerald}"
  pos-fwd: "{colors.hazard-crimson}"
  fdr-1: "#1B5E20"
  fdr-2: "#006C60"
  fdr-3: "#455A64"
  fdr-4: "#AB4000"
  fdr-5: "#B71C1C"
  error: "{colors.hazard-crimson}"
  warning: "{colors.captaincy-amber}"
  border-subtle: "rgba(255, 255, 255, 0.08)"
  border-medium: "rgba(255, 255, 255, 0.15)"
  border-active: "rgba(16, 185, 129, 0.50)"
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.02em
  h1:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: 800
    lineHeight: 1.2
  h2:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: 700
    lineHeight: 1.3
  h3:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: 700
    lineHeight: 1.4
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.8125rem
    fontWeight: 500
    lineHeight: 1.5
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: 500
    lineHeight: 1.4
  mono-data:
    fontFamily: JetBrains Mono
    fontSize: 0.75rem
    fontWeight: 700
    letterSpacing: -0.01em
    fontFeature: "'tnum' 1"
  label-caps:
    fontFamily: JetBrains Mono
    fontSize: 0.75rem
    fontWeight: 800
    letterSpacing: 0.05em
rounded:
  xs: 3px
  sm: 4px
  md: 6px
  lg: 8px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
motion:
  curve-snappy: "cubic-bezier(0.16, 1, 0.3, 1)"
  curve-instant: "cubic-bezier(0, 0, 0.2, 1)"
  duration-fast: "120ms"
  duration-normal: "180ms"
components:
  plan-moves:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    border: "none"
  wire-slug:
    textColor: "{colors.text-muted}"
    fontSize: 12px
    fontWeight: 800
    letterSpacing: 0.09em
---

# DESIGN.md — FPL Dugout Design System & Architecture

## 1. System Overview & Register

**FPL Dugout Analytics Terminal** is an institutional-grade sports analytics and mathematical decision cockpit modeled after financial engineering platforms (*Bloomberg Terminal*, *StatsBomb IQ*, *OptaPro*). It is designed specifically for quantitative Fantasy Premier League managers and data scientists seeking mathematical edges, LP solver optimizations, and probabilistic risk mitigation.

**Governing direction: Direction J, "Matchday Radio Wire"** (locked by the owner on 2026-09-21; full brief in `ROUND-2-CONTEXT.md`). The interface reads like a live matchday dispatch: fast typographic scanning and generous space instead of nested boxes, borders and badge pills.

- **Warm charcoal ground** (`--bg-canvas: #18181B`) on every tab and viewport.
- **Two-colour letterforms**: cream (`--text-primary`) for what matters, zinc (`--text-muted`) for context. Hierarchy comes from size and weight jumps, never fills.
- **No decorative borders or pills.** Grouping comes from vertical rhythm, column alignment and whitespace (64px desktop / 32px mobile gutters).
- **Tabular monospace** for every point, price and odds value.
- **Colour exception**: FDR 1–5 and up/down deltas may use colour, but always next to a number or arrow, never alone.

**Migration status** — All seven tabs use Direction J. Use the shared interaction controls in §5.24 for new work.

---

## 2. Colors & Perceptual Colorimetry

Warm charcoal neutrals plus a two-colour letterform system. Use neutral surface and text tokens for Direction J controls. Reserve semantic colour for numbered FDR values and signed deltas.

### 2.1 Color Tokens

- **Canvas (`--bg-canvas: #18181B`):** Warm charcoal ground, constant everywhere.
- **Surface 1 (`--bg-surface-1: #1C1C20`):** Legacy panels, modals, select menus.
- **Surface 2 (`--bg-surface-2: #232328`):** Legacy cards and table rows.
- **Surface Subtle (`--bg-surface-subtle: #2A2A30`):** Legacy hover and selection fills.
- **Cream (`--text-primary: #F4F4F5`):** Primary letterform role (about 65%): names, projected points, key telemetry.
- **Zinc light (`--text-secondary: #D4D4D8`):** Body copy on legacy surfaces.
- **Zinc (`--text-muted`)** carries secondary context such as opponents and labels. The lighter zinc works across the charcoal surfaces.
- **Pitch Base (`oklch(0.24 0.08 158)` / `--bg-pitch-base: #064030`):** Pitch canvas field base.
- **Pitch Stripe (`oklch(0.20 0.07 158)` / `--bg-pitch-stripe: #053326`):** Alternating pitch mowing pattern.
- **Emerald (`oklch(0.72 0.19 155)` / `--accent-emerald: #10B981`)** remains available for legacy accents and positive deltas.
- **Captaincy Amber (`oklch(0.78 0.17 75)` / `--accent-amber: #F59E0B`):** Captaincy indicators (`[C]`), GK positional role, warning thresholds, and market price fallers.
- **Hazard Crimson (`oklch(0.63 0.22 25)` / `--accent-crimson: #EF4444`):** Rival danger men, high effective ownership threat exposure, FWD positional role, and injury flags.
- **Defensive Blue (`oklch(0.65 0.18 250)` / `--accent-blue: #3B82F6`):** DEF positional role and clean sheet probability distributions.
- **Assist Cyan (`oklch(0.74 0.14 210)` / `--accent-cyan: #06B6D4`):** Expected assists (`xA`), key creative metrics, and Rank Shield state.
- **FDR Difficulty Scale (Official 1–5 Matrix)**:
  - FDR 1: `--fdr-1: #1B5E20` (Text: `--on-fdr-1: #E8F5E9`)
  - FDR 2: `--fdr-2: #006C60` (Text: `--on-fdr-2: #E0F2F1`)
  - FDR 3: `--fdr-3: #455A64` (Text: `--on-fdr-3: #ECEFF1`)
  - FDR 4: `--fdr-4: #AB4000` (Text: `--on-fdr-4: #FFF3E0`)
  - FDR 5: `--fdr-5: #B71C1C` (Text: `--on-fdr-5: #FFEBEE`)

---

### 2.2 Inherited Surface Scope Architecture

Each tab panel carries a `.surface-scope-<tab>` class (`pitch`, `planner`, `rivals`, `fixtures`, `market`, `studio`, `vault`). Under Direction J these are **namespaces only**: there are no per-tab accent colours, and the old `--scope-*` variables have been removed. Use the scope class to limit tab-specific rules, not to recolour.

---

### 2.3 Text-on-Accent & Contrast Matrix

Every colored tag, chip, or banner strictly enforces paired text tokens satisfying WCAG AA (minimum 4.5:1 for body, 3:1 for graphical UI):

| Accent Token | Background Hex | Mandatory Paired Text Token | Contrast Ratio |
|---|---|---|---|
| `primary-emerald` | `#10B981` | `text-inverse` (`#090D16`) | **10.8 : 1** (Passes AAA) |
| `captaincy-amber` | `#F59E0B` | `text-inverse` (`#090D16`) | **11.4 : 1** (Passes AAA) |
| `hazard-crimson` | `#EF4444` | `text-primary` (`#F8FAFC`) | **4.9 : 1** (Passes AA) |
| `defensive-blue` | `#3B82F6` | `text-primary` (`#F8FAFC`) | **5.2 : 1** (Passes AA) |
| `assist-cyan` | `#06B6D4` | `text-inverse` (`#090D16`) | **9.6 : 1** (Passes AAA) |
| `canvas` | `#18181B` | `text-primary` (`#F4F4F5`) | **16.1 : 1** (Passes AAA) |
| `canvas` | `#18181B` | `text-muted` (`#A2A2AB`) | **6.9 : 1** (Passes AA) |
| `surface-1` | `#1C1C20` | `text-secondary` (`#D4D4D8`) | **11.5 : 1** (Passes AAA) |

---

## 3. Typography & Typesetting System

Typography establishes an unambiguous distinction between **functional UI chrome** and **high-density numerical telemetry**.

- **Sans-Serif (`Plus Jakarta Sans`)**: Clean geometric grotesk for dashboard navigation, headers, button labels, tabs, and player web names.
- **Monospace (`JetBrains Mono` / `IBM Plex Mono`)**: Tabular figures enabled with `font-feature-settings: "tnum" 1` for all statistical metrics, expected points ($xP$), prices ($\text{\pounds}m$), ownership percentages, and Poisson clean sheet probabilities.

### 3.1 8-Step Whole-Pixel Typographic Ramp

| Token | Size | Weight | Tracking | Purpose |
|---|---|---|---|---|
| `--text-2xs` | `0.75rem` | `700` | `+0.05em` | Micro status tags, set-piece roles (`PK1`, `FK1`) |
| `--text-xs` | `0.75rem` | `700` | `+0.04em` | Squircle positional badges (`[MID]`), metadata chips |
| `--text-sm` | `0.75rem` | `600` | `+0.02em` | Cost readouts, club abbreviations, FDR labels |
| `--text-base` | `0.8125rem` | `500` | `0` | Subtitle notes, fixture opponent text, metadata |
| `--text-md` | `0.875rem` | `500` / `600` | `0` | Standard data table cells, player display names |
| `--text-lg` | `0.9375rem` | `700` | `-0.01em` | Card section titles, workbench group headers |
| `--text-xl` | `1rem` | `700` | `-0.02em` | Drawer headers, modal titles, panel headlines |
| `--text-2xl` | `1.1875rem` | `800` | `-0.02em` | Terminal brand title, major workbench titles |
| `--text-name` | `15px` | `600` / `800` captain | `0` | Direction J player names and status values |
| `--text-hero-mobile` | `64px` | `800` | `-0.04em` | Matchday hero number, ≤768px |
| `--text-hero` | `88px` | `800` | `-0.04em` | Matchday hero number (line-height `0.9`) |
| `--text-hero-xl` | `104px` | `800` | `-0.04em` | Matchday hero number, ≥1280px |

The Forecaster places projected points beside each name. Keep Planner headings and actions in sentence case.

### 3.2 Typesetting Rules
1. **Never use proportional fonts for statistical metrics**: All tables, points readouts, prices, and percentages must render with `--font-mono` and `font-feature-settings: "tnum" 1`.
2. **Measure discipline**: Descriptive body text and strategy advice must stay within a comfortable 45–75 character measure.
3. **Perceptual dark compensation**: On dark surfaces (`#090D16` / `#111726`), secondary text uses slightly elevated tracking (`+0.01em` to `+0.02em`) and higher contrast (`#CBD5E1`).

---

## 4. Layout & Spatial Geometry

All layouts adhere to an **8px base spatial grid with 4px sub-increments**:

### 4.1 Spatial Scale
- **`--space-1: 2px`**: Hairline offsets, border gaps.
- **`--space-2: 4px`**: Micro badge internal padding, icon-to-label gaps.
- **`--space-3: 6px`**: Tight control gaps, pill internal padding.
- **`--space-4: 8px`**: Standard button internal padding, control rail gaps.
- **`--space-5: 12px`**: Card internal padding, toolbar padding.
- **`--space-6: 16px`**: Panel internal padding and section margins.
- **`--space-7: 20px`**: Workbench gutters and bento grid gaps.
- **`--space-8: 24px`**: Container outer padding and modal margins.
- **`--space-9: 32px`**: Direction J mobile gutter, pitch row gap.
- **`--space-10: 48px`**: Direction J context-column section gap.
- **`--space-11: 64px`**: Direction J desktop gutter between summary, pitch and context.

### 4.2 Concentric Squircle Radius Scale
Direction J surfaces have no boxes, so they use no radius. Legacy tabs keep this concentric squircle scale until they migrate:
- **Panels, Drawers & Modals:** `8px` (`--radius-lg`)
- **Player & Telemetry Cards:** `6px` (`--radius-md`)
- **Interactive Switchers & Inputs:** `4px` (`--radius-sm`)
- **Data Chips, Status Tags & Role Badges:** `3px` (`--radius-xs`)

Concentric radius formula:
$$R_{\text{child}} = R_{\text{parent}} - \text{Padding}$$

---

## 5. Catalog of Repeatable Elements

All frontend surfaces are constructed by composing the following standardized repeatable elements:

### 5.0 Navigation and squad source (`Header.jsx`)

The masthead shares the main content gutters. Seven desktop tabs use arrow keys and Home/End. At 700px and below, show Lineup, Plan, Research and League. Research reveals Fixtures, Prices and Forecaster. The native main menu contains Historical archive and Team settings. All existing hash routes remain available.

The source line identifies a demo or the connected manager and squad week. Show the planning week separately and date the sync or snapshot check in IST. Flag snapshots older than 48 hours.

### 5.1 Lineup briefing (`TacticalPitch.jsx`, `.briefing`)

Lead with the gameweek, status and IST deadline. If the deadline is unavailable, link to the official check. After the deadline a connected squad is read-only. Label the interactive demo as a replay. Archives show the saved projection or final points and rank. A missed week explains why there is no squad.

Lead with one captain-inclusive projection for the displayed XI. Show the number of moves, hit and bank for the proposed XI. Keep proposed transfers, the free-transfer assumption or estimate, the comparison with rolling and the official FPL reminder together in the supporting column. Review transfers opens the full cost and allowance breakdown. Open Planner keeps the selected week. Explicitly identify unavailable hold projections. Never substitute the current XI total for holding.

### 5.2 Transfer pairs (`.plan-moves`)

Align outgoing names, arrows and incoming names across rows. Set outgoing names in secondary text and incoming names in bold cream. In Planner, a trailing chevron marks a row that opens a comparison. Lineup review uses the same alignment without interactive controls.

### 5.3 Formation and player (`.xi-formation`, `PlayerCard.jsx`)

Group the XI by position in four centred rows. Align names, tabular points and opponents across each row. Use text for captaincy, changed players and availability. Show the captain multiplier beside the multiplied score. A player button opens the scouting report. A separate opponent and venue button opens the match preview when available. Keep both targets at least 44px tall, with visible keyboard focus. Vault uses the season formation in §5.22.

In Try swaps, the player button selects a starter or substitute. Emphasize the selected name with weight and expose `aria-pressed`. Announce successful swaps and formation errors in `.swap-help`. Escape clears a selection, then ends swap mode.

### 5.4 Captaincy and bench (`.armband`, `.xi-bench`)

Use labelled starter selects for captain and vice-captain. Choosing the other armband holder exchanges the roles. Show the comparison captain when available. An ordered list shares the player and fixture actions with the formation. Label the reserve keeper GK and number the outfield substitutes in priority order. Bench Boost includes all four in the total and keeps the scoring bench visible.

### 5.5 Player finder and comparison (`TransferWorkbench.jsx`, `workbench.css`)

- Keep search, maximum price in millions, position and sort in reading order. On phones the two inputs sit above the two selects. Search by name or club and sort by projected points or price. Flat rows align price, projected points and a separate scouting action. Show an initial 12 results and reveal more on request. Squad players remain available for scouting. An empty result set has its own status.
- Place the inline comparison above the finder. Use a table with Out and In columns for tabular projected points, price, start chance, goals and assists per 90. A resolved planned move preselects its outgoing player. A manual comparison requires an explicit same-position squad choice. Keep unavailable values as dashes and give unresolved pairs or absent outgoing options their own message.
- Show the signed player points difference and cost or saving beside the table on wide screens and below it on phones. Prefer the squad selling price and label a fallback estimate. Team projections and bank movement belong in §5.16.
- Focus the comparison heading on selection. Reset or Escape returns focus to the initiating control, with search as the fallback when that control disappears.

### 5.6 League position (`.league`)

Show the manager’s league rank only from their own standings row. Lead with the gap to the manager one place above. For a leader or an incomplete table, label the closest tracked comparison explicitly. Keep unknown rank and points unavailable. Use the selected squad’s captain and the comparison in §5.18.

### 5.7 Fixture cell (`.heatmap-table`)

One button per match shows the opponent code, H or A and numbered difficulty with the paired FDR tokens. Name both clubs, venue, week and rating for assistive technology. Stack doubles and label blanks. Preserve the club column while scrolling longer runs.

### 5.8 Affordability (`.prices`, `.price-moves`)

Lead with the dated snapshot, Planner’s balance after the week’s moves and the margin or shortfall after one £0.1m rise. Align Sell and Buy names with their prices. Mark estimated sales. Never reconstruct a missing balance from estimates. Omit moves for closed connected weeks, archives and mismatched forecasts.

### 5.9 Season story (`.vault-story`)

Pair one season-leading point total with a sentence about that season’s leaders. The year selector and adjacent season buttons update the story and Dream Team together. Keep archive selection independent of the manager’s live week.

### 5.10 Drawers & Modals (Direction J Polish)
- Use `data-dismiss` on Close buttons. Escape, backdrop clicks and Close cancel pending form requests immediately. The native dialog and backdrop fade for the fast motion token before focus returns. Reduced motion skips the fade.
- [Dialog](frontend/src/components/Controls.jsx) uses native focus handling, Escape, focus return and a labelled heading. The page stays in place while the dialog scrolls. The default `focused` variant becomes a phone sheet for onboarding and sync. Use `panel` for player and fixture investigations, and `detail` for checklists, breakdowns and historical records. Panels and details fill the phone viewport. Keep the heading and close button visible during scrolling.
- **Standard Telemetry Popover Architecture (`TelemetryPopover.jsx`)**:
  - Use the labelled native popover for short supporting notes. Keep the primary decision and unavailable states visible on the page.
- **Match preview** (`FixtureProbabilityDrawer.jsx`, `.match-preview`) uses a panel dialog with the fixture title, three match outcomes, clean sheets and goal chances. Expand Score probabilities for the home-by-away matrix. Match the supplied clubs and fixture ID where available. Show a dash for absent probabilities and preserve published zeroes.

- **Team settings and onboarding** share `TeamForm` in a focused dialog. Offer the demo before the first input. Keep ID guidance beside labelled inputs and retain failed submissions. Group squad identity, bank, estimated free transfers and sync time together. Show a dash for missing values. Clear the league field when the Team ID changes.
- **Scouting report** (`PlayerDNAInspector.jsx`, `.scouting`) shows the player, club, position and forecast week. Pair each available figure with a label in `.scout-stats`. Separate points scored from projected points, starting chances and fixture odds. Put scoring contributions and secondary facts in disclosures. When the forecast is unavailable, keep identity and any actual score and omit stale prices, news, statistics and fixtures.
- **Fixture outlook and comparison** show up to three scheduled matches, including both fixtures in a double. Only show odds for the selected week. Compare in Planner carries the player and gameweek into §5.5 and offers a return to the originating report.
- **Lineup transfer review** (`TransferBreakdownModal.jsx`) uses a `detail` dialog headed by the selected gameweek, with a visible Close button and a heading aligned to the content gutter. Render `PlanSummary` from §5.16 with plain move rows and the applicable FPL verification or replay message. Open player comparisons inline in Planner (§5.5).
- **Matchday checklist** uses the six local checks in §5.23.

### 5.11 Progressive Disclosure Tray (`.nike-collapsible-section` / `<CollapsibleSection>`)
- **Container**: Sharp 0px corners (`var(--radius-sharp)`), solid `#181818` background, 1px hairline border (`var(--border-subtle)`).
- **Header**: Accessible button trigger (`role="button"`, `aria-expanded`), uppercase title, optional pill badge (`badge-neutral`, `badge-accent`, `badge-warning`), and smooth rotating chevron (`CaretDown`).
- **Content Area**: CSS grid 0fr → 1fr zero-layout-shift transition. Eliminates viewport clutter by tucking auxiliary tables and reserves away until requested.

### 5.12 Retired
`.nike-hero-card`, `.nike-pill-cta` and `<HeroFocusCard>` were removed in round 2 (unused, and pill CTAs break Direction J).

### 5.13 Lineup layout and simulations (`TacticalPitch.jsx`, `lineup.css`)

- Use a single 1.2fr 1fr grid for the briefing. The projection and formation share the first column. Transfer review, captaincy, bench and checklist follow in the second column and stack below the pitch at 768px and below. Edit lineup reveals goals, chips and swaps. Closing the editor cancels swap selection and keeps applied simulations visible.
- Current XI reflects the manager’s picks. Offer Proposed XI only when all 15 players reconcile with the published moves. Use the published net projection for the unchanged proposal. After local edits, recalculate the XI including captaincy and subtract a known hit once. Current XI and separate chip squads exclude proposed transfers.
- Goal previews use the current squad. Triple Captain and Bench Boost rescore the displayed picks. Wildcard and Free Hit show separate squads with fixed armbands. Keep one XI choice keyboard accessible even when a preview clears both selections. Reset clears local edits and chip effects. Never write simulations to the manager’s squad.

### 5.14 Fixture difficulty and swings (`.fixture-run`)

Explain the numbered scale, venue and direction arrows in place. Show the largest difficulty change between consecutive scheduled weeks beside the team average. Compare weekly averages for doubles and skip changes across blanks.

### 5.15 League standings (`.league-table`)

Place tracked managers below the comparison. Show league rank, name, team and points in a single responsive row. The selected rival has a pressed state. Choosing a manager returns focus to the updated comparison heading. Offer team settings when league data is absent.

### 5.16 Transfer planner and shared plan summary

Use the native `.plan-reasons` disclosure for evidence for and against a move and the consequences of waiting. Keep the player difference separate from the complete plan. Show a gain only when comparable hold points are published.

- `MultiGwPlanner.jsx` leads with published weeks and the deadline. `.plan-weeks` uses the shared radio group (§5.24), with the move count or Hold beneath each week. Changing weeks clears the comparison. Move rows become comparison buttons and the finder is available only for the active week with matching player forecasts. Explore alternatives opens general search. A move opens the comparison and filters alternatives to the outgoing player’s position. Direct scouting links open the finder automatically. Close search or change weeks to return to the plan.
- `PlanSummary` shares the decision between Planner and Lineup transfer review. Show every move or a hold, including the five-transfer limit when reached. Pair the published after-hit projection with the hit, remaining bank (starting balance and spend or saving under the comparison disclosure), and free transfers before, after and next week when applicable. Label the demo assumption or connected estimate. Show a team difference only with a comparable hold projection. Planner places the decision and impact side by side on wide screens and stacks them at narrow widths.
- `.plan-totals` uses a collapsed native disclosure for multiple weeks. Show the combined projection when every after-hit total exists. List weekly after-hit scores and supported comparisons to holding. Use a Hold label for hold weeks when the comparison column is present.
- Report deadline loading, missing plans and missing forecasts in context. A missing deadline links to the official FPL check, and a missing plan offers Retry. Suppress advice for absent squads, archives, completed weeks, stale connected forecasts and expired connected deadlines. Label expired demo plans as replays and omit live transfer instructions.

### 5.17 Forecaster controls (`.forecast-tools`)

Use the shared position choices, player or club search and paginated results. Keep the latest average miss and week visible in the accuracy disclosure. Expand it for positional results and outliers. Simulate changes reveals both sensitivity sliders and a further disclosure for the positional assumptions. Distinguish simulated rankings from published points.

### 5.18 Squad comparison (`.duel`)

Compare captains and aligned columns of unique picks ordered by projected points. Use full-width player buttons for scouting. The signed swing includes bench players and excludes captain bonuses. Leave it unavailable when a squad is incomplete.

### 5.19 Fixture window (`.fixture-options`, `.fixture-scroll`)

Default to five visible gameweeks on phones. Offer three, five, eight or all 38 weeks and an independent squad filter that includes substitutes. Mark the selected week’s column heading with `aria-current="true"` and bold charcoal type on cream. Preserve the FDR colours below it. Sort by average difficulty across rated fixtures in the indicated run. Count both matches in a double and skip blanks.

### 5.20 Squad prices and market activity (`.price-row`, `.market-lists`)

Place owned players before wider activity. Align buy and sell prices and signed net moves. Keep demand separate from price predictions. Separate the most bought and sold players, stack the lists on phones and offer scouting from each row. Distinguish empty groups from an unavailable feed.

### 5.21 Player projections (`.forecast-player`, `.forecast-points`)

Align rank, player, fixture, estimated chance of 60 minutes, price and published xP in a single scouting button. Keep team news visible in the row in place of a potentially conflicting estimate. On compact screens keep playing time in the player report alongside points per £1m and scoring contributions. Retain missing values as dashes. Simulations retain published xP for comparison.

### 5.22 Historical Vault (`.vault-team`, `.vault-record`, `.vault-history`)

Use shared choices for Dream Team, Records and Seasons. Wrap each formation line independently and keep the bench separate. Records switch between points and goals. The sortable season list opens the selected Dream Team. Player buttons open a detail dialog that compares available Dream Team and record appearances by stable player code. Preserve the season, view, scroll position and triggering control on dismissal.

### 5.23 Matchday checklist (`MatchdayHandoverModal.jsx`, `.handover`)

Identify the team, week and displayed XI. Give transfers, starters, captain, vice-captain, ordered bench and chip one labelled checkbox each. Announce the count and enable Mark reviewed after all six checks. Reopening restores a completed review for that manager, demo or connected squad, season, week and lineup. Undo review clears only that review.

Keep the official FPL link separate from the local action. When no deadline is available, ask the manager to check it on FPL. For expired demo replays, mark the deadline as passed and omit the handoff and live transfer instructions in both dialogs.

### 5.24 Shared interaction controls

- [ChoiceGroup and Choice](frontend/src/components/Controls.jsx) render tabs with `aria-selected` and radio groups with `aria-checked`. Arrow keys, Home and End move selection. The selected option is the only tab stop. During a separate Lineup preview, Current XI is the fallback tab stop. Independent toggles use `aria-pressed`.
- Use cream and heavier type for selected choices, with quieter zinc for inactive ones. Use neutral text or surface changes on hover and press, and the cream `:focus-visible` outline for keyboard focus. Keep wire actions and icon controls at least 44px in each direction. Reserve underlining for inline links that need it and occasional hover cues on text actions.
- [TelemetryPopover](frontend/src/components/TelemetryPopover.jsx) anchors the native popover to its trigger on desktop and opens at the bottom on compact screens.
- [CollapsibleSection](frontend/src/components/CollapsibleSection.jsx) uses a disclosure button with `aria-expanded`. Breadcrumbs use a labelled navigation element and `aria-current`.
- [Loading](frontend/src/components/Controls.jsx) announces one status and uses static, decorative rows. Lineup and Planner share the responsive briefing grid. Initial loads reserve the masthead and page gutters. Player reports keep the same panel and Close button as the data arrives.
- [App](frontend/src/App.jsx) uses a retry button for failed requests and a bottom-end status region for up to three transient notices.

---

### 5.25 Navigation and hierarchy (Header.jsx, Footer.jsx)

Keep seven desktop destinations. Use muted zinc and medium weight for inactive navigation and cream bold type for the selected destination. The phone navigation keeps Lineup, Plan, Research, Rivals and More at the bottom with safe-area clearance. At enlarged text sizes allow it to flow with content. Research exposes Fixtures, Prices and Forecaster. More opens the archive and settings. The footer contains attribution and the repository link only.

Keep squad identity, stale or mismatched data warnings and the check time visible outside the Vault. Use opaque text tokens for supporting copy and avoid fading entire groups of controls.

## 6. Motion & Interaction Physics

State transitions are crisp, deterministic, and instantaneous:
- **Snappy Easing (`--ease-snappy`):** `cubic-bezier(0.16, 1, 0.3, 1)` for drawers, slide-overs, and expanding panels ($180\text{ms}$).
- **Instant Easing (`--ease-instant`):** `cubic-bezier(0, 0, 0.2, 1)` for button hovers, tab switches, and chip selections ($120\text{ms}$).
- **Zero Scroll Hijacking:** Standard browser scrolling behavior is strictly preserved.

---

## 7. Absolute Anti-Slop Manifesto

| Anti-Pattern (Strictly Banned) | Institutional Requirement |
|---|---|
| ❌ Translucent "Dark Glass" or `backdrop-filter: blur()` | ✅ Solid, opaque tokenized surfaces (`#090D16`, `#111726`, `#182035`). |
| ❌ Capsule bubble pills and badge stacks | ✅ One zinc uppercase status word, set as type. |
| ❌ Floating glowing dots, pulsing orbs, or neon shadow halos | ✅ Weight and size for emphasis. |
| ❌ Decorative 1px boxes around players, metrics or panels | ✅ Vertical rhythm, column alignment and whitespace. |
| ❌ Colour as decoration (position colours, amber captain, per-tab accents) | ✅ Cream / zinc letterforms; colour only for FDR and deltas, always paired with a number or arrow. |
| ❌ Decorative emojis (`⚡`, `🚀`, `🎯`, `✨`) in headers | ✅ Precise Phosphor / SVG icons and typographic tags. |
| ❌ Multi-hue decorative gradient fills | ✅ Flat charcoal ground (`var(--bg-canvas)`). |
| ❌ Proportional fonts for numerical statistics | ✅ Fixed-width tabular monospace typography (`JetBrains Mono`). |
| ❌ Duplicate strategy/scenario selectors stacked on one screen | ✅ Single unified control deck with contextual feedback. |
| ❌ Hardcoded ad-hoc hex colors in JSX components | ✅ Strict CSS custom property references (`var(--text-primary)`, `var(--bg-surface-2)`). |

---

## 8. Bi-Directional Design System Governance

To eliminate design drift across multi-agent sessions, all contributors and coding agents must abide by the **Bi-Directional Contract**:

1. **DESIGN.md → Code (Mandatory Consumption)**:
   - Prior to modifying any component under `frontend/src/`, agents must inspect this document.
   - All styling must reuse the repeatable elements and CSS custom property tokens defined above. New work follows Direction J (§1).
   - Introducing one-off hex colors, decorative borders, pills, or un-tokenized spacing is a constitutional violation. Hex values live only in `:root` in `frontend/src/styles/index.css`.

2. **Code → DESIGN.md (Mandatory Reciprocal Documentation)**:
   - When an agent implements a new repeatable UI component, layout primitive, or variant in `frontend/src/`, the agent is contractually mandated to document it in this file in the exact same pull request or task.

3. **Validation Gates**:
   - Run the Impeccable detector: `node .agent/skills/impeccable/scripts/detect.mjs --json frontend/src`
   - Run the voice & tone validator: `npm run check-copy`
   - Run the frontend build: `npm run build`
