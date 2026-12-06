# RESEARCH

Index of research findings and where they live. Read this first; the detail files are short on
purpose.

| File | Purpose |
| --- | --- |
| `SOURCE_REGISTER.md` | Every source URL, how it was accessed, and what was **not** retrievable. |
| `LICENSES.md` | Binding licence position, including the TVTower decision. |
| `ORIGINAL_GAME_ANALYSIS.md` | What Mad TV (1991) actually did, and what we take from it. |
| `GAMEPLAY_MECHANICS.md` | Our concrete mechanic specifications (audience, schedule, ads, economy, rivals). |
| `VISUAL_REFERENCE.md` | Presentation notes and the explicit statement that no images were analysed. |
| `references/` | Topic-filed notes, links only, no copyrighted material. |
| `GAME_DESIGN.md` | Design decisions derived from the above. |
| `ARCHITECTURE.md` | Technical architecture, including the engine/UI split and save format. |

## Headline findings

1. **The original is a scheduling/economy game wearing a building-management skin.** The decision
   that matters is: which programme airs when, on which channel, with which ad contract attached.
   Everything else (floors, reporter, transmitters) is presentation or a multiplier.
2. **A day is short and hard-capped** (~7 programmable hours inside ~8 simulated hours). The scarcity
   of hours is what makes the schedule interesting.
3. **Advertising contracts are the real objective**, gated by audience thresholds and demographics,
   with penalties for under-delivery. Ratings are the intermediate currency; cash is the score.
4. **Rotation is mandatory.** Repeat broadcasts decay in audience, so the player must keep buying or
   re-mixing content — this is the pressure that drives the licensing market.
5. **Coverage is a separate axis from content quality** (transmitters/satellites multiply reach).
6. **Rivals use the same rules.** Two AI directors bid for rights and advertisers; the market is
   contested, not a shop with a static price list.
7. **Cultural programming alone loses money.** The economy must keep a commercial/cultural tension
   alive instead of collapsing to one optimal strategy.
8. **TVTower code cannot be used** (restricted licence with a commercial-use permission clause, plus
   a BlitzMax/Lua toolchain incompatible with a PWA). Its MIT *Documentation* repo is fine to read
   for concepts; the most valuable idea there is an **event bus with declarative effects** triggered
   by broadcast/production lifecycle events.

## Consequences for the plan

- M2 vertical slice = clock + catalogue + licensing + schedule + audience + ad contracts + cash +
  one rival + save/load + building view + touch UI. Everything else is deferred.
- Engine is pure TypeScript, deterministic, seeded, UI-free; React renders state and dispatches
  commands. See `ARCHITECTURE.md`.
- ≥1000 catalogue titles come from our own deterministic generator with original names.
- Automated balance runs (≥365 in-game days, several seeds) are part of the definition of done.

## Research limitations (auditable)

- MobyGames blocked automated fetching (403); a German Wikipedia article does not exist (404).
- TVTower Documentation's default branch is `master`, not `main`.
- **No screenshots or manual scans were downloaded or analysed.** Any statement about the original's
  visuals is textual and marked as such in `VISUAL_REFERENCE.md`.
- The research phase is deliberately bounded; it must not block the first playable release.