# Notes: Mad TV (1991) — what we take from it

Sources (see `SOURCE_REGISTER.md`): the Wikipedia article (CC BY-SA), the German retrospective page,
and the existence/metadata of the MobyGames entry. **No screenshots were downloaded or analysed.**
Facts below are design-level observations, stated in our own words.

## Premise

The player is a new channel director inside a large, multi-storey building shared by several TV
stations. The goal is to become the dominant channel: attract viewers, sell advertising, expand the
station, survive rival directors who play the same rules. A cultural-affairs reporter character
provides narration/colour on the top floor.

## Core loop we extract

1. Acquire broadcast rights for programmes (licensing market).
2. Place them into a daily schedule across the station's channels/floors.
3. Each show must carry an advertising block; ad contracts pay out only when the show actually
   reaches a promised audience size and demographic.
4. Repeat the cycle; the schedule goes stale if you do not refresh it, so ratings decay and revenue
   decays with it.
5. Reinvest: better licences, more channels, transmitters/satellites to widen coverage, and the
   building itself.

## Rules with real design weight

- **Time pressure:** a day has a limited number of programmable hours (about 7 of the 8 simulated
  hours). This is the constraint that makes scheduling a decision instead of a formality.
- **Ads are the revenue model, not a side activity.** Contracts have audience thresholds and
  penalties; a big brand pays a lot but demands a much bigger audience.
- **Coverage matters as much as content:** transmission infrastructure multiplies the audience a
  good schedule reaches.
- **Staleness:** repeated broadcasts of the same title lose audience; rotation is required.
- **Reputation** is derived from ratings and feeds back into what you can license and what advertisers
  will offer.
- **Failure state** is bankruptcy; pure cultural programming is not survivable on its own — the
  economy must force a commercial/cultural tension rather than a single dominant strategy.
- **Two rival AI directors** operate in the same building, outbidding the player and interfering
  (poaching rights, taking advertisers).

## What we deliberately do NOT take

- Any name, character, logo, artwork, sound, or programme title from the original.
- The building-as-dungeon navigation as a literal structure (it is charming but wrong for a
  portrait phone screen). We keep the *idea* of a building you grow, expressed as a simple
  isometric/side-view screen with touch targets.

## Open questions to resolve in design

- How to express "floors/channels" on a portrait screen without shrinking touch targets.
- How many rival stations are worth simulating on a phone (budget: 2 rivals + player for M2).
- Whether the cultural-reporter role becomes a news/opinion system later (M5+), not M2.