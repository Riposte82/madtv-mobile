# Broadcast Madness tower stage review

Local checkout on `feat/tower-first-stage` from `6170c5a167387f49f93c4eff045198b84d054c3e`. Reviewed 2026-12-23. The public release stays unchanged.

## Playing from the tower

The harbour fills the background. The building stands between the clock and controls above and the on-air strip below. Its corridors lengthen to fit the viewport. The doors alternate between wings, leaving room for 44 CSS pixel controls even on short screens. The painted door and its sign share a button. The lift, sliding doors, operator and three passing employees animate independently. Reduced motion skips the trip. The roof mast is a direct control outside the lift route.

| Location | What to use | Availability |
| --- | --- | --- |
| Your office | Chart for stats, bulletin for rivals, paperwork for finance and TV for ads | Start |
| Schedule | Wall planner for bookings, TV for contracts | First channel, owned at start |
| Archive | Shelves for film rights and preview screen for scheduling | Second channel, owned at start |
| Expansion | Locked landing opens the channel offer on arrival | Optional €180,000 purchase unlocks the third channel and boss office with finance and stats |
| Studio | Clapperboard for production, monitor for stats, tape for licences | Start |
| Advertising | Signed form on the wall for campaigns | Start |
| Mast | Transmitter and satellite upgrades | Start |

Back or Escape closes a tool in its original room. The red exit door leads back to the same floor. A locked landing keeps the player at the lift. The purchase sheet also supports Escape. Finance now contains channel count, reach, reputation and daily costs. The corridor opens without management cards or a navigation bar.

The existing simulation, station ownership checks, pricing, speed logic, clock source, storage keys, save schema and fictional English title mappings are unchanged. Fresh browsers use English even with a German locale. Stored German and English preferences continue to take precedence.

## Asset provenance

| Material | Origin and distribution |
| --- | --- |
| Harbour, skyline, water and day/night light | New project SVG paths and repeated pixel patterns in `Harbour.tsx` |
| Variable-width high-rise, workshop windows, stepped roof, antenna, landing details | Original project drawing in `TowerArt.tsx` using a 216-unit vertical grid. The operator, three other staff, car, sliding doors, palette and Broadcast Madness sign build on the project's existing work |
| Advertising room, portrait, contract, phone, sample and office exit | Project SVG and CSS in `StudioArt.tsx`, `RoomView.tsx` and `styles.css`. Other rooms keep their original 160 × 96 drawings. The exit and actor use the project sprites |
| Code, animation and controls | Project source under GPL-3.0-or-later. No new packages, fonts, media files or lockfile changes |
| Type, sound and icons | Existing local Press Start 2P font under SIL OFL 1.1 with licence included, project icons and optional synthesized jingle. Existing runtime notices retained |
| Five private concepts and historical references | The concepts informed room themes and the historical examples informed visual economy only. Neither contributed copied imagery, characters, UI, text or layouts. No tracing, extraction or external downloads. Both directories remain ignored with zero tracked files and zero production payload entries |

This inventory describes inputs to the build. It does not certify third-party rights or uniqueness of procedural names.

| Art source | SHA-256 |
| --- | --- |
| `Harbour.tsx` | `bd6f188cd27e1fb9e42a65b3eceea79901ce920cc80192a623049e183f53b7e4` |
| `TowerArt.tsx` | `d8fcb8dc2effe67413af239027976737152dc63280efd50bfa3293f5389347b5` |
| `StudioArt.tsx` | `935f1e43b4b8b0954273f63390e685ae30da645628627e75c8344d839d32e93b` |

## Rendered comparison

Fresh Chromium contexts loaded local production builds at the same CSS viewport sizes. The old build came from unmodified `6170c5a` with service worker revision `99d11e8d5a418c002a13`. The updated build has revision `8165e80cc6f2aef76a68`. Measurements use the tower artwork bounds, excluding the harbour and the HUD. Height share uses the main viewport below the header, including the on-air strip in the denominator. The area multiplier compares the new and old tower rectangles. The office desk measurement covers the 5∶3 artwork, with the entire room including the exit and overhead sign shown separately. Coordinates and sizes are rounded CSS pixels.

| Viewport | Old tower | New x, y | New tower | Height share | Area | Old desk | New desk | New room |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 320 × 568 | 300 × 300 | 2, 81 | 315 × 460 | 94% | 1.61× | 300 × 180 | 320 × 192 | 320 × 460 |
| 390 × 844 | 370 × 370 | 1, 83 | 387 × 734 | 96% | 2.08× | 370 × 222 | 390 × 234 | 390 × 734 |
| 844 × 390 | 284 × 284 | 72, 50 | 699 × 316 | 93% | 2.74× | 333 × 200 | 447 × 268 | 695 × 316 |
| 1280 × 720 | 522 × 522 | 108, 50 | 1063 × 638 | 95% | 2.49× | 522 × 313 | 983 × 590 | 1280 × 638 |
| 1440 × 900 | 522 × 522 | 122, 50 | 1197 × 818 | 96% | 3.59× | 522 × 313 | 1138 × 683 | 1440 × 818 |
| 568 × 320 | 284 × 284 | 48, 50 | 472 × 246 | 91% | 1.44× | 288 × 173 | 330 × 198 | 541 × 246 |

The previous desktop administrative column and the portrait cards are gone. At 568 × 320 the building is shorter than before and fully visible, with larger total area and alternating targets. The portrait room stacks its exit below the painted work objects. The landscape and desktop rooms place the exit alongside them. At widths below 360 px the date uses the existing short localized format. Short landscape screens keep the essential controls in one row and omit the era badge.

### Local evidence

The following actual rendered files live in ignored `artifacts/tower-focus/`. No screenshots belong in the release or source patch.

| Fresh viewport | Prior | Candidate | Office |
| --- | --- | --- | --- |
| 320x568 | `base-320x568-tower.png` | `candidate-320x568-tower.png` | `candidate-320x568-office.png` |
| 390x844 | `base-390x844-tower.png` | `candidate-390x844-tower.png` | `candidate-390x844-office.png` |
| 844x390 | `base-844x390-tower.png` | `candidate-844x390-tower.png` | `candidate-844x390-office.png` |
| 1280x720 | `base-1280x720-tower.png` | `candidate-1280x720-tower.png` | `candidate-1280x720-office.png` |
| 1440x900 | `base-1440x900-tower.png` | `candidate-1440x900-tower.png` | `candidate-1440x900-office.png` |
| 568x320 | `base-568x320-tower.png` | `candidate-568x320-tower.png` | `candidate-568x320-office.png` |

I inspected all four requested fresh launches and their office interiors. The baseline and candidate bounds are in `base.json` and `candidate.json`. Additional browser captures use the project prefix `mobile-chromium-`, `mobile-webkit-` or `desktop-chromium-` followed by `fresh-390x844.png` or the other tested viewport, `crossing.png`, `player-office.png`, `schedule.png`, `planner.png`, `archive.png`, `studio.png`, `sales.png` or `boss-office.png`. Mobile runs also save `landscape-studio.png`. Inspection caught a small exit, the operator appearing behind the door, and narrow German date truncation. These were corrected.

## Verification on the candidate

| Command or review | Observed result |
| --- | --- |
| `npm run typecheck` and `npm run build` | Passed. Vite built 79 modules |
| `npm test` | 373/373 passed across 43 files, including legacy save migration, minute clocks, deterministic simulation and room geometry |
| `npm run test:balance` | 7/7 passed, including first-year survival with active play and bankruptcy with idle play |
| `npm run test:pwa` | 3/3 passed for payload and paths, offline cache isolation, and failed-install recovery |
| Production output | 12 files, 563,294 bytes including the worker. Eleven precached files. No raw art, screenshots, source maps or test scripts |
| `npm run audit:licenses` | Passed for all 150 dependencies. 136 MIT, 6 Apache-2.0, 6 ISC, 1 CC-BY-4.0, 1 BSD-3-Clause |
| `npm run test:e2e -- --workers=1` split by project and spec or test name | 88 distinct passes. Mobile Chromium 58/58, desktop Chromium 15/15, mobile WebKit 15/15. Cached project browsers on local Vite preview under `/madtv-mobile/`, one worker, zero test retries |
| `node scripts/test-graphics-update.mjs` | Passed separately with cached Chromium and successive local Vite previews of both builds |
| Gitleaks 8.30.1 | No findings in all local history (88 commits), `dist` or the handoff patch. Local tool archive matched its bundled SHA-256 list |
| Git and asset review | Checked source and test changes, `git diff --check`, ignored inputs, production file inventory and the staged file list. Engine, saves, clock, dependencies and deployment files are unchanged |

The full English journey used the painted doors with motion enabled, bought film rights, left the Archive, reopened the purchased film at the Schedule desk, placed it at 16:00, signed Comet Corner in Advertising, exited to the same landing and checked the ad on the scheduled programme. The third channel remained locked. The German release journey also checked payout, day settlement and reloading. Tests covered keyboard activation and focus return, reduced motion, moving employees, passenger alignment, opening and closing doors, all six rooms, the expansion sheet, roof upgrades, no main scrolling, actual door hit detection, 44 px controls, English default and both saved languages, real 1× minute transitions and pause.

The update test used `artifacts/tower-focus/base-6170c5a/` and `dist/`. The new worker waited while the previous game was open. After the last old client closed, the app reopened offline. Both autosave and manual slot recovered the German preference, paused 00:01 clock, wallet and eight blocks. The old cache was removed. The test switched to English, advanced simulated browser time at 8× through sunrise and verified both clocks at 07:13. See `offline-restored.png`, `offline-board.png`, `offline-tower.png`, `offline-day.png` and `update.log` in the evidence directory.

Several earlier tool runs ended with exit 143, and a previous localhost port remained occupied. The complete results above come from successful reruns, with separate browser groups on available loopback ports. Local logs are `unit.log`, `balance.log`, `mobileA.log`, `mobileB.log`, `mobileC.log`, `desktop.log`, `webkitA.log` and `webkitB.log` in the evidence directory.

## Limits and handoff

The mobile results use browser emulation. Physical iPhone Safari and Home Screen installation, real safe-area insets, rotation with browser chrome, VoiceOver and device-level offline updates still need a live check. No traffic was sent to the public game and no release, merge, deployment or push was performed.

The normal scoped `git add` failed with exit 128 because Git could not create `.git/index.lock` on a read-only filesystem. The index stayed empty. No commit was created. HEAD remains `6170c5a167387f49f93c4eff045198b84d054c3e`. The unmodified user-local file is outside the following list.

The ignored handoff patch is `artifacts/tower-focus/Broadcast-Madness-6170c5a.patch`. It includes this report, 23 edits to tracked project files and the new harbour source. The patch passes a forward application check against those original files at the base revision and a reverse check against the working tree.

### Reviewed project files (25)

```text
ASTRA_TOWER_FOCUS_REVIEW.md
README.md
e2e/building.spec.ts
e2e/graphics.spec.ts
e2e/retro-screens.spec.ts
e2e/room-entry.spec.ts
e2e/station.ts
e2e/tower-animation.spec.ts
scripts/test-graphics-update.mjs
src/ui/App.tsx
src/ui/i18n/de.ts
src/ui/i18n/en.ts
src/ui/screens/BuildingScreen.tsx
src/ui/screens/FinanceScreen.tsx
src/ui/styles.css
src/ui/tower/Harbour.tsx
src/ui/tower/RoomView.tsx
src/ui/tower/StudioArt.tsx
src/ui/tower/TowerArt.tsx
src/ui/tower/TowerHUD.tsx
src/ui/tower/TowerView.tsx
src/ui/tower/roomArt.ts
src/ui/tower/towerModel.ts
tests/room-art.test.ts
tests/tower-model.test.ts
```
