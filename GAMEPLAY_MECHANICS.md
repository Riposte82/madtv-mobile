# GAMEPLAY_MECHANICS — our concrete specifications

These are **original designs**. They are informed by the mechanics described in
`ORIGINAL_GAME_ANALYSIS.md` but every formula, name and constant is ours, chosen so the model is
explainable, deterministic and tunable by automated runs.

Conventions: one in-game day = 24 simulated hours. The **programming window** is 06:00–23:00
(17 hours of clock, of which the station must fill its *required* hours). A tick is 5 simulated
minutes. All randomness comes from the seeded PRNG; identical seed + identical commands ⇒ identical
state.

---

## 1. Time and pacing

- Tick = 5 in-game minutes. Speed multiplier scales real time per tick (pause / 1× / 2× / 4× / 8×).
- At 1× one in-game day takes about 8 real minutes; at 8× about 1 minute. Simulation pauses when the
  page is backgrounded (visibility change) and on manual pause.
- Week = 7 days. Season = 4 in-game weeks per quarter; year = 16 weeks (keeps a year playable in
  automated runs).
- Day resolution happens at 00:00: audiences settle, contracts are judged, money moves, rivals act,
  fatigue decays.

## 2. Content catalogue (≥1000 titles, procedural, original)

Generated at startup from the seed. Each title has:

| Field | Notes |
| --- | --- |
| `id` | Stable hash of the generated attributes, so saves stay small. |
| `title`, `originalTitle` | Generated from original name parts (word lists written for this project). German-first with English equivalents. |
| `genre` | action, comedy, drama, thriller, horror, sci-fi, children, documentary, news, sports, talk, gameshow, reality, music, culture, science, series. |
| `productionYear`, `country` | Affects licence price and audience fit. |
| `quality` | 1–100. |
| `popularity` | 0–100, drifts with genre popularity over time. |
| `targetSegments` | Weighted subset of the 8 segments (see §3). |
| `ageRating` | 0/6/12/16 — constrains which slots/segments can be targeted. |
| `durationMin` | 20–180; drives slot length. |
| `licenceType` | `exclusive` / `non-exclusive` / `daypart-only`; `licenceWeeks` remaining once bought. |
| `licenceCost`, `perBroadcastCost` | Derived from quality × popularity × genre demand × rarity. |
| `broadcastCount`, `lastBroadcastDay`, `fatigue` | Runtime state. |

Determinism rule: catalogue generation reads **only** the seed and its own word lists — never the
clock, never the UI, never `Math.random`.

## 3. Audience segments

Eight segments, each with a share of the total population and a time-of-day/day-of-week availability
curve:

`children`, `teens`, `youngAdults`, `families`, `workers`, `seniors`, `sportsFans`, `cultureFans`.

Audience for a broadcast is computed **per segment** and summed, so a contract demanding "families
≥ 400k" can fail even when total viewership is high.

## 4. Audience formula (explainable, no hidden randomness)

For a broadcast of programme `p` in slot `s` on station `k`:

```
reach(k)            = baseCoverage * transmitterLevel(k) * (1 + reputationBonus(k))
slotFit(s, segment) = daypartCurve(segment, s.start, weekday)          # 0..1
appeal(p, segment)  = genreAffinity(p.genre, segment)                  # 0..1
                     * (0.5 + 0.5 * p.quality / 100)
                     * (0.6 + 0.4 * p.popularity / 100)
freshness           = decay(p.fatigue)                                 # 1 → 0.35 floor
competition         = 1 / (1 + rivalDraw(k, s, p.genre))               # rivals airing a rival genre
repetition          = 1 / (1 + 0.15 * p.broadcastCount)
viewers(segment)    = reach(k) * slotFit * appeal * freshness
                     * competition * repetition * segment.population
```

- `fatigue` increases by a fixed amount per broadcast of the same title and decays slowly on days
  without broadcast. This is the rotation pressure.
- `rivalDraw` counts rival broadcasts in the same daypart whose genre competes for the same segments.
- Every factor is exposed by the engine as a **forecast** object so the UI can say *why* a slot is
  predicted to perform — required by the spec ("explainable, forecastable, not random").
- Market shares across all stations are normalised per daypart so total viewership is conserved
  (sum of shares = 1 per slot); absolute numbers scale with coverage.

## 5. Schedule

- Each station has `channelCount` channels (starts at 2) and must fill `requiredHoursPerDay`
  (starts at 7) of programming hours.
- Slots are 30-minute grid cells; a programme occupies `ceil(duration/30)` cells, snapped to the grid
  with padding loss recorded.
- Unfilled required hours incur a penalty: reduced reputation growth and a fixed "dead air" cost.
- Interaction: **tap-to-select then tap-to-place** (primary, reliable on a phone) *and* drag-and-drop
  (secondary). Both must work; drag must not break scrolling.

## 6. Advertising contracts

| Field | Meaning |
| --- | --- |
| `advertiser`, `category` | Original fictional brands. |
| `payment` | Paid per qualifying broadcast. |
| `requiredViewers` | Threshold that a single broadcast must exceed. |
| `targetSegments` + `minShare` | Demographic requirement. |
| `requiredBroadcasts`, `deadlineDay` | Volume and time constraint. |
| `penalty` | Charged if the deadline passes without fulfilment. |
| `restrictions` | e.g. not on children's programming, not in prime time, age-rating cap. |

Judgement at day resolution: a broadcast qualifies if it meets the threshold, demographic share and
restrictions. Failing a deadline costs the penalty and reputation. Contracts are offered by
advertiser AI that reacts to the player's reputation and market share.

## 7. Economy

- **Income:** ad payments, plus (later milestones) sponsorship and production revenue.
- **Costs:** licence fees, per-broadcast fees, staff salaries, building/upkeep, transmitter upkeep,
  loan interest.
- **Loans:** available up to a valuation-based limit; interest is charged weekly; overdue loans raise
  bankruptcy risk.
- **Valuation** = f(cash, reputation, audience share, assets) — displayed as the player's score.
- **Bankruptcy:** cash < 0 for two consecutive day resolutions with no available credit ⇒ game over.
- Cultural/culture-genre programming yields reputation but weak ad income: the economy must keep this
  tension alive (enforced by low `genreAffinity` for advertisers, not by an arbitrary rule).
- **Broadcasting expansion (MASTER_SPEC §14):** besides building channels, stations can upgrade their
  transmitter mast (`upgradeTransmission`, max level 4). Each upgrade costs
  `120 000 × 1.8^(level−1)` (rounded), raises coverage by 0.22 and adds a permanent 120/day
  transmitter operating premium per level above 1. Coverage feeds audience reach, rival competition
  and station valuation (so upgrades also raise loan capacity) — the classic "expensive today,
  bigger tomorrow" lever next to buying channels, which stays the cheaper first expansion step.

## 8. Rival AI (≥3 stations in the full game; ≥1 in M2)

Deterministic heuristics, same rules and costs as the player:

- **Aggressor:** buys aggressively, outbids for prime rights, targets big-brand contracts.
- **Specialist:** focuses on a genre/segment niche, ignores bidding wars, high margins.
- **Builder:** invests early in coverage/expansion, weaker short-term, stronger late. It buys
  channels first and, once channels are maxed, keeps expanding via transmitter-mast upgrades
  (same rules and costs as the player, with the builder's 2.0× cash reserve).

Each rival runs the same audience/economy functions. Rival actions are deterministic given the seed
and are logged, so balance runs are reproducible. On top of the shared rules, rivals licence
conservatively (one buy per turn, an ownership cap and per-style cash floors), rotate their whole
schedule every 12 days so fatigue does not collapse contract forecasts, sign contracts only when
the engine's own forecast clears a thin margin (`SIGN_MARGIN` 1.05) over an offer's minimum
viewers, take small working-capital loans when cash dips below the loan trigger, and invest spare
cash in original in-house production on a 21-day cycle under the same tier/reserve/floor rules as
the player (§12).

## 9. Progression

Reputation tiers unlock: better licences, bigger contracts, more channels, transmitter levels,
satellite coverage. Historic progression (new genres, new advertiser categories) arrives in later
milestones as catalogued content packs generated from the same seeded system.

## 10. Balancing method

Automated harness runs ≥365 in-game days per seed across several seeds with a scripted "reasonable
player" policy, reporting: cash curve, audience share, contract fulfilment rate, bankruptcy rate,
genre mix and per-rival solvency. Targets: a competent policy survives year 1; rivals stay solvent
through the whole run (no bankruptcy, positive final cash) so competition is real; rivals do not
lean on debt (≥60% of rivals debt-free for the whole run, none in debt more than half the run);
an idle policy goes bankrupt; no single genre dominates >40% of audience share at equilibrium. Reports are written
to `artifacts/balance/` and summarised in `TEST_RESULTS.md`.

Tuning notes (rival economy, 2026-12-09): rivals compete under the same rules as the player, so
their viability rides the shared economy knobs — contract penalties are half the contract's total
value (`(lumpSum ? amount : amount × requiredBroadcasts) × 0.5`), the offer difficulty band is
`ref × (0.22 + 0.22·rand)` minimum segment viewers, and the pool shows
`CONTRACT_VISIBLE_SLOTS` (4) offers. On 2026-12-09 every rival stayed solvent past day 400 on
all seeds but remained loan-dependent; the same day the fixed costs were rebalanced
(`TRANSMITTER_COST_PER_DAY` 900 → 300 cut rival fixed costs from ~430k to ~190k per 400-day run;
the earlier "~117–125k" figure was a ledger-truncation artifact), the inverted niche-signing margin
was removed and schedule rotation now protects contract-needed blocks. Result: 12/15 rivals never
carry a loan and all finish with positive cash; the harness encodes this as "rivals stay alive
without leaning on debt". Specialists/builders still run operationally cash-negative and survive
on starting-cash drawdown. Follow-up measurement (same day) tested the "more rival airtime"
candidate in three configurations and rejected all of them: filling rival schedules to 20 live
cells/day failed the debt-free harness target twice ("only 5/15 rivals stayed debt-free" against
the ≥60% target), because denser schedules rebroadcast each title faster (fatigue collapse →
contract failures and penalties), the extra cells add staff cost that pushes cash under the loan
trigger, and the denser blocks dilute shared-audience and offer-pool competition (player contract
fulfilment fell from 113–129 to 36–81 across seeds). A 16-cell fill passed 7/7 but sat exactly at
the debt-free threshold (9/15) with no specialist/builder opNet improvement, so every change was
reverted to the verified baseline. `AD_BASE_CPM` and staff cost are global levers that also affect
the player economy and remain a future tuning package (TODO.md).

## 11. Dynamic world events

Master spec §16 requires events that move real simulation variables — notification-only events are
forbidden. The engine therefore runs a world-event system (`src/engine/worldEvents.ts`) that
changes audience, fatigue, popularity, reputation and the ad market:

- **Pacing:** the first event rolls on day 5; afterwards the next roll is scheduled 8–16 days out
  (`WORLD_EVENT_MIN_GAP_DAYS` / `WORLD_EVENT_MAX_GAP_DAYS`); at most 2 events are active at once
  (`MAX_ACTIVE_WORLD_EVENTS`); a def with a `minDay` only rolls from that day on (recession: day 60);
  defs with a `condition` only roll while it holds (tech glitch and star scandal need an aired
  programme). Rolls are weighted (`weight`) and use the seeded RNG only.
- **Sixteen defs** (the extensible base toward MASTER_SPEC §16's 100+ events):
  - `genreBoom` / `genreBust` — shift one genre's popularity ±12/−10, which feeds the audience
    formula's `appeal` term and the daily genre drift.
  - `adBoom` / `adSlump` — 10 days of `adFactor` 1.3 / 0.8: every generated offer's amount (and
    hence its penalty, which is half the contract value) is scaled by the product of all active
    ad factors (`adFactorFor`). The rng draw order is untouched, so same-seed offers are identical
    apart from the market factor.
  - `recession` — 20 days of `adFactor` 0.75, from day 60.
  - `techGlitch` — instant: +25 fatigue on 3 random aired titles (override of the per-broadcast
    default), collapsing their forecasts.
  - `starScandal` — instant: −15 popularity on a random aired title.
  - `awardNight` — instant: +2 station reputation.
  - `regulationFine` — instant, from day 20: every alive station pays 1 500 € (`adjustCash`).
    The cash effect is deliberately unclamped, so a fine can push a station into the red and the
    day's bankruptcy check decides its fate.
  - `taxRebate` — instant, from day 30: every alive station receives 1 000 €.
  - `techBreakthrough` — instant: +0.25 coverage (`adjustCoverage`) on every alive station,
    lifting their audience reach directly.
  - `stormDamage` — instant: −0.2 coverage on one randomly picked alive station; coverage is
    clamped to a 0.25 survival floor, never below.
  - `unexpectedHit` — instant, needs an aired programme: +20 popularity on a random aired title
    and +6 popularity for its genre.
  - `starDeparture` — instant, needs an aired programme: −18 popularity on a random aired title
    and −2 reputation for the station holding its flat licence (if any).
  - `productionBlunder` — instant, only while a production is running: the producing station pays
    1 200 € in rework costs.
  - `sportsCraze` — instant: +10 popularity for the sports genre.
- **Effects are engine effects, not just text:** programme popularity and station reputation are
  clamped to 0–100, coverage to a 0.25–10 band, `adjustCash` is unclamped on purpose;
  `applyFatigue` accepts an optional `delta` override; ad factors multiply offer generation
  directly. Every event also emits a `worldEvent` bus event and a news item keyed by the
  def id (shown in the rivals/news screen and, for active market conditions, on the ads screen).
- **Save compatibility:** `activeEvents` and `nextWorldEventDay` persist in the save document;
  `decodeSave` backfills them for pre-event saves (`SAVE_VERSION` stays 1). Snapshots of identical
  seeds with identical commands stay byte-identical with events running (verified by a 120-day
  determinism test and by the balance harness, which passed all 7 §10 targets with events active —
  no weight tuning was needed).

## 12. Original production (MASTER_SPEC §11)

Stations can produce their own titles in-house (`src/engine/production.ts`); produced titles are
permanent assets that never enter the licensing market:

- **Tiers** (`PRODUCTION_TIERS` in `src/engine/config.ts`): low 60k / 6 days / quality mean 48 /
  popularity mean 45; mid 150k / 12 days / 62 / 55; high 320k / 20 days / 74 / 62. The cost is
  paid fully up front (ledger entry "Eigenproduktion"); each station runs at most one production
  at a time (`productionInProgress`), with an `insufficientFunds` guard.
- **Completion** runs inside `resolveDay` between genre drift and world events: a job finishes
  once its inclusive `endsDay` has been resolved (`endsDay <= state.day`). The produced title is a
  German programme (country `DE`, production year = current game year) whose gaussian quality
  (clamped 5–98) and popularity (clamped 0–100) are drawn from the seeded RNG at completion only,
  so seeds without production keep identical RNG streams.
- **Permanent in-house licence:** produced titles get `licenceType: 'flat'`,
  `licenceScope: 'open'`, `licenceExpiryDay: null` and `heldBy` = producing station. They are not
  market offers (`isMarketOffer` false), never expire, and only the holder can broadcast them
  (`canBroadcastLicence`); rivals cannot.
- **Hits:** a `productionCompleted` event fires; quality ≥ 80 (`PRODUCTION_HIT_QUALITY`) grants
  +3 station reputation (`PRODUCTION_HIT_REPUTATION`), plus a `productionResult` news item with
  title and quality.
- **UI:** building-screen production card — genre picker plus three tier buttons showing cost and
  duration; an active job shows the remaining days. de/en strings for everything, including the
  `error.productionInProgress` toast.
- **Save compatibility:** `productions` and `nextProductionId` persist; `decodeSave` backfills
  them for pre-production saves (SAVE_VERSION stays 1), and also backfills `parentId: null` for
  pre-sequel productions. 8 tests in `tests/production.test.ts`; the balance policy never issues
  `startProduction`, so balance targets are unaffected.
- **Rival production** (`rivalProduces` in `src/engine/rivals.ts`): rivals invest spare cash into
  original titles under the same rules as the player. Each rival starts a job only on the 21-day
  cycle (`PRODUCTION_CYCLE_DAYS`, `state.day % 21 === 0`), never while it already has a running
  job, and never once it owns `MAX_LICENSES_OWNED` (6) flat titles — produced flat titles count
  toward that cap, so production cannot grow permanent assets without bound. The tier is the
  highest one passing both style gates: cash ≥ cost × the style's reserve factor and cash − cost ≥
  the style's working floor (aggressor 1.2× / 70k, specialist 1.5× / 60k, builder 2.0× / 50k), so
  production never pushes a rival into loan territory. Genre is the specialist's niche for
  specialists, otherwise the highest-popularity genre (deterministic first-wins). Starting a job
  spends no RNG; only completion draws quality/popularity via the shared `completeProductions`.
  Verified by 8 tests in `tests/rival-production.test.ts` and the untouched balance targets.
- **Marketing pushes** (`marketingPush` in `src/engine/production.ts`): for 25 000 €
  (`MARKETING_PUSH_COST`) a station can boost one of its own in-house titles by +8 popularity
  (`MARKETING_PUSH_POPULARITY_DELTA`, clamped 0–100). Only `heldBy === station.id && inHouse === true`
  titles qualify (`notInHouse` otherwise); an `insufficientFunds` guard applies. The engine emits a
  `marketingPush` bus event that becomes a `production`-topic news item, and the cost lands in the
  ledger. Building screen shows a per-title Marketing button with the cost.
- **Sequels** (`startSequel`): for 100 000 € (`SEQUEL_COST`) a hit title can get a follow-up.
  Guards: `notInHouse` (own in-house productions only), `notHit` (quality ≥ 80 required), the usual
  `productionInProgress` and `insufficientFunds` checks. The job always runs as the mid tier, the
  genre is inherited from the parent, and `parentId` records the lineage. At completion the quality
  mean is the parent's quality + 6 (`SEQUEL_QUALITY_BONUS`) and the popularity floor is the parent's
  popularity, so a sequel of a strong hit trends strong. Titles continue the parent's numbered
  chain (`Kette` → `Kette 2` → `Kette 3`, never `Kette 2 2`), and sequels are themselves `inHouse`.
- **Failure consequences:** a completed production with quality ≤ 25 (`PRODUCTION_FLOP_QUALITY`)
  is a flop: the station loses 2 reputation and the feed gets a `productionFlop` news item
  (hit/flop thresholds live in `src/engine/events.ts` next to the +3 hit reputation).
- **UI:** building screen "Eigene Eigenproduktionen" card lists the player's in-house titles with
  genre/quality/popularity and per-title Marketing and Sequel buttons (disabled with hint text when
  unaffordable, not a hit, or already running). Static de/en strings incl. `error.notInHouse` and
  `error.notHit` (no placeholders — command toasts render without params).
- **Tests:** 11 tests in `tests/production-depth.test.ts` — marketing push (cost/ledger/popularity/
  news, notInHouse + insufficientFunds guards at command level), sequels (guard matrix, cost,
  tier/genre/parentId inheritance, busy guard, numbered completion, chain continuation), flop
  consequences (quality 25 vs 26 boundary), parentId save round-trip incl. legacy backfill, and
  same-seed determinism.
- **Rival production depth** (`rivalSequels` + `rivalMarketsTitles` in `src/engine/rivals.ts`):
  rivals use the same depth tools as the player, gated so spending never feeds the loan spiral.
  Sequels run on a 30-day cycle (`SEQUEL_CYCLE_DAYS`): the rival skips the step while it has any
  running job or already owns `MAX_LICENSES_OWNED` (6) flat titles, requires cash ≥ 100k × its
  reserve factor and cash − 100k ≥ its working floor, then starts a mid-tier sequel of its
  highest-quality in-house hit (quality ≥ 80) that no running production already references.
  Marketing pushes run on a 14-day cycle (`MARKETING_CYCLE_DAYS`) with the same reserve/floor
  gates against 25k € and boost the rival's highest-prestige in-house title. Both steps reuse the
  player-facing `startSequel`/`marketingPush` APIs, so ledger entries, news and effects are
  identical. Verified by 11 tests in `tests/rival-production-depth.test.ts` and the untouched
  7/7 balance targets.

## 13. News feed (typed topics, deadline warnings, rival headlines)

- **Typed topics:** every `NewsItem` carries a `topic` — `contracts`, `market`,
  `rivals`, `finance`, `production` or `world`. `topicForKey()` in
  `src/engine/news.ts` is the single source of truth; unknown keys fall back to
  `world`. The rivals screen renders a coloured topic badge per item.
- **Enriched params:** bus events derive human-readable news — `licenceExpired`
  carries the programme title, `stationBankrupt` the station name,
  `contractFulfilled/Failed` the advertiser, `productionCompleted` the title and
  quality — so the feed never shows raw IDs.
- **Deadline warnings:** `warnContractDeadlines` in `src/engine/sim.ts` runs after
  the deadline judgement and announces a `contractDeadline` item exactly one time
  per contract (`deadlineDay − day === CONTRACT_DEADLINE_WARN_DAYS`, 3 days) for
  unfinished player contracts, with advertiser, remaining broadcasts and deadline.
  Rival contracts never warn; a fulfilled contract stays silent.
- **Rival headlines:** rival turns announce only newsworthy actions — channel buys,
  loans ≥ `LOAN_MIN`, licence buys ≥ 80k (by title), contract signings ≥ 100k
  (with advertiser and value). Sub-threshold actions still happen, they just stay
  out of the feed.
- **Persistence:** `topic` persists with the news list; `decodeSave` backfills it
  via `topicForKey()` for pre-topic saves and defaults a missing feed to `[]`
  (SAVE_VERSION stays 1). `announce()` appends dated topic news without a bus
  event. 14 tests in `tests/news-depth.test.ts`.
- **Not yet implemented:** the 100+ world event defs (MASTER_SPEC §16; 16 landed).

## 14. Historical progression (MASTER_SPEC §15)

The game runs on a scripted era timeline starting 1991 (`START_YEAR`). `src/engine/`
`history.ts` drives both the yearly meta shift and the era milestones.

- **Eras** (`ERAS`): `analog1990` (1991), `digital2000` (2000), `streaming2010`
  (2010), `fragmented2020` (2020), `speculative2030` (2030). Each era carries
  genre deltas, a coverage delta and an ad-market factor:
  | Era | Ad factor | Genre deltas | Coverage |
  |---|---|---|---|
  | analog1990 | 1.00 | – | – |
  | digital2000 | 1.05 | scifi +6, game +4, soap −4 | +0.1 |
  | streaming2010 | 0.95 | talk +5, comedy +3, drama −3 | +0.1 |
  | fragmented2020 | 0.90 | documentary +4, horror +3, kids −3 | +0.05 |
  | speculative2030 | 0.95 | scifi +8, game +5, music −2 | +0.05 |
- **Yearly genre jitter:** every new year nudges each genre popularity by a
  deterministic ±3 (`YEARLY_JITTER`) via a hash of seed + year + genre index
  (`genreJitter`, Math.imul mixing) — not the state RNG stream, so offer and
  production draw orders are unchanged. A `yearTrends` news item reports the
  strongest gaining and losing genre for the year.
- **Era milestones:** when `eraForYear()` changes, the era's genre deltas and
  coverage bump apply once to every alive station, an era news item fires, and
  the ad-market factor (`eraAdFactorFor`) multiplies offer amounts in
  `generateOffer` on top of world-event ad factors. The factor is derived, not
  persisted, so no save migration is needed for it.
- **Engine order:** `advanceHistory(state)` runs in `resolveDay` between genre
  drift and production completion. `lastHistoryYear` guards exactly-once per
  year and gives a catch-up guard: a save that jumped years applies only the
  latest year's shift and the current era's milestone (no replay per skipped
  year).
- **Persistence:** `GameState.lastHistoryYear` and `currentEraId`; `decodeSave`
  backfills both for legacy saves (SAVE_VERSION stays 1).
- **Classic mode (2026-12-13):** opt-in at game creation (`createGame(seedText,
  classic = true)`; the save menu offers a "Klassikmodus" toggle). `GameState.classic`
  pins the game to the 1990s analog era forever: `eraForState(state)` returns the
  analog era for classic games, `eraAdFactorFor` routes through it so the ad
  factor stays 1.00 even past 2000, and `advanceHistory` early-returns after
  updating `lastHistoryYear` — no genre jitter, no era milestones, no era news,
  RNG stream untouched. Only market history freezes: the calendar, audience
  drift and everything else keep advancing normally. A game-over restart keeps
  the flag, and `decodeSave` backfills `classic ?? false` for legacy saves
  (SAVE_VERSION stays 1). Default games are unaffected (7/7 balance unmodified).
- **Era display (2026-12-13):** the header shows the current era as a badge
  under the date (`era.*` labels in de/en; classic games show "Klassik · 90er").
- 12 tests in `tests/history.test.ts` + 7 in `tests/era-classic.test.ts`
  (+ 3 e2e tests in `e2e/era-classic.spec.ts`).