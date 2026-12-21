# Next development steps

## Current milestone: playable vertical slice
- [x] Balance harness: `tests/balance/*.test.ts` run via `npm run test:balance` — 5/5 passing, §10 targets verified, artifact `artifacts/balance/balance-report.json` (see TEST_RESULTS.md 2026-12-08 increment).
- [x] Normalised `DayReport.marketShare` fix + unit tests (found via balance harness).
- [x] `scripts/audit-licenses.mjs` created — audits `package-lock.json` against GPL-3.0-or-later, fails on incompatible/unknown; `caniuse-lite` CC-BY-4.0 documented as dev-only exception (LICENSES.md). 150 packages, exit 0.
- [x] Engine defect fixes with regression tests first (`tests/engine-fixes.test.ts`, 6 tests red → green): loan ownership in `processLoanPayments`, unique loan ids via `GameState.nextLoanId`, rival schedule resize on channel upgrade, `findBlockStart` boundary fix + `clearProgramme`, expired-licence schedule cleanup in `resolveDay` (Milestone 6, see PROGRESS.md/TEST_RESULTS.md).
- [x] Tune rival economy: rivals used to go bankrupt ≈ day 175 on every seed. Fixed via forecast-based rival signing (`SIGN_MARGIN` 1.05 + niche fallback), contract penalty formula fix, offer difficulty band `ref × (0.22 + 0.22·rand)`, `CONTRACT_VISIBLE_SLOTS` 4, licence-buy caps, 12-day schedule rotation and working-capital loans (`src/engine/rivals.ts`, `src/engine/ads.ts`, `src/engine/config.ts`); balance target "rivals stay viable through year 1" added to the harness and passing on all 5 seeds — all 15 rivals survive day 400 with positive cash and real contract income (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 rival-economy increment).
- [x] Deepen rival economy: rebalanced rival fixed costs and removed loan lifeline — the old "~117–125k fixed costs" figure was a ledger-truncation artifact; true fixed costs were ~429–431k/400 days (84% transmitter at 900/day/station). `TRANSMITTER_COST_PER_DAY` 900 → 300, removed the inverted `SIGN_FALLBACK_MARGIN_BONUS`, schedule rotation now keeps contract-needed blocks (`contractProtectedIds` + `clearRange`). Result: fixed costs ~190k/rival, 12/15 rivals never carry a loan, all rivals finish with positive cash; new harness target "rivals stay alive without leaning on debt" (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 rival-economy deepening).
- [x] Follow-up (optional, measured 2026-12-09): investigated the cash-negative specialists/builders (opNet −115k to −208k) via the "more rival airtime" candidate — rejected in all three tested configurations (fill-20 failed the debt-free harness target twice at 5/15; fill-16 passed 7/7 but only threshold-exact at 9/15 debt-free with no specialist/builder opNet gain); all source changes reverted to baseline. Remaining candidates (higher `AD_BASE_CPM`, lower staff cost) are global economy levers that also affect the player — deferred as a separate future tuning package (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 airtime-lever increment).
- [x] React UI vertical slice: game shell with day clock, schedule grid editor (tap-to-place), licence market, contract list, finance panel, building, rivals/news; wired to `applyCommand`/`advance` via GameStore (Milestone 5, see PROGRESS.md/TEST_RESULTS.md). Follow-up: drag support on the grid, browser/device verification.
- [x] Persistence: IndexedDB save slots via `src/persist/` (`storage.ts` key/value abstraction, `saveSlots.ts` with reserved `auto` key); autosave on day resolution; save/load/delete menu in `src/ui/SaveMenu.tsx`; 7 tests (`tests/persist.test.ts`) (Milestone 7, see PROGRESS.md/TEST_RESULTS.md).
- [x] PWA: hand-rolled `public/sw.js` + `public/manifest.webmanifest`, registered from `src/main.tsx`; precache shell + hashed assets, network-first navigations, cache-first runtime fill (Milestone 7).
- [x] Playwright e2e against built app: `e2e/app.spec.ts`, 4 tests passing on Chromium mobile viewport (`npm run test:e2e -- --workers=1`, Milestone 7).
- [x] Broadcasting expansion (MASTER_SPEC §14, first lever): transmitter-mast upgrades — escalating cost `120k × 1.8^(level−1)`, +0.22 coverage per level, +120/day operating premium, max level 4; `upgradeTransmission` command, building-screen card, de/en strings, builder-rival expansion after channels are maxed, save backfill (`towerLevel ?? 1`, SAVE_VERSION stays 1); 10 new tests (`tests/transmission.test.ts`), all suites green incl. 7/7 balance targets (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 transmission increment).
- [x] Original programme production (MASTER_SPEC §11, vertical slice): three tiers (low/mid/high — 60k/150k/320k, 6/12/20 days) with up-front payment, one concurrent job per station, completion in `resolveDay`, permanent in-house flat/open licence (`heldBy`, no expiry, never a market offer), hit reputation (+3 at quality ≥ 80) and news; building-screen production card with genre picker, de/en strings, save backfill; 8 tests (`tests/production.test.ts`), all suites green incl. 7/7 balance (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 production increment, GAMEPLAY_MECHANICS.md §12).
- [x] Rival original production (MASTER_SPEC §11/§12): `rivalProduces` policy step in `runRivalTurn` — 21-day cycle, one job per station, `MAX_LICENSES_OWNED` cap counting produced flat titles, tier gated by style reserve factor + working floor (never pushes rivals into loans), specialist niche / trend genre; 8 tests (`tests/rival-production.test.ts`), all suites green incl. 7/7 balance with no tuning (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 rival-production increment, GAMEPLAY_MECHANICS.md §8/§12). Follow-ups: sequels/spin-offs, marketing pushes, failure consequences.
- [x] Production depth (MASTER_SPEC §11, player-side): marketing pushes (25k €, +8 popularity, `marketingPush` news), sequels of own in-house hits (100k €, mid tier, genre inheritance, `parentId` lineage, quality mean +6, numbered chain titles), flop consequences (quality ≤ 25 → −2 reputation + `productionFlop` news), building-screen in-house productions card with per-title Marketing/Sequel buttons, `decodeSave` backfill of `parentId` (SAVE_VERSION stays 1); 11 tests (`tests/production-depth.test.ts`), all suites green incl. 7/7 balance unmodified (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 production-depth increment, GAMEPLAY_MECHANICS.md §12). Follow-ups: rival-side sequels/marketing pushes, spin-off variety.
- [x] Rival-side production depth (MASTER_SPEC §11): `rivalSequels` (30-day cycle, best in-house
  hit, mid tier, reserve/floor + ownership-cap gates, no parent double-booking) and
  `rivalMarketsTitles` (14-day cycle, highest-prestige in-house title) policy steps reusing the
  player-facing depth APIs; 11 tests (`tests/rival-production-depth.test.ts`), all suites green
  incl. 7/7 balance unmodified (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 rival-production-depth
  increment, GAMEPLAY_MECHANICS.md §12). Follow-ups: spin-off variety per MASTER_SPEC §11.
- [x] Building-screen visual overhaul (pixel-art tower view): new `src/ui/tower/` module —
  pure `towerModel.ts` (stable floor model: lobby + 3 channel floors + studio + mast;
  `planJourney` walk/ride/walkOut planning, reduced-motion instant jump), `TowerView.tsx`
  (inline SVG cross-section, crispEdges, central lift, room doors, beacon, walking
  character animated via tracked UI timers), `TowerHUD.tsx` (retro CRT HUD: TV preview of
  the on-air programme, cash, viewers, clock); `BuildingScreen.tsx` rewritten around it
  with all actions preserved; 14 `tower.*` de/en keys; tower CSS (≥ 44 px touch targets,
  320 px-safe, `prefers-reduced-motion` support); 11 unit tests (`tests/tower-model.test.ts`)
  + 4 e2e tests (`e2e/building.spec.ts`), all suites green incl. 7/7 balance and private
  comparison screenshots in gitignored `artifacts/visual/` (see PROGRESS.md /
  TEST_RESULTS.md 2026-12-09 building-screen increment). Follow-ups: richer art pass,
  retro restyle of the remaining screens.
- [x] Visual overhaul v2 (2026-12-09, Simon's rejection of 826e061 addressed): colorful
  illustrated pixel-art tower cutaway — sky/skyline/sun, per-floor illustrated interiors
  (lobby reception, channel CRT consoles with on-air screen colours, locked "to let"
  crates, pink-cyclorama studio with camera and ON AIR sign), striped mast with blinking
  beacon, gold lift car with animated ride, detailed walking employee sprite with idle
  bob; retro bevelled HUD restyle (CSS-only, hooks preserved); new desktop-size e2e
  screenshot capture. Verified: typecheck 0, 206/206 unit, build 0, e2e 9/9.
  **NOT visually accepted** — vision is unavailable here, so the comparison against the
  private 1991 DOS reference screenshots and the fresh captures in gitignored
  `artifacts/visual/` is pending Simon's manual review (see TEST_RESULTS.md / PROGRESS.md).
- [x] Schedule screen visual overhaul (2026-12-11): retro TV-guide board —
  daypart band from `DAYPARTS`, hatched dead-air cells, bevelled genre blocks
  with gold own-production marker (`heldBy === player.id`), retro meter/board/
  bottom-sheet panels matching the tower-v2 palette, placing tap affordance;
  new `e2e/schedule.spec.ts` (4 tests). Verified: typecheck 0, 206/206 unit,
  build 0, e2e 13/13. **NOT visually accepted** — vision unavailable; captures
  in gitignored `artifacts/visual/schedule-*.png` pending Simon's manual
  review (see TEST_RESULTS.md / PROGRESS.md).
- [x] Retro restyle of the remaining screens and app shell (2026-12-12):
  CSS-only warm-palette conversion (`:root` swap, brass header/nav trim, LCD
  clock/cash, bevelled cards/rows/overlay, gold bevelled primary buttons) so
  market/ads/finance/rivals match the tower v2 and schedule treatment; new
  `e2e/retro-screens.spec.ts` (6 tests incl. computed-style palette checks and
  320 px overflow). Verified: typecheck 0, 206/206 unit, build 0, e2e 19/19.
  **NOT visually accepted** — vision unavailable; captures in gitignored
  `artifacts/visual/retro-*.png` pending Simon's manual review.
- [x] Tower employee animation enrichment (2026-12-12): shared
  `EmployeeSprite` component, CSS walk cycle on the walkIn/walkOut phases,
  idle eye blink, lobby receptionist NPC colleague; reduced-motion support;
  new `e2e/tower-animation.spec.ts` (2 tests). Verified: typecheck 0, 206/206
  unit, build 0, e2e 21/21. **NOT visually accepted** — captures in gitignored
  `artifacts/visual/tower-npc-lobby.png` / `tower-walk-cycle.png` pending
  Simon's manual review.
- [x] Pixel-font pass (2026-12-12): Press Start 2P (OFL-1.1) bundled via Vite
  and applied to display/HUD text only (app name, clock, cash pill, section
  titles, tower HUD labels/stats); body copy stays on the system stack; OFL
  licence text in `public/assets/fonts/OFL-PressStart2P.txt`; new
  `e2e/pixel-font.spec.ts` (2 tests incl. 320 px overflow). Verified:
  typecheck 0, 206/206 unit, build 0, e2e 23/23. **NOT visually accepted** —
  captures in gitignored `artifacts/visual/pixel-font-mobile.png` /
  `pixel-font-hud-320.png` pending Simon's manual review.
- [x] Supplied artwork integration + door-crossing room entry (2026-12-12):
  the five generated webp scenes implemented directly (tower.webp backdrop with
  HTML overlay hitboxes; player-office/boss-office/archive/schedule interiors);
  selecting a floor runs walk → lift → walk-to-door → door crossing and the room
  opens only after the crossing; exiting returns the character to the doorway;
  locked floors deliver to the lift without a room; each interior has ≥ 2
  interactive gimmicks; reduced-motion instant entry; new `roomArt.ts`,
  `RoomView.tsx`, `planRoomEntry`, 14 unit tests (`tests/room-art.test.ts`) and
  7 e2e tests (`e2e/room-entry.spec.ts`); 44 px touch minimum enforced via
  `min-height` on `.tower-hitbox`. Verified: typecheck 0, 28 files / 232 unit,
  build 0, e2e 33/33 (see PROGRESS.md / TEST_RESULTS.md). **NOT visually
  accepted** — vision unavailable; overlay coordinates provisional, captures in
  gitignored `artifacts/visual/` pending Simon's manual review.
- [x] Schedule advertising visualization (2026-12-12): the schedule screen
  shows which ad contracts each scheduled block fulfils — new pure engine
  helper `src/engine/scheduleAds.ts` (`scheduleAdPlan`), ad-plan card above
  the board with per-contract coverage/deadline/progress rows, gold
  `.ad-dot` badge with `data-ads` count on cells, matching-advertisers row
  in the block sheet; 3 de/en i18n keys; 6 unit tests
  (`tests/schedule-ads.test.ts`) + 2 e2e tests (`e2e/schedule.spec.ts`:
  badge attribute, day-4 contract flow). Verified: typecheck 0, 29 files /
  238 unit, build 0, e2e 35/35 (see PROGRESS.md / TEST_RESULTS.md).
  **NOT visually accepted** — vision unavailable;
  `artifacts/visual/schedule-ads.png` pending Simon's manual review.
- [x] Mobile usability pass (2026-12-12): 44 px touch-target audit e2e across
  all six screens + save menu with documented allowlist (`.cell`/`.block`/
  `.room-hotspot`); CSS fixes raising sub-44px controls and wrapping the
  header; landscape media query + manifest `orientation: "any"` with 844×390
  e2e; 320 px no-overflow/no-clipping audit; haptics skipped (unverifiable in
  Chromium). Verified: typecheck 0, 29 files / 238 unit, build 0, e2e 38/38
  (see PROGRESS.md / TEST_RESULTS.md). Captures unreviewed; iPhone device
  testing still pending hardware evidence.
- [x] Statistics screen (MASTER_SPEC §21, 2026-12-13): pure engine helper
  `src/engine/stats.ts` (report series, station snapshots, production record);
  `StatsScreen` with inline-SVG line charts (viewers, market share,
  revenue/costs/result, cash), 30/90/all range chips, summary + production +
  station-comparison cards; seventh nav entry with 21 de/en `stats.*` keys;
  nav CSS fix for the 7th button at 320 px; 7 unit tests + 3 e2e tests.
  Verified: typecheck 0, 30 files / 245 unit, build 0, e2e 41/41 (see
  PROGRESS.md / TEST_RESULTS.md). **NOT visually accepted** — captures in
  gitignored `artifacts/visual/` pending Simon's manual review.
- [x] Satellite coverage expansion (MASTER_SPEC §14, third lever, 2026-12-13):
  `buySatellite` command (500k €, +0.75 coverage, +350/day folded into the
  transmitter line), `Station.satellite` with save backfill (SAVE_VERSION
  stays 1), `alreadyHasSatellite` error + toast string, building-screen mast
  card row, `rivalSatellite` news topic, builder-rival purchase behind the
  2× reserve gate after channels/mast are maxed; 9 tests
  (`tests/satellite.test.ts`), all suites green incl. 7/7 balance unmodified
  (see PROGRESS.md / TEST_RESULTS.md). Remaining §14 lever: multi-station buys.
- [x] Station takeover / multi-station buys (MASTER_SPEC §14, last expansion lever,
  2026-12-14): `acquireStation` command (price = valuation × 1.25 premium, cap
  `MAX_PLAYER_STATIONS` 2), per-station scheduling via optional `stationId` on
  place/clear commands, viewer aggregation across owned stations for market share,
  acquired stations excluded from rival AI and cost-run from their own wallet,
  takeover rows on the rivals screen + station tab bar on the schedule screen,
  `stationTakeover` news, de/en strings, SAVE_VERSION stays 1; 16 tests
  (`tests/station-takeover.test.ts`), all suites green incl. 7/7 balance
  (see PROGRESS.md / TEST_RESULTS.md). Scope limit: ad offers stay main-station.
- [ ] Update PROGRESS.md / TODO.md / TEST_RESULTS.md and commit each verified increment.

## Later milestones
- [x] Dynamic world events (MASTER_SPEC §16): 8 starter defs with simulation-affecting effects (genre popularity, fatigue, programme popularity, reputation, ad-market factor scaling offers + penalties), pacing/cap/gates, news items, save compat; 13 tests (`tests/world-events.test.ts`), all suites incl. 7/7 balance green with no tuning (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 world-events increment, GAMEPLAY_MECHANICS.md §11).
- [x] News system depth: typed news topics (`NewsItem.topic` + `topicForKey()` single mapping
  source, unknown → `world`), enriched news params (programme title, station name, advertiser,
  production title/quality instead of raw IDs), exactly-once player contract deadline warnings
  (`warnContractDeadlines`, 3-day horizon), gated rival headlines (channel/loan/licence ≥ 80k/
  contract ≥ 100k), save backfill of topics + missing-feed default (SAVE_VERSION stays 1),
  rivals-screen topic badges with de/en strings; 14 tests (`tests/news-depth.test.ts`), all suites
  green incl. 7/7 balance (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 news-depth increment,
  GAMEPLAY_MECHANICS.md §13).
- [x] World-event expansion (MASTER_SPEC §16, first batch): 8 new defs (regulationFine/taxRebate
  cash ±, techBreakthrough/stormDamage coverage ±, unexpectedHit/starDeparture programme
  popularity + holder reputation, productionBlunder rework costs, sportsCraze genre popularity),
  new `adjustCash` (unclamped) and `adjustCoverage` (0.25–10 clamp) effect kinds, news topics +
  de/en strings; 16 defs total, 13 new tests (`tests/world-events-expansion.test.ts`), all suites
  green incl. 7/7 balance unmodified (see PROGRESS.md / TEST_RESULTS.md 2026-12-09
  world-event expansion increment, GAMEPLAY_MECHANICS.md §11).
- [x] Historical progression (MASTER_SPEC §15): era timeline from 1991 (analog1990 →
  digital2000 → streaming2010 → fragmented2020 → speculative2030) with per-era genre
  deltas, coverage bumps and derived ad-market factors; deterministic ±3 yearly genre
  jitter (hash-based, RNG stream untouched) with `yearTrends` news; exactly-once per year
  with catch-up guard for year-jumping saves; `decodeSave` backfill of `lastHistoryYear`/
  `currentEraId` (SAVE_VERSION stays 1); de/en era strings; 12 tests
  (`tests/history.test.ts`), all suites green incl. 7/7 balance unmodified (see
  PROGRESS.md / TEST_RESULTS.md 2026-12-09 history increment, GAMEPLAY_MECHANICS.md §14).
- [x] §15 follow-ups (2026-12-13): classic mode (permanent 1990s option — `GameState.classic`,
  `eraForState` pins the analog era and ad factor, `advanceHistory` freezes market history while
  the calendar keeps advancing, save backfill `classic ?? false`) and era display in the UI
  (header era badge, classic toggle in the save menu, de/en strings); 7 unit tests
  (`tests/era-classic.test.ts`) + 3 e2e tests (`e2e/era-classic.spec.ts`), all suites green
  incl. 7/7 balance (see PROGRESS.md / TEST_RESULTS.md 2026-12-13 increment,
  GAMEPLAY_MECHANICS.md §14). **NOT visually accepted** — era-badge captures in gitignored
  `artifacts/visual/era-*.png` pending Simon's manual review.
- [ ] Further world-event defs toward MASTER_SPEC §16's 100+ (80/100+ landed:
  batch 1 2026-12-09, batch 2 — writersStrike/piracyWave/electionUncertainty/
  rerunMarathon/tasteShift/publicBacklash/satelliteDishCraze/summerSlump —
  2026-12-13, batch 3 — syndicationDeal/broadcastJinx/viewerPollWin/familyHour/
  regionalHero/uplinkLicenseFee/sweepsSpecial/adWarmUp — 2026-12-13, batch 4 —
  sponsorBoycott/culturalGrant/uplinkGlitch/retroRevival/mastMaintenanceFee/
  talentAuction/criticDiscovery/feudOfWeek — 2026-12-14, batch 5 —
  mastSabotage/cableExpansion/formatRefresh/hitMerchandise/emergencyRepairs/
  marketConfusion/sympathyVotes/comedyWave — 2026-12-14, batch 6 —
  royalWedding/musicVideoBoom/videoRentalFees/charityTelethon/taxAudit/
  sleeperHit/rainFade/holidayAdRush — 2026-12-14, batch 7 —
  seriesCraze/horrorWave/sleeperGenreRise/overplayBacklash/cableTheft/
  industrySolidarityFund/towerHeightPermit/springAdSurge — 2026-12-14, batch 8 —
  scifiCraze/documentaryWave/fadFade/exportDeal/goodwillVisit/
  doubleBillNight/signalUpgrade/showdownNight — 2026-12-14, batch 9 —
  lateNightSleeper/trendJackers/rivalSubsidy/signalRace/underdogFund/
  investorGrant/fatigueLevy/adWar — 2026-12-15, see
  PROGRESS.md / TEST_RESULTS.md).
- [ ] Original pixel art assets and animation (Phaser only if clearly useful).
- [x] Localization plumbing (German default, English secondary), runtime language switch (done in Milestone 5; i18n date bugs fixed in Milestone 7).
- [ ] Mobile/offline device testing pass; performance tuning for low-end iPhones.
- [ ] Production deployment (separate approval required).

## 2026-12-21 · Browser release follow-up

- [x] Day-one ad campaign, direct film booking, automatic recovery, original tower and studio art, scoped worker, Pages pipeline and install guide.
- [ ] Run the [release checks](ASTRA_RELEASE_REVIEW.md) in Chromium and WebKit with local preview access, then verify Home Screen install, storage, transitions, touch targets, orientation changes, updates and offline restart on a physical iPhone.
- [ ] Publish through the reviewed Pages workflow and check its HTTPS URL. Keep generated local references out of public releases.
- [ ] 88 event definitions are available. Longer-term milestones remain in MASTER_SPEC.
