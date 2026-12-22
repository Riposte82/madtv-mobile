# Broadcast Madness graphics review

Reviewed on 2026-12-22 in `feat/illustrated-tower` from `60da5c5cfa7910dae699ff709aa87bcd4365197c` (synchronized minute clocks). The results below cover the local production build with service worker revision `99d11e8d5a418c002a13`.

## Playing from the tower

The tower opens at launch, after loading a slot and when starting a new game. Tap a door or its floor sign. The entire corridor band extends the target around the painted door. The operator walks to the lift, rides, walks to the door and enters. Reduced motion skips the trip. Back closes the workflow in its original room, including a trip from the archive to the planner. The red exit door returns to that floor. Keyboard users can activate buttons with Enter or Space and close a workflow with Escape. Time, speed, save menu and language stay in the header.

| Location | Painted controls | Access |
| --- | --- | --- |
| Your office | Chart for stats, bulletin for rivals, TV for contracts and papers for finance | Lobby from day one |
| Schedule | Wall planner for bookings, TV for contracts | First owned channel |
| Archive | Tape shelves for licences, screening monitor for scheduling | Second owned channel |
| Studio | Clapperboard for production, signal display for stats and tape for licences | From day one |
| Boss office | Cabinet for finance and signal bars for stats | Third channel after the existing €180,000 purchase |
| Roof | Mast for transmitter and satellite upgrades | Direct control from day one, outside the lift route |

The start has two channels. All essential workflows are available before buying another. A locked floor stops the operator at the lift and brings its purchase details into view. The existing engine handles costs, ownership, scheduling and settlement. Neither the engine, store, persistence files nor the save schema changed.

Fresh browsers start in English, including when the browser locale is German. The existing `senderhaus.lang` key preserves either preference. The previous build automatically stored its German default, making that value indistinguishable from an explicit choice. Those browsers keep German until the player selects EN. When local storage is unavailable, the switch works for the open session. English titles, station and advertiser names, categories, ledger descriptions, news and numeric formats are presentation changes. The stored simulation strings, programme IDs and seeded catalogue stay intact. Unknown historic labels fall through unchanged.

## Asset provenance manifest

| Material | Origin and use | Rights and distribution |
| --- | --- | --- |
| Tower exterior, harbour, signage, lift, doors, operator, runner, editor and sound technician | Original SVG paths in `src/ui/tower/TowerArt.tsx` on a 180 × 180 scene grid. React and CSS move independent layers, arms, legs, door leaves and the car. | Project source under GPL-3.0-or-later |
| Office, executive office, archive, planner, studio, five portraits and ten props | Original 160 × 96 drawings in `src/ui/tower/StudioArt.tsx`. Shared palette, daylight and night scenes, live schedule rows and clock hands. `roomArt.ts` defines the object positions. | Project source under GPL-3.0-or-later |
| English fictional content | Original display vocabulary in `src/ui/i18n/content.ts` for the project's own procedural word banks and history | Project source under GPL-3.0-or-later |
| Transmitter icon and station sound | Existing project SVG with a new accessible name, existing 180/192/512 PNGs, existing optional synthesized jingle | Project assets. No added samples or external media |
| Press Start 2P | Existing local font by the Press Start 2P Project Authors | SIL OFL 1.1. Licence shipped with the font and in notices |
| UI runtime | Existing React, React DOM and Scheduler | MIT notice in `NOTICE.txt`. No dependency or lockfile change |
| Five private concept renders | Viewed tower, player office, boss office, archive and schedule. All five matched the supplied local manifest. Used only for theme and room functions. | Excluded. No reuse of their lettering, logos, characters, film material or pixels |
| Private historical images | Viewed privately for economy of detail, low resolution, flat perspective and legibility | Excluded. No tracing, extraction, copied layouts, sprites, text, music or artwork |

The new scene source contains no image imports or external asset URLs. The public build uses the existing allowlist with public-directory copying disabled. Git ignore checks cover both reference sets and the local output directory. Neither reference set has tracked files. The existing historical attribution in the About text remains separate from the Broadcast Madness branding. This source review establishes what went into the build. It does not certify third-party commercial rights or uniqueness of every procedural title.

| Source | SHA-256 |
| --- | --- |
| TowerArt.tsx | `790482a134dfa91759d13f55380507129f468e7f8d8e56598054fb4a4d105e69` |
| StudioArt.tsx | `4f250cdbc3d45b2371cf9859990400bc2d9236afccd02f7721d322c1a0b4180e` |
| content.ts | `45b9a8a6c5855a52ccad39918589bfa2893b65b215a2e3494d8a722d5342810a` |

## Verification

| Check | Observed on this revision |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test` | 373 passed in 43 files. Includes locale and catalogue coverage, save and clock regressions and disjoint hit areas for every prop and work object at 320 px |
| `npm run test:balance` | 7 passed. Five active seeds survived year one in the 400-day harness. Both idle seeds went bankrupt. |
| `npm run build` | Passed, 78 modules. 12 files, 554,424 bytes including the 1,668-byte worker. Eleven precached files. No raw art, screenshots, source maps or test files. |
| `npm run audit:licenses` | 150 packages passed. 136 MIT, 6 Apache-2.0, 6 ISC, 1 BSD-3-Clause and the development data package caniuse-lite under CC-BY-4.0 |
| `npm run test:pwa` | 3 passed. Paths, icons, payload, offline reads, scope isolation and failed installation |
| Playwright mobile Chromium | 51 passed |
| Playwright desktop Chromium | 8 passed |
| Playwright mobile WebKit | 8 passed |
| `node scripts/test-graphics-update.mjs` | Passed separately in Chromium, same local scope across consecutive builds. Tested old autosave and manual slot offline. |
| `node scripts/desktop.mjs` | Created the 566,613-byte standalone HTML with embedded notices. Browser checks used the served production app. |

Playwright ran one worker at a time with the installed browsers in `artifacts/release/browser-cache` and Vite preview on loopback under `/madtv-mobile/`. Interrupted invocations were discarded. The final 67 passes come from three completed project runs with exit status 0. No skipped tests or automatic retries.

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/artifacts/release/browser-cache"
export E2E_PORT=4174
npm run test:e2e -- --workers=1 --project=mobile-chromium
npm run test:e2e -- --workers=1 --project=desktop-chromium
npm run test:e2e -- --workers=1 --project=mobile-webkit
# Requires the preserved build of the base commit in artifacts/graphics-base-60da5c5.
node scripts/test-graphics-update.mjs
```

- Inspected rendered tower and room screenshots, the working planner, landscape, the door crossing, German offline restore and English daylight. Evidence stays local in `artifacts/graphics/`. Coverage included 320 × 568, 390 × 844, 844 × 390 and desktop 1280 × 720. Checked 44 CSS px targets, focus, accessible names, touch input, reduced motion and page width. The timeline scrolls inside its own container.
- Tests used the actual doors, room objects, gimmicks and exit, verified moving staff, lift position, door travel, locking and unlocking, started production and upgraded transmission. Tests also purchased and placed a film, signed a campaign, checked payouts, settled days and restored saves. The HUD and header advanced together at 1× and stayed fixed on pause. German tests explicitly switch language. Fresh English, search, both language choices and the same placed programme survived reloads.
- The update test launched base worker `f0ab333c58eb13f64618`, wrote a schedule and a manual slot, installed the new worker while keeping the old client active, closed the old client and reopened offline. Only the new scoped cache remained. The final run restored nine blocks, the wallet, German preference and paused 00:01 from both paths. A simulated 54 seconds at 8× advanced to 07:13 with matching clocks. An earlier run restored seven blocks from another seed.
- Physical iPhone installation, VoiceOver and a live public update were outside the local browser tests. No merge or deployment was performed.

## Publication checks

- Gitleaks 8.30.1 reported no leaks in 87 commits across local refs, the production output, the standalone HTML and the reviewed diff including the new files. Its local Linux archive matched the supplied checksum. A scan only covers patterns the tool recognises.
- Checked the working diff, whitespace, path list, build inventory and ignored inputs. The local handoff patch is `artifacts/graphics/Broadcast-Madness-60da5c5.patch`. It includes only the paths below. A reverse apply check verifies that it matches this working tree.

### Git handoff

The normal explicit-path `git add` failed with exit 128 because creating `.git/index.lock` returned `Read-only file system`. The branch remains at the base commit, with an empty index diff. No new commit or push was possible. The coordinating agent can use the reviewed working files directly on this branch. The patch is a backup for a clean checkout of the same base. The only other working-tree change is the pre-existing local brief, excluded from the patch and staging list.

## Reviewed files

These 46 files are the complete change set relative to the named base. The pre-existing local brief, ignored reference files, browser cache, build outputs, logs and screenshots are excluded.

```text
ASTRA_GRAPHICS_REVIEW.md
README.md
e2e/app.spec.ts
e2e/building.spec.ts
e2e/era-classic.spec.ts
e2e/graphics.spec.ts
e2e/mobile-usability.spec.ts
e2e/pixel-font.spec.ts
e2e/release.spec.ts
e2e/retro-screens.spec.ts
e2e/room-entry.spec.ts
e2e/schedule.spec.ts
e2e/station.ts
e2e/stats.spec.ts
e2e/tower-animation.spec.ts
index.html
package.json
playwright.config.ts
public/icon.svg
public/manifest.webmanifest
scripts/test-graphics-update.mjs
src/app/GameProvider.tsx
src/ui/App.tsx
src/ui/format.ts
src/ui/i18n/content.ts
src/ui/i18n/de.ts
src/ui/i18n/en.ts
src/ui/i18n/index.ts
src/ui/screens/AdsScreen.tsx
src/ui/screens/BuildingScreen.tsx
src/ui/screens/FinanceScreen.tsx
src/ui/screens/MarketScreen.tsx
src/ui/screens/RivalsScreen.tsx
src/ui/screens/ScheduleScreen.tsx
src/ui/screens/StatsScreen.tsx
src/ui/styles.css
src/ui/tower/RoomView.tsx
src/ui/tower/StudioArt.tsx
src/ui/tower/TowerArt.tsx
src/ui/tower/TowerHUD.tsx
src/ui/tower/TowerView.tsx
src/ui/tower/roomArt.ts
src/ui/tower/towerModel.ts
tests/content.test.ts
tests/room-art.test.ts
tests/screens.test.ts
```
