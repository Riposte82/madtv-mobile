# GAME_DESIGN

Design decisions for the mobile TV-station management game. Mechanics detail lives in
`GAMEPLAY_MECHANICS.md`; sources in `ORIGINAL_GAME_ANALYSIS.md` / `RESEARCH.md`.

## Pitch

You are the new programme director of a small private TV station. Fill the day, win advertisers,
out-schedule the rivals sharing your building, and grow from two channels to a network — without
going bankrupt and without turning into a channel of nothing but documentaries.

## Pillars

1. **The schedule is the game.** Scarcity of hours + stale content + demographic contracts make every
   empty cell a decision.
2. **Explainable numbers.** Every audience figure can be expanded into its factors. No mystery
   randomness; the player can learn the model.
3. **One thumb.** Everything reachable without stretching; tap-to-place is the primary input.
4. **Deterministic and offline.** Same seed, same outcome; no network required after first load.
5. **Original throughout.** Own names, own generated content, own art direction.

## Player fantasy and tension

Grow a station in a contested market. The central tension is **commercial vs. cultural**: prestige
and culture programming buys reputation and unlocks better deals, but advertisers pay for reach in
specific demographics. A second tension is **now vs. later**: expensive coverage/expansion helps next
year, not today, while loans make impatience costly.

## Core loop (minutes)

Check the day's schedule → fill gaps from licensed titles → attach/accept ad contracts that match
predicted audiences → resolve the day → collect money, pay costs, watch rivals take the rights you
wanted → reinvest.

## Systems in the M2 vertical slice

Game clock with speed control; procedural catalogue; licensing market; schedule editor; per-segment
audience simulation with fatigue; ad contracts with thresholds and penalties; finance ledger with
loans and valuation; one rival station AI; building view; save/load (IndexedDB + JSON export);
German-first UI with touch controls.

**Deferred (deliberately):** news system, self-produced content, staff/roles, lobby groups,
achievements, satellites/multi-station expansion beyond M2, pixel art beyond placeholder blocks,
full localization.

## Difficulty and failure

- Failure: bankruptcy (negative cash for two consecutive day resolutions with no credit available).
- Soft failure: dead air penalties and missed contract deadlines drain reputation and cash.
- No difficulty menu in M2; difficulty is expressed by rival aggressiveness and contract thresholds in
  the balance configuration, so it can be tested automatically.

## Session shape

Designed for 3–10 minute sessions: a day resolves in ~1 minute at 4×, so a commute = one or two
in-game days. Autosave on day resolution; resume exactly where you left off, offline.

## Accessibility and localization

- German source language, English second; all strings through `t()`, no embedded literals in UI.
- Colour is never the only signal (icons + text labels for contract status).
- Text scales with the system font size; no fixed-height rows that clip.

## Open decisions (tracked, not blocking M2)

| Question | Current stance |
| --- | --- |
| Product name vs. trademark | Keep repo name internally; rename before any public release (see `LICENSES.md`). |
| Renderer for the building view | DOM/CSS for M2; revisit for pixel-art milestone. |
| Number of rivals | 1 for M2 slice; 3 total in the full game (aggressor/specialist/builder). |
| Culture-genre economy | Reputation-heavy, ad-poor; exact constants tuned by balance runs. |