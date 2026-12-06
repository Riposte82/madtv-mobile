# TVTower data-model concepts (paraphrased, MIT Documentation repo only)

Source: `TVTower/Documentation` (MIT), `database_de/main.md` on the `master` branch, viewed
2026-12-06. Everything here is our paraphrase of *concepts*; no schema, identifier list, or prose is
copied. **No TVTower source code was read or used.**

## Why it is useful

TVTower has a mature, publicly documented content model for a TV-station simulation. Reading the
*shape* of its model tells us which fields a programme entity needs before we get them wrong — which
is expensive to retrofit into a deterministic engine plus save format.

## Concepts worth adopting (in our own naming)

1. **Content is data, not code.** Programme/programme-instance catalogues are separate from
   simulation logic, and the simulation reads a catalogue at startup. We do the same: our generated
   catalogue is a pure function of the seed, and simulation state stores only ids + counters.
2. **A programme entity needs, roughly:** title, genre, sub-type flags, licence type and its
   duration/window, production year, country, popularity, quality, target audience, age rating,
   availability window (which days/hours it may air), and broadcast-history counters.
3. **Audience is split into demographic groups**, not a single viewer count. The reference model uses
   nine groups that mix age and life situation (children, teens, housewives, employees, unemployed,
   managers, pensioners, plus a male/female split). We adopt a cleaner eight-segment model
   (`GAMEPLAY_MECHANICS.md`) because ours is driven by a time-of-day/day-of-week curve.
4. **Time is modelled explicitly**: broadcast windows per day-of-week, availability per season, and
   a distinction between "can be licensed now" and "can be aired now".
5. **Effects are declarative and triggered by events.** The reference system fires effects such as
   "modify a genre's popularity", "change a programme's availability", or "emit a news item" from
   triggers like *broadcast*, *first broadcast completed*, *broadcast finished*, *production
   started*, and generic *happens*. This is the single most valuable idea in the document: an
   **event bus + declarative effects** lets us add news, fatigue, exclusivity and dynamic events
   later without touching the core tick.
6. **Separate "scripted" content from generated content** so that hand-authored scenarios (tutorials,
   historical events) can coexist with procedural catalogues.

## Concepts we consciously skip for now

- Celebrity/person modelling with lobby groups (smokers, weapons lobby, pacifists, capitalists…).
  Rich, but it is a *content* system for late milestones (M5+) and would bloat the M2 schema.
- Achievements, news templates, and role/staff systems — deferred.
- The Xtext-based database editor tooling — we have no external content pipeline.

## Guardrails

- Our genre list, segment list, field names, and formulas are our own; the reference informs
  *which questions to ask*, not the answers.
- If a future contribution would require TVTower content (titles, images, German DB entries), it is
  out of scope — see `references/licensing/licence-observations.md`.