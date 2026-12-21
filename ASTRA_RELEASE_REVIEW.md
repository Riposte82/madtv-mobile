# Senderhaus · release review

## Baseline recorded before implementation, 2026-12-21

- Existing branch `astra/mobile-release-20261221` at `83955cb`, 33 commits ahead of the local tracking ref `origin/main`. No staged changes. The working tree adds eight world event definitions (88 registered, eight new weights set to zero), news strings/topics, a registry assertion and batch 10 tests. Also present are a changed local QWEN brief, a throwaway balance diagnostic and five untracked WebP scenes plus integration notes and metadata. Preserve those local files outside publication.
- Reviewed MASTER_SPEC (especially M2, M4 and M6), TODO, PROGRESS, architecture, test suites, diff and source. PROGRESS records 353 tests including balance and 41 Chromium checks at batch 9. These are historical figures. The current snapshot has different inputs.
- React/Vite, German/English, original seeded 1,100-title catalogue, two starting channels, three rivals, 48 half-hour cells, recurring daily schedule, costs/loans, ad offers after day 3, end-of-day settlement, production, expansion, takeovers, news, statistics and classic mode are implemented. The clock begins in 1991. Version 1 manual IndexedDB slots and day-boundary autosaves exist.

## Release gaps found in review

1. Library “all” includes unowned flat licences and omits owned ones. Hundreds of offers precede the library. Prices per airing are hidden. Purchase has no direct path to placement. Empty cells collapse around absolute blocks, adjacent repeats merge, and a tap with no selection does nothing.
2. There is no guidance to reach a payable campaign. Offer and fulfilment deadlines are confused, expired offers can linger and preview excludes the last payable day. Ledger labels are invisible, purchases are missing from the ledger. The clock can run through menus and bankruptcy.
3. Reload creates a new game instead of recovering the autosave. Writes resolve before transaction completion, failures can be silent and changes between midnights can be lost.
4. The tower depends on root-relative unverified art, with overlapping provisional buttons, reused interiors and cosmetic hotspots. Grid cells are 26 × 32 px, navigation can scroll out of sight, zoom is limited and landscape needs usable safe areas and keyboard focus.
5. The public directory would publish unreviewed local assets. The static worker silently accepts incomplete installs and clears unrelated caches. Only an SVG icon exists. Pages workflow, subpath validation and installation instructions are absent.
6. Existing E2E assumes system Chromium and a root URL, tests a fresh game after reload and lacks a paid campaign check. No WebKit bundle was found in the default Playwright cache. Unit discovery includes the temporary diagnostic. Physical iOS validation remains open.

## What changed

- The market separates ready-to-air titles, free programmes, per-airing options, owned rights, purchase offers and 90/120-minute features. Genre and title filters apply before pagination. A purchase goes straight to placement. Picking an empty time first limits results to the space available. The grid preserves absolute times, marks conflicts and splits adjacent reruns for separate billing and removal. Free fill uses uncovered hours and leaves existing bookings intact.
- A day-one local campaign pays €950 per qualifying airing up to four times. Regular competitive offers open on day 4. The preview sums specified audience segments, includes the last fulfilment day and distinguishes signing from delivery. Spots run automatically. Revenue, operating result, costs and labeled ledger entries expose what happened. One-time purchases affect cash immediately. The daily operating result covers settlement, separate from investment spending.
- The recurring lineup settles at midnight. A manual day close stops at the next morning. The clock supports pause, 1×, 2×, 4× and 8× and stops during menus, backgrounding and bankruptcy. New version-1 saves keep the existing shape. Startup reads IndexedDB before the first tick. Successful commands, pauses, backgrounding and day boundaries save the current game. Restored games begin paused. Manual slots, transaction completion, storage warnings and protection for unreadable autosaves are covered in the implementation.
- The original harbour studio, office, archive, scheduling desk, executive room and labeled tower use inline SVG, the existing employee and lift animation and department links. The studio offers an optional locally synthesized station jingle. The UI supports German and English, keyboard controls, zoom, safe areas, reduced motion and 48 px grid cells. No screenshot or unverified generated scene is part of the build.
- The preserved batch 10 changes include eight new definitions, now given nonzero weights, plus translations, topics and tests. The live registry contains 88 definitions. Longer-term goals such as a weekly planner, drag-and-drop, save export/import, full campaigns and 100+ events remain outside this release.
- The relative Vite build ships a manifest, Apple and PWA icons, font and notices. A build-specific worker precaches all eleven payload files atomically, claims the app scope and limits cleanup to its own scoped cache prefix. Updates wait for open clients to close. The Pages workflow builds and verifies the app before uploading only `dist/`.

## Verification on the release branch

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test` | 366 passed in 42 files, one worker. Includes four React server-render checks in German and English and nine release regressions. |
| `npm run test:balance` | 7 passed. Over 400 days, five active seeds survived year one, 15 rivals survived, 12 stayed debt-free. Both idle seeds went bankrupt on day 294. |
| `npm run build` | Passed, 76 modules. The inspected output contains 12 files including the worker. |
| `npm run audit:licenses` | 150 lockfile packages passed the project licence rules. |
| `npm run test:pwa` | 3 passed in Node against the built files and worker with a cache test double. Covers subpath, icons, simulated offline reads, scope isolation and failed installation. |
| `npm run test:e2e -- --workers=1 --list` | 47 Chromium tests discovered, 44 mobile and 3 desktop. No installed Playwright WebKit was detected. |
| `npm run test:e2e -- --workers=1` | Blocked before any case ran. Vite preview failed with `listen EPERM: operation not permitted 127.0.0.1:4173`. A separate launch of cached Chromium also failed with `shutdown: Operation not permitted (1)`. The escalation service returned `approval request failed`. |

The first full suite caught excess competition from contiguous reruns and an engine hygiene check on a comment. After correction all 17 focused checks and the complete suite passed. Across three seeds the engine and storage regressions exercised film purchase, a paid placement, a €950 first day, paused restore, free fill and €2,850 remaining campaign income. Separate checks cover lump sums, missed deadlines, duplicate charges and storage failure. The SVG studio and tower were rendered separately for inspection. Live browser layout, sound, touch input, real IndexedDB, actual service worker behavior, iOS Safari and a physical Home Screen installation remain unverified.

## Publication review

Reviewed outgoing file paths and scanned candidate source, the 33 local commits and the built app for common credential and private-infrastructure patterns. Matches were a React password input type, existing co-author trailers and the font licence attribution. The earlier binary is the documented OFL font. The only new binaries are the three raster sizes of the existing signal icon. PNG chunk review found no text or location metadata. Dependency auditing and pattern checks have limited coverage. The repository pre-push check requires `gitleaks`, which is unavailable on this host. Local QWEN edits, private research, generated scenes and notes, the temporary diagnostic, test output and build artifacts are excluded from the intended commit.

The deployment target is [Senderhaus on GitHub Pages](https://riposte82.github.io/madtv-mobile/). No public deployment or device certification is claimed. See [DEPLOYMENT.md](DEPLOYMENT.md) for the Pages settings, manual workflow, installation and offline verification procedure.

## Handoff and Git status

`npm run build:desktop` also passed. The optional single-file edition embeds the production code, CSS, font, icons and licences and skips worker registration. A static HTML parser verified the inline game and notices against the build, the font against the source, and the absence of external script and icon dependencies. The inline JavaScript parsed successfully. Opening the file, saving from a local file URL and visual interaction remain untested. Use HTTPS for the installable version.

Git could not stage the reviewed changes. The managed workspace returned `fatal: Unable to create '…/.git/index.lock': Read-only file system` and the escalation service returned `approval request failed`. No release commit could be created. HEAD remains `83955cb` on `astra/mobile-release-20261221`. No push, merge, repository settings change or remote deployment took place.

The working tree contains the release changes. The ignored `artifacts/release/` folder holds the desktop file, a ZIP of the deployable PWA and a binary-capable source patch against `83955cb`. Apply that patch only to a clean copy of that revision. The current workspace already contains the changes, including the supplied batch 10 work. In a writable checkout, complete the single-worker browser run, review and commit the selected files, then use the normal `git push origin astra/mobile-release-20261221` with the existing pre-push checks available. Do not stage the unrelated QWEN change, local reference materials or release artifacts.

## Independent release verification (2026-12-21)

On ORB, the first complete run with the lockfile-matched Chromium and WebKit browsers passed 46/50 E2E cases. The failures were ambiguous close-button selectors in two tests and inconsistent use of visible versus hidden cash-label text in the shared release scenario. Corrected the selectors and the visible-text comparison, without weakening the financial, persistence or functional assertions. All five focused regressions then passed. A fresh complete run passed TypeScript, 366 unit/integration tests, 7 balance tests, production build, 3 PWA checks, the 150-package licence audit and all 50 browser tests (44 mobile Chromium, 3 desktop Chromium, 3 mobile WebKit). The real iPhone Home Screen, sound and offline installation remain unverified. The initial Astra Git failure above is historical.

Gitleaks 8.30.1, obtained from its official release and checksum-verified, found no leaks in the existing 84-commit history or Astra patch. The release commit is also subject to the existing pre-push check. QWEN.md, generated art, developer-local references and ignored build/test artifacts are intentionally excluded.
