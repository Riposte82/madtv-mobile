# ORIGINAL_GAME_ANALYSIS — Mad TV (Rainbow Arts / Thalion, 1991)

Analysis of the 1991 original at the level of **unprotected game-design ideas**. Facts come from
textual sources listed in `SOURCE_REGISTER.md` (Wikipedia, CC BY-SA; a German retrospective page).
**No copyrighted screenshots, manual scans, artwork, audio, or names are reproduced.** Where we are
inferring rather than citing, it is marked *(inference)*.

## Setting and framing

A multi-storey office building houses several competing TV stations. The player runs one of them as
the new channel director, climbing between floors and rooms to reach the station's channels, the
licensing/market functions, and a cultural-affairs reporter who narrates on the top floor. Rival AI
directors run the other stations in the same building.

*(Design reading: the building is a diegetic menu. It communicates "you are growing a station"
better than a spreadsheet, at the cost of navigation tedium on modern hardware.)*

## Player actions

| Action | Description | Design function |
| --- | --- | --- |
| License programmes | Acquire broadcast rights for films/shows from an offering market, with rivals able to outbid. | Content supply; contested market. |
| Schedule broadcasts | Assign programmes to channels and time slots for the day. | The core puzzle; hours are scarce. |
| Attach advertising | Every show carries an ad block; contracts specify audience size and target demographic. | Turns ratings into money; sets difficulty via thresholds. |
| Buy infrastructure | Transmitters/satellites widen coverage; building expansion adds capacity. | Multiplier on everything else. |
| Manage money | Pay licence fees, staff, and building costs; take loans. | Solvency pressure; bankruptcy is the loss state. |
| Expand channels | More channels mean more schedule slots and more ad inventory. | Progression axis. |

## Time model

A simulated day provides roughly **8 hours**, of which about **7 must be filled with programming**.
The day then resolves: audiences are computed, contracts are judged, money moves, rivals act.

*(Design reading: making the day short and the fill requirement mandatory keeps the player in a
decision loop instead of idle waiting. This is the single mechanic most worth copying in spirit.)*

## Audience and reputation

- Viewers are grouped demographically; contracts name the group they want.
- Ratings derive from programme quality/popularity, the slot's audience availability, and the
  station's coverage.
- Ratings feed **reputation**, which in turn gates better licences and better advertisers.
- Repeated airings of the same title **decay**: audience fatigue forces rotation.
- **Cultural programming alone is unprofitable** — the economy deliberately prevents a single
  "prestige" strategy from dominating.

## Advertising contracts

Each contract specifies: advertiser/brand, product category, payment, required audience size,
desired demographic, number of broadcasts required, a deadline, and a penalty for failure. Bigger
brands pay more and demand far larger audiences — so contract choice is a risk decision, and
under-delivery can be fatal early on.

## Competition

Two rival AI directors operate under the same economic rules. They outbid the player for rights and
compete for advertisers, and can interfere with the player's plans *(reported interference includes
taking advertisers and driving up licence prices)*.

## Failure and success

- **Loss:** bankruptcy (cash below zero without viable loan options).
- **Win:** becoming the leading channel — dominance measured by audience share/reputation and
  financial standing.

## What we take (and what we do not)

**Take:** the scarce-hours day; licence → schedule → advertise → get paid loop; demographic
contracts with thresholds and penalties; staleness/fatigue forcing rotation; coverage as a
multiplier; rivals on identical rules; the commercial-vs-cultural tension; bankruptcy as failure.

**Do not take:** any name, character, logo, artwork, sound, or programme title. Not the literal
building navigation as the primary interface (wrong for a portrait phone). Not the original's
numeric balance (unknown to us and not citable).

## Gaps we must fill ourselves

The original's exact formulas are not publicly documented in citable form. Our audience, pricing and
fatigue models are **original designs** informed by the mechanics above; they are specified in
`GAMEPLAY_MECHANICS.md` and tuned by automated simulation runs, not by reverse-engineering numbers.