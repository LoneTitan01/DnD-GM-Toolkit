# Implementation Plan: GM Toolkit Core

**Branch**: `001-gm-toolkit-core` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-gm-toolkit-core/spec.md`

## Summary

Build the whole README in one release: campaigns, an editable SRD 5.1 and 5.2.1 library, combat preparation and tracking,
a player page, world records, dungeons, loot, backup, opt-in sync and data deletion.

One React app is built for two targets: GitHub Pages, storing in the browser, and a Windows program, storing in a local
SQLite file. A `StorageAdapter` hides the difference. A small service on Render, backed by MongoDB Atlas, provides
accounts, field-level sync and sharing. The DM's device builds what players see from a strict allowlist.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict); Node 24 LTS, 24.16 or later

**Primary Dependencies**: React 19, Vite 8, React Router 8, React Aria Components, Zod 4, Dexie 4; Fastify 5, `ws`,
MongoDB driver 7

**Storage**: IndexedDB (published site); SQLite through `node:sqlite` (local web app); MongoDB Atlas free tier, Azure
`eastus2` (service)

**Testing**: Vitest 5, fast-check, Playwright 1.65 with axe, `mongodb-memory-server`

**Target Platform**: Current and previous major Chrome, Edge, Firefox and Safari (previous versions checked at release); 64-bit Windows 10 and 11 program; Linux
container for the service. Viewports: player page from 320 px, DM pages from 360 px, tested to 1920 px

**Project Type**: Web app, service and local desktop server in one pnpm workspace

**Performance Goals**: The spec's Time Budgets; 20 shared sessions of one DM and six players

**Constraints**: Offline-capable; no server code on Pages; 512 MB, 100 operations a second and no backups on Atlas; 15 min
spin-down, no SMTP and 5 GB a month on Render; 100 emails a day

**Scale/Scope**: About 80 full accounts at 5 MB; 12 stories, 59 functional requirements; about 25 pages

### Shared service

| Question | Answer |
| --- | --- |
| Where does it run? | Render free web service, Virginia; portable container |
| How do clients authenticate? | DMs: email and password for an opaque session token. Players: a private link token for one character |
| How do both targets reach it? | The same HTTPS and WebSocket address, set at build time; origins allowlisted |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before | After design | How |
| --- | --- | --- | --- |
| I. Consistent UI | Pass | Pass | `packages/ui` only, enforced by lint; [ui.md](contracts/ui.md) |
| II. Easy to Use | Pass | Pass | Step limits have `@steps` tests; tracker actions take at most 2 |
| III. End-to-End Testing | Pass | Pass | Every scenario on production builds; only email is a double; DM and players run together |
| IV. Full Test Pass | Pass | Pass | `pnpm verify` is the merge gate; zero skips and retries |
| V. DM Secrets | Pass | Pass | Hidden data never leaves the DM's device for sharing; transmitted bytes are tested |
| VI. Data Safety | Pass | Pass | Durable commits, trash, export, versioned migrations, backup before update |
| VII. Local-First | Pass | Pass | Device first; outbox; conflicts keep both |
| VIII. Secure and Licensed | Pass | Pass | Secrets only on the host; strict schemas; SRD content only, with exact attribution; dependency audit in `verify` |
| IX. Accessibility | Pass | Pass | React Aria; axe on every route; `@keyboard` tests |
| X. Fast at the Table | Pass | **Open until Risk 1 is measured** | `@perf` runs alone on GitHub's standard 4-core runner; deployed budgets are a release gate |
| XI. One App, Two Targets | Pass | Pass | One codebase. The storage location differs, is documented, isolated and tested. Windows-only download limits platforms, not features |
| Platform constraints | Pass | Pass | No server code on Pages; table above; data scope in the spec |

Checked against constitution 2.0.0. No known violations; Principle X stays open until Risk 1 is measured. Permanent erasure
follows Principle VI: confirmed after a backup is offered, or announced beforehand.

## Project Structure

### Documentation (this feature)

```text
specs/001-gm-toolkit-core/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── export-format.md
│   ├── player-projection.md
│   ├── service-api.md
│   ├── storage-adapter.md
│   ├── ui.md
│   └── update-manifest.md
├── checklists/requirements.md
└── tasks.md             # Created by /speckit-tasks
```

### Source Code (repository root)

```text
apps/
├── web/                 # React app and player page, for both targets
├── local/               # Windows program: server, SQLite, updater
└── service/             # Accounts, sync, sharing, maintenance; Dockerfile
packages/
├── core/                # Schemas, combat, difficulty, loot, projection, sync rules, migrations
├── ui/                  # Design tokens and components
├── storage/             # StorageAdapter, IndexedDB and local clients, contract tests
└── srd-data/            # Baseline JSON, inventories, attribution
tests/
├── e2e/                 # Playwright, by user story
├── perf/                # @perf
└── fixtures/            # Data from each released version
tools/
├── srd/                 # PDF extraction and inventory checks
├── release/             # Build, sign, publish
└── run-e2e.mjs          # Two-pass runner
.github/workflows/       # verify, release, daily maintenance
```

**Structure Decision**: One pnpm workspace. Rules that must match everywhere (validation, projection, sync) live in
`packages/core` and are used by the app, the service and the tests.

## Build Order

All stories ship together. Dependencies set the order:

1. Workspace and gates, then **deploy a stub service and measure Risk 1**; then `ui`, `core`, `storage`, both targets'
   shells and the Windows executable build.
2. SRD extraction and library (US2), campaigns (US1), backup (US8).
3. Players and combats (US3), tracker (US4).
4. World (US9), dungeons (US10), loot (US11), in parallel.
5. Service accounts and sync (US6), deletion (US7), then sharing (US5).
6. Updater and release (US12), README, deployed checks.

## Risks

| # | Risk | Response |
| --- | --- | --- |
| 1 | Render's start takes "about one minute", so the 60 s budget may be missed | Measure 20 cold starts in step 1. If the 95th percentile is over 60 s, move the container to Azure Container Apps or bring the choice to the maintainer. Do not raise the budget |
| 2 | The free tier may not be offered in `eastus2` | Confirm when creating the cluster; any nearby region works unchanged |
| 3 | Resend needs a domain, which the maintainer has not yet named | The service can be built and tested without one, but not opened to the public until the domain is verified |
| 4 | SRD extraction errors | Inventories, schema checks, cross-checks a second, independent extractor compared field by field, and a reviewed sample of at least 10% of each collection |
| 5 | Database has no backups | Devices hold full copies; a lost service database is repopulated from devices |
| 6 | Update signing key exposure | Protected environment, approval on each release, spare embedded key |
| 7 | Windows warns about an unsigned download | README explains it; a code-signing certificate can be added later |
| 8 | Two public pages share an origin (DM site and player page) | Separate bundles; the player page neither opens nor reads DM storage, and a test checks it |
| 9 | Abandoned scheduled jobs | Maintenance also runs at start and hourly; expiry is enforced by date, not by the job |

## Complexity Tracking

No constitution violations to justify.
