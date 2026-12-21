# LICENSES

This project is an **original** work. It is inspired by the 1991 game *Mad TV* only in the sense of
unprotected game-design ideas (genre, loop, mechanics). No copyrighted artwork, audio, text,
character names, logos, or program titles from any existing product are used.

## Own code

- Project licence: see `LICENSE` (GPL-3.0-or-later, as established in the initial commit).
- All simulation source in `src/` is written for this project.

## TVTower (https://github.com/TVTower/TVTower)

- **Source code licence:** custom restricted zLib/libpng-style licence. Terms observed on the
  repository: (1) origin must not be misrepresented, (2) altered versions must be marked, (3) the
  licence notice must be distributed, (4) **commercial use requires explicit permission of the
  authors**.
- **Consequence for this project: no TVTower source code, database content, or assets are
  ported, translated, copied, or adapted.** The decision (see `ARCHITECTURE.md`) is an independent
  TypeScript simulation engine. Only *design-level concepts* that are not copyrightable were
  considered, and the public documentation (MIT) was used as the only reading material.
- TVTower is written in BlitzMax/Lua; a port would additionally have required a C/BlitzMax
  toolchain, which conflicts with the offline-PWA target.

## TVTower Documentation (https://github.com/TVTower/Documentation)

- **MIT licence.** Read for concepts (entity names, target-group modelling, effect/trigger
  design). No text is copied into this repository; findings are paraphrased in
  `references/tvtower/source-analysis/` and `RESEARCH.md`.

## Third-party npm dependencies

Dependencies are added only with permissive licences (MIT / BSD / Apache-2.0 / ISC / 0BSD / Python-style)
or licences compatible with GPL-3.0 distribution. `npm run audit:licenses`
(`scripts/audit-licenses.mjs`) reads the tracked `package-lock.json` (lockfileVersion 3) and fails
on unknown or copyleft-incompatible licences. Dev-only tools (Vitest, Playwright, ESLint) are not
shipped to players.

Known exception (dev-only, documented in the script): `caniuse-lite` is CC-BY-4.0 — a transitive
dependency of the browserslist/vite/babel build pipeline, used at build time only and never bundled
into the app. The audit grants it an exception that only applies while it stays `dev` in the
lockfile; a runtime occurrence fails the audit. Current audit result (2026-12-08): 150 packages —
136 MIT, 6 Apache-2.0, 6 ISC, 1 BSD-3-Clause, 1 CC-BY-4.0 (caniuse-lite, dev-only exception) —
exit 0.

## Fonts, art, audio

- Fonts: **Press Start 2P** (Copyright 2012 The Press Start 2P Project Authors, Reserved Font Name
  "Press Start 2P") under the **SIL Open Font License 1.1**, added 2026-12-12 as the display/HUD
  font. Provenance: `https://github.com/google/fonts/tree/main/ofl/pressstart2p` (fetched
  2026-12-12). The licence text ships in `public/assets/fonts/OFL-PressStart2P.txt`; the font
  binary is bundled by Vite from `src/ui/fonts/PressStart2P-Regular.ttf` (hashed asset, cached by the
  versioned offline worker during installation). Body copy uses system fonts.
- The release uses the original Senderhaus signal icon and its 180, 192 and 512 px PNG
  renditions rasterized with GDK Pixbuf. The harbour studio, building and props are
  hand-authored inline SVG in `src/ui/tower/StudioArt.tsx`. The employee sprite is in
  `TowerView.tsx`. The station jingle is an original two-voice Web Audio sequence
  in `src/ui/StationJingle.tsx`. These project contributions use the repository licence.
- Vite copies only reviewed public files. The locally supplied generated scenes, notes,
  references, tests and captures are excluded. The build assembles `NOTICE.txt` from the
  project GPL, the shared React/React DOM/Scheduler MIT notice and the font's OFL.

## Reference material

- `references/` contains **links and our own notes only**. No copyrighted screenshots, manual
  scans, or game assets are stored. See `SOURCE_REGISTER.md` for the fetch audit trail.

## Trademarks

*Mad TV*, *TVTower*, Rainbow Arts, Thalion and all other names are property of their owners and are
used here only for identification and commentary. The product name of this project may need to
change before public release if "MadTV" creates trademark risk; tracked in `TODO.md`.