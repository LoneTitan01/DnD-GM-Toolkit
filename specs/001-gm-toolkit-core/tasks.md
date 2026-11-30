---

description: "Task list for GM Toolkit Core"
---

# Tasks: GM Toolkit Core

**Input**: Design documents from `/specs/001-gm-toolkit-core/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by Constitution Principles III and IV and by SC-011. Write each story's tests first and see them fail.

**Organization**: Tasks are grouped by user story. All stories ship in one release.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Different files. Adjacent `[P]` tasks can run together once the earlier tasks they use are finished
- **[Story]**: The user story the task belongs to
- Paths are relative to the repository root

## Conventions for Every Task

- End-to-end tests are titled with their scenario, for example `US4-07`, and run on both targets. Platform limits use
  tags and `grepInvert` in `playwright.config.ts`, never `test.skip`.
- "data-model.md `entity.field`" cites the canonical constraint in [data-model.md](data-model.md). `envelope` is the table
  under Conventions there, and `Reference entry` is the shared table for creatures, spells, conditions and items.
- Story tests include each primary task's step limit (`@steps`) and keyboard operation (`@keyboard`).
- Tests always set `GMTK_DATA_DIR` to a temporary folder and never touch `%LOCALAPPDATA%\GM Toolkit`.
- Tasks marked **Maintainer** need an action only the maintainer can take.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Workspace and quality gates

- [X] T001 Create the pnpm workspace with Node >= 24.16 and TypeScript 6.0 strict settings in `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.nvmrc` and `.npmrc`
- [X] T002 [P] Add `.gitignore`, `.gitattributes` and `.editorconfig`, anchoring build-output rules to the root (such as `/release/`) so that `tools/release/` is tracked
- [X] T003 [P] Create package manifests, TypeScript settings and empty entry points in `packages/core/`, `packages/ui/`, `packages/storage/` and `packages/srd-data/`
- [X] T004 [P] Create manifests, TypeScript settings and entry points in `apps/web/` (Vite, React, hash routing), `apps/local/` and `apps/service/`
- [X] T005 [P] Configure ESLint with type checks, and rules from contracts/ui.md forbidding React Aria imports and raw colours, type sizes or spacing outside `packages/ui`, in `eslint.config.mjs`
- [X] T006 [P] Configure Vitest for unit and integration projects in `vitest.config.ts`
- [X] T007 [P] Configure Playwright projects `pages` (Chromium, Firefox, WebKit, Edge) and `local` (Chromium, Firefox, Edge), `retries: 0`, configurable ports and tag filters in `playwright.config.ts`
- [X] T008 [P] Implement the two-pass runner (all but `@perf` in parallel, then `@perf` with one worker) in `tools/run-e2e.mjs`
- [X] T009 [P] Implement a check that fails on skipped, focused, retried or untagged-platform tests in `tools/check-no-skips.mjs`
- [X] T010 Add `verify`, `dev`, `build`, `build:local`, `test:e2e`, `srd:check` and `check:deployed` scripts, with a dependency audit failing on high or critical, to `package.json`
- [X] T011 Add CI running `verify` on Ubuntu for `pages` and Windows for `local` in `.github/workflows/verify.yml`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Records, storage, shared UI and both target shells

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Early risk check

- [X] T012 [P] Implement a service with `GET /health`, and its container, in `apps/service/src/server.ts` and `apps/service/Dockerfile`
- [X] T013 [P] Implement cold-start measurement (20 starts, 95th percentile) in `tools/check-deployed.mjs`
- [ ] T014 **Maintainer** Create the Render service before the rest of this phase if possible; run T013; record the result under Risk 1 in `specs/001-gm-toolkit-core/plan.md`; if over 60 s, bring the host choice to the maintainer before T119

### Records and storage

- [X] T015 [P] Implement the record envelope schema in `packages/core/src/schema/envelope.ts`, citing data-model.md `envelope.id`, `envelope.type`, `envelope.schema`, `envelope.campaignId`, `envelope.createdAt`, `envelope.updatedAt`, `envelope.deletedAt` and `envelope.versions`
- [X] T016 [P] Implement shared name and text schemas and safe formatting (data-model.md Conventions) with tests for markup and script input in `packages/core/src/schema/text.ts` and `packages/core/test/text.test.ts`
- [X] T017 Implement the type registry and ordered migrations, refusing newer data and leaving the original on failure, with a synthetic older fixture in `tests/fixtures/synthetic/`, in `packages/core/src/schema/registry.ts` and `packages/core/src/migrate/index.ts`
- [X] T018 Unit-test the envelope, registry and migrations in `packages/core/test/schema.test.ts` and `packages/core/test/migrate.test.ts`
- [ ] T019 Define the StorageAdapter interface and failures from contracts/storage-adapter.md in `packages/storage/src/adapter.ts`
- [ ] T020 Write the shared adapter contract test suite in `packages/storage/test/contract.ts`
- [ ] T021 Implement the IndexedDB adapter with strict durability, persistence request and BroadcastChannel in `packages/storage/src/indexeddb.ts`
- [ ] T022 Implement the SQLite store (WAL, `synchronous=FULL`) in `apps/local/src/store.ts`
- [ ] T023 Implement the local server with loopback binding, port range, one-time codes, session cookie, and `Host` and `Origin` checks from contracts/storage-adapter.md in `apps/local/src/server.ts`
- [ ] T024 Implement the local HTTP adapter and server-event subscription in `packages/storage/src/local.ts`
- [ ] T025 Run the contract suite on both adapters, with process kills during `commit`, in `packages/storage/test/indexeddb.test.ts` and `apps/local/test/store.test.ts`
- [ ] T026 Implement create, edit, delete, restore, immediate undo, 30-day purge and stale-write handling in `packages/core/src/records/commands.ts`, with tests in `packages/core/test/commands.test.ts`

### Shared UI and shells

- [ ] T027 [P] Define design tokens for light and dark themes at AA contrast in `packages/ui/src/tokens.css`
- [ ] T028 Implement button, field, form, select, combobox, dialog, menu, tabs, message and undo-message components in `packages/ui/src/components/`
- [ ] T029 Implement the record list (search, filters, sort, virtualized rows), record page, and loading, empty, error and success patterns in `packages/ui/src/patterns/`
- [ ] T030 Component-test keyboard operation, focus and preserved input after failed validation in `packages/ui/test/`
- [ ] T031 Implement the app shell, hash routes from contracts/ui.md, adapter selection and error boundary in `apps/web/src/app/`
- [ ] T032 Implement the trash page, showing when each record will be erased, in `apps/web/src/pages/trash.tsx`
- [ ] T033 Implement device settings and the settings page, citing data-model.md `deviceSettings.theme`, `deviceSettings.lastCampaignId`, `deviceSettings.syncOn` and `deviceSettings.backupReminderAt`, in `packages/core/src/schema/settings.ts` and `apps/web/src/pages/settings.tsx`
- [ ] T034 Implement the service worker precaching the app and baseline in `apps/web/src/sw.ts`
- [ ] T035 Build the single executable with embedded app files in `tools/release/build-local.mjs`
- [ ] T036 Implement start, single instance, opening the browser and start failures in `apps/local/src/main.ts`
- [ ] T037 Implement end-to-end fixtures for both targets: the built site and the built Windows program, temporary data folders in the system temporary folder, network capture, axe, and step counting, in `tests/e2e/fixtures/`
- [ ] T038 Add the route sweep (axe, both themes, 320, 360, 1280 and 1920 px, no horizontal scrolling) in `tests/e2e/a11y.spec.ts`
- [ ] T039 Build the performance harness with the spec's device profiles (GitHub's standard 4-core runner; 4 times processor slowdown for phone) and data volume in `tests/perf/fixtures.ts`

**Checkpoint**: Both shells store data safely; `verify` passes

---

## Phase 3: User Story 1 - Create and keep campaigns (Priority: P1) 🎯 MVP

**Goal**: Create, use, delete and restore campaigns without an account, online or offline

**Independent Test**: Create, rename, switch, delete and restore campaigns; reload, restart and go offline between steps

### Tests for User Story 1

- [ ] T040 [P] [US1] Write tests US1-01, 04, 05 and 07 in `tests/e2e/us1/campaigns.spec.ts`
- [ ] T041 [P] [US1] Write tests US1-02, 03 and 06 (crash, offline, failed storage) in `tests/e2e/us1/durability.spec.ts`
- [ ] T042 [P] [US1] Test two open tabs: edits appear in both and stale edits are never silent, in `tests/e2e/tabs.spec.ts`

### Implementation for User Story 1

- [ ] T043 [P] [US1] Implement the campaign schema in `packages/core/src/schema/campaign.ts`, citing data-model.md `campaign.name`, `campaign.description`, `campaign.ruleset` and `campaign.share`
- [ ] T044 [US1] Implement campaign commands, including delete and restore of contents and links as one change, in `packages/core/src/records/campaigns.ts`
- [ ] T045 [US1] Implement the campaign list, form and switching in `apps/web/src/pages/campaigns/`
- [ ] T046 [US1] Implement storage warnings and the backup reminder in `apps/web/src/app/storage-status.tsx`
- [ ] T047 [P] [US1] Add the offline-reopen budget test in `tests/perf/reopen.spec.ts`

**Checkpoint**: User Story 1 works alone on both targets

---

## Phase 4: User Story 2 - Use and customize the reference library (Priority: P1)

**Goal**: All SRD 5.1 and 5.2.1 entries, with full DM control

**Independent Test**: In each collection, find a baseline entry from each ruleset; create, edit, copy, delete and restore entries

### Tests for User Story 2

- [ ] T048 [P] [US2] Write tests US2-01, 02, 08 and attribution in `tests/e2e/us2/browse.spec.ts`
- [ ] T049 [P] [US2] Write tests US2-03 to 06 and 09 for all four collections in `tests/e2e/us2/customize.spec.ts`
- [ ] T050 [P] [US2] Write test US2-07 with two baseline versions in `packages/core/test/baseline.test.ts` and `tests/e2e/us2/baseline-update.spec.ts`

### Implementation for User Story 2

- [ ] T051 [P] [US2] Implement reference schemas in `packages/core/src/schema/reference.ts`, citing data-model.md `Reference entry.name`, `Reference entry.ruleset`, `Reference entry.source`, `Reference entry.origin`, `Reference entry.baselineId`, `Reference entry.data`, `Reference entry.playerVisible`, `creature.data`, `spell.data`, `condition.data` and `item.data`
- [ ] T052 [US2] Implement PDF download with recorded hashes, and text extraction handling columns and doubled spaces, in `tools/srd/extract.mjs`
- [ ] T053 [US2] Build independent name inventories from each document's lists and headings in `packages/srd-data/inventory/`
- [ ] T054 [P] [US2] Parse creatures from both documents into `packages/srd-data/data/2014/creatures.json` and `packages/srd-data/data/2024/creatures.json` with `tools/srd/creatures.mjs`
- [ ] T055 [P] [US2] Parse spells from both documents into `packages/srd-data/data/2014/spells.json` and `packages/srd-data/data/2024/spells.json` with `tools/srd/spells.mjs`
- [ ] T056 [P] [US2] Parse conditions from both documents into `packages/srd-data/data/2014/conditions.json` and `packages/srd-data/data/2024/conditions.json` with `tools/srd/conditions.mjs`
- [ ] T057 [P] [US2] Parse equipment and magic items from both documents into `packages/srd-data/data/2014/items.json` and `packages/srd-data/data/2024/items.json` with `tools/srd/items.mjs`
- [ ] T058 [US2] Implement `srd:check` (inventories, schemas, unique ids, field-by-field comparison with a second, independent extractor) in `tools/srd/check.mjs`
- [ ] T059 [US2] Review at least 10% of each collection against the PDFs and record results and corrections in `packages/srd-data/REVIEW.md`
- [ ] T060 [P] [US2] Add the exact attribution statements from research.md R1 in `packages/srd-data/ATTRIBUTION.md` and `apps/web/src/pages/about.tsx`
- [ ] T061 [US2] Implement customization, hidden markers, revert, copy and baseline merging in `packages/core/src/reference/library.ts`
- [ ] T062 [US2] Implement the in-memory search index and filters in `packages/core/src/reference/search.ts`
- [ ] T063 [P] [US2] Implement creature list, stat block and form in `apps/web/src/pages/library/creatures/`
- [ ] T064 [P] [US2] Implement spell list, page and form in `apps/web/src/pages/library/spells/`
- [ ] T065 [P] [US2] Implement condition list, page and form, with player visibility, in `apps/web/src/pages/library/conditions/`
- [ ] T066 [P] [US2] Implement item list, page and form in `apps/web/src/pages/library/items/`
- [ ] T067 [US2] Implement the reference picker with the campaign's ruleset filter in `apps/web/src/components/reference-picker.tsx`
- [ ] T068 [P] [US2] Add the search budget test in `tests/perf/search.spec.ts`

**Checkpoint**: User Stories 1 and 2 work independently

---

## Phase 5: User Story 3 - Prepare players and combats (Priority: P1)

**Goal**: Players, NPC basics and prepared combats with difficulty

**Independent Test**: Create players and a combat with players, NPCs and several copies of a creature; edit, copy, delete and restore it

### Tests for User Story 3

- [ ] T069 [P] [US3] Write tests US3-01 and the player part of 05 in `tests/e2e/us3/players.spec.ts`
- [ ] T070 [P] [US3] Write tests US3-02, 03, 04, 06 and the combat part of 05 in `tests/e2e/us3/combats.spec.ts`
- [ ] T071 [P] [US3] Write tests US3-07 and 08 in `tests/e2e/us3/difficulty.spec.ts`, and SRD examples, mixed levels and every unrated reason in `packages/core/test/difficulty.test.ts`

### Implementation for User Story 3

- [ ] T072 [P] [US3] Implement the player schema, rejecting other fields, in `packages/core/src/schema/player.ts`, citing data-model.md `player.name`, `player.initiativeBonus`, `player.level` and `player.passivePerception`
- [ ] T073 [P] [US3] Implement the NPC schema in `packages/core/src/schema/npc.ts`, citing data-model.md `npc.name`, `npc.description`, `npc.notes` and `npc.statBlock`
- [ ] T074 [P] [US3] Implement the combat schema in `packages/core/src/schema/combat.ts`, citing data-model.md `combat.name`, `combat.state`, `combat.initiativeLocked`, `combat.round`, `combat.currentCombatantId` and `combat.order`
- [ ] T075 [P] [US3] Implement the combatant schema in `packages/core/src/schema/combatant.ts`, citing data-model.md `combatant.combatId`, `combatant.kind`, `combatant.sourceId`, `combatant.name`, `combatant.initiativeTotal`, `combatant.initiativeBonus`, `combatant.ac`, `combatant.conditions`, `combatant.concentration`, `combatant.statBlock`, `combatant.hp`, `combatant.maxHp`, `combatant.tempHp`, `combatant.ally`, `combatant.revealed`, `combatant.playerLabel` and `combatant.publicId`
- [ ] T076 [US3] Implement adding (1-50), numbering, stat block copies and refresh, combat copying, and entry of hit points, AC and initiative bonus for NPCs without a stat block, in `packages/core/src/combat/prepare.ts`
- [ ] T077 [P] [US3] Implement the 2024 difficulty rules and unrated reasons from research.md R1 in `packages/core/src/combat/difficulty.ts`
- [ ] T078 [P] [US3] Implement player list and form in `apps/web/src/pages/players/`
- [ ] T079 [P] [US3] Implement NPC list and form with bestiary, custom or no stat block in `apps/web/src/pages/npcs/`
- [ ] T080 [US3] Implement combat list, preparation page, ally marks and difficulty in `apps/web/src/pages/combats/`

**Checkpoint**: Combats can be prepared

---

## Phase 6: User Story 4 - Run a combat (Priority: P1)

**Goal**: Run the active combat in one place, offline, with undo

**Independent Test**: Run a prepared combat from initiative to finish, offline, including undo and a reload in the middle

### Tests for User Story 4

- [ ] T081 [P] [US4] Write tests US4-01, 02, 03, 11, 12, 13 and 14 in `tests/e2e/us4/turns.spec.ts`
- [ ] T082 [P] [US4] Write tests US4-04, 05, 06 and 10 in `tests/e2e/us4/combatants.spec.ts`
- [ ] T083 [P] [US4] Write tests US4-07, 08 and 09, with 50 undos after a reload, in `tests/e2e/us4/undo.spec.ts`
- [ ] T084 [P] [US4] Write property tests for combat rules, ties, 0 hit points and undo in `packages/core/test/combat.test.ts`

### Implementation for User Story 4

- [ ] T085 [P] [US4] Implement state changes with the one-active check, collecting, beginning, turns, rounds and initiative in `packages/core/src/combat/turns.ts`, enforcing data-model.md `combat.state`, `combat.round` and `combat.currentCombatantId`
- [ ] T086 [P] [US4] Implement damage, healing, temporary hit points, conditions, durations and concentration in `packages/core/src/combat/effects.ts`, enforcing data-model.md `combatant.hp`, `combatant.tempHp` and `combatant.conditions`
- [ ] T087 [US4] Implement change history and undo in `packages/core/src/combat/history.ts`, citing data-model.md `combatEvent.combatId`, `combatEvent.seq`, `combatEvent.change`, `combatEvent.inverse` and `combatEvent.actor`
- [ ] T088 [US4] Implement the tracker: order, turn controls, quick damage, conditions and expiry messages in `apps/web/src/pages/tracker/`
- [ ] T089 [US4] Implement the stat block panel beside the order, adapting to 360 px, in `apps/web/src/pages/tracker/stat-block-panel.tsx`
- [ ] T090 [US4] Implement initiative entry, rolling, tie ordering, locking and beginning the first round in `apps/web/src/pages/tracker/initiative.tsx`
- [ ] T091 [P] [US4] Add tracker and stat block budget tests for laptop and phone in `tests/perf/tracker.spec.ts`

**Checkpoint**: The P1 stories run a full session on one device

---

## Phase 7: User Story 8 - Back up and move data (Priority: P2)

**Goal**: Lossless export and import between targets

**Independent Test**: Export from one target, import into an empty copy of the other, and compare

### Tests for User Story 8

- [ ] T092 [P] [US8] Write tests US8-01, 03, 04 and 05 in `tests/e2e/us8/backup.spec.ts`
- [ ] T093 [P] [US8] Write test US8-02 in both directions in `tests/e2e/us8/cross-target.spec.ts`
- [ ] T094 [P] [US8] Write round-trip property tests over every registered type in `packages/core/test/export.test.ts`

### Implementation for User Story 8

- [ ] T095 [US8] Implement export from contracts/export-format.md, excluding credentials, share state and links, in `packages/core/src/backup/export.ts`
- [ ] T096 [US8] Implement validated, migrated and atomic import with keep both, replace and skip, made as one `commit`, in `packages/core/src/backup/import.ts`
- [ ] T097 [US8] Implement export, import summary and choices in `apps/web/src/pages/backup/`
- [ ] T098 [P] [US8] Document the format for users in `docs/export-format.md`

**Checkpoint**: Data can leave and return without loss

---

## Phase 8: User Story 9 - Track the world (Priority: P2)

**Goal**: Linked locations, NPCs and organizations

**Independent Test**: Create linked records of all three types; follow, remove and restore links from each side

### Tests for User Story 9

- [ ] T099 [P] [US9] Write tests US9-01, 02, 03 and 05 in `tests/e2e/us9/links.spec.ts`
- [ ] T100 [P] [US9] Write tests US9-04 and 06 in `tests/e2e/us9/records.spec.ts`

### Implementation for User Story 9

- [ ] T101 [P] [US9] Implement location and organization schemas in `packages/core/src/schema/world.ts`, citing data-model.md `location.name`, `location.description`, `location.notes`, `location.parentId`, `organization.name`, `organization.description` and `organization.notes`
- [ ] T102 [P] [US9] Implement the link schema and uniqueness in `packages/core/src/schema/link.ts`, citing data-model.md `link.kind`, `link.aId`, `link.bId` and `link.role`
- [ ] T103 [US9] Implement linking, hiding and restoring links, and cycle refusal in `packages/core/src/world/links.ts`, with tests in `packages/core/test/links.test.ts`
- [ ] T104 [US9] Implement the shared link editor in `apps/web/src/components/link-editor.tsx`
- [ ] T105 [P] [US9] Implement location pages with nesting in `apps/web/src/pages/locations/`
- [ ] T106 [P] [US9] Implement organization pages in `apps/web/src/pages/organizations/`
- [ ] T107 [US9] Add links to the NPC page in `apps/web/src/pages/npcs/npc-links.tsx`

**Checkpoint**: World records work without combat or sync

---

## Phase 9: User Story 6 - Opt in to sync (Priority: P2)

**Goal**: Accounts, and sync that never loses an edit

**Independent Test**: Sync two devices with online, offline and conflicting edits; a signed-out device sends no DM data

### Tests for User Story 6

- [ ] T108 [P] [US6] Write tests US6-01, 03 and 13, capturing all traffic, in `tests/e2e/us6/opt-in.spec.ts`
- [ ] T109 [P] [US6] Write tests US6-02, 10, 11, 14 and 15, and undelivered email, in `tests/e2e/us6/account.spec.ts`
- [ ] T110 [P] [US6] Write tests US6-04 to 09 and 16 in `tests/e2e/us6/sync.spec.ts`
- [ ] T111 [P] [US6] Write test US6-12, service down, database down, old client and wrong clock in `tests/e2e/us6/failures.spec.ts`
- [ ] T112 [P] [US6] Write API contract tests for account and sync calls, including password rules, session expiry and access to another account's data, in `apps/service/test/account.test.ts` and `apps/service/test/sync.test.ts`
- [ ] T113 [P] [US6] Write 1,000 simulated sequences of edits, disconnections, crashes and conflicts in `packages/core/test/sync-model.test.ts`

### Implementation for User Story 6

- [ ] T114 [P] [US6] Implement strict request and response schemas from contracts/service-api.md in `packages/core/src/api/schemas.ts`
- [ ] T115 [P] [US6] Implement server operation rules (versions, conflicts, add, remove, delta) in `packages/core/src/sync/server-rules.ts`
- [ ] T116 [P] [US6] Implement device sync state and its migration in `packages/core/src/sync/client-state.ts`, citing data-model.md `outbox.deviceSeq`, `outbox.state`, `cursor`, `conflict.recordId`, `conflict.field`, `conflict.mine` and `conflict.theirs`
- [ ] T117 [US6] Implement MongoDB connection (pool of 20), collections and indexes in `apps/service/src/db/collections.ts`, citing data-model.md `accounts.email`, `accounts.status`, `accounts.ageConfirmedAt`, `accounts.bytesUsed`, `accounts.lastActivityAt`, `accounts.warnedAt`, `accounts.eraseAt`, `sessions.tokenHash`, `sessions.expiresAt`, `emailTokens.tokenHash`, `emailTokens.purpose`, `emailTokens.expiresAt`, `emailTokens.usedAt`, `devices.accountId`, `devices.deviceId`, `devices.deviceSeq`, `records.accountId`, `records.recordId`, `records.seq`, `conflicts.values`, `rateLimits.keyHash`, `rateLimits.expiresAt` and `emailQuota.day`
- [ ] T118 [P] [US6] Implement the EmailSender interface, Resend over HTTP, and daily quota reserves in `apps/service/src/email/`
- [ ] T119 [US6] Complete the server: strict validation, size limits, origins, error codes, redacted logs and readiness in `apps/service/src/server.ts`
- [ ] T120 [US6] Implement argon2id passwords (FR-055), sessions (FR-056), rate limits, and registration (age, capacity), verification, sign-in and reset in `apps/service/src/accounts/`
- [ ] T121 [US6] Implement push, pull, resolve, live hints and the 5 MB limit in `apps/service/src/sync/`
- [ ] T122 [US6] Save outbox entries in the same commit as edits, and only when sync is on, for edits and imports, in `packages/core/src/records/commands.ts`
- [ ] T123 [US6] Implement the background sync engine with wake-up, retry and resume in `apps/web/src/sync/engine.ts`
- [ ] T124 [P] [US6] Implement sign-up, sign-in, verification, reset, sign-out and sign-out everywhere in `apps/web/src/pages/account/`
- [ ] T125 [US6] Implement turning sync on and off, adding or separating existing data, usage and limit messages in `apps/web/src/pages/settings/sync.tsx`
- [ ] T126 [P] [US6] Implement the header sync state in `apps/web/src/app/sync-status.tsx`
- [ ] T127 [P] [US6] Implement the conflicts page in `apps/web/src/pages/conflicts.tsx`
- [ ] T128 [P] [US6] Write the privacy notice (FR-034, minimum age 16, Resend and its 30-day delivery records, Render and Atlas) in `apps/web/src/pages/privacy.tsx`
- [ ] T129 [P] [US6] Add the synced-device round-trip budget test in `tests/perf/sync.spec.ts`

**Checkpoint**: Sync is optional and lossless

---

## Phase 10: User Story 7 - Delete all my data (Priority: P2)

**Goal**: Delete account and synced data, device data, or both

**Independent Test**: Delete with each choice; verify the service, this device, a second device and a player link

### Tests for User Story 7

- [ ] T130 [P] [US7] Write tests US7-01, 02, 07, 08 and 09 in `tests/e2e/us7/delete.spec.ts`
- [ ] T131 [P] [US7] Write tests US7-03 to 06 in `tests/e2e/us7/account.spec.ts`; T150 adds the player link
- [ ] T132 [P] [US7] Write tests US7-10 and 11, undelivered warnings, unverified accounts (FR-057), and a scan of every collection after erasure in `apps/service/test/maintenance.test.ts` and `tests/e2e/us7/inactivity.spec.ts`

### Implementation for User Story 7

- [ ] T133 [US7] Implement deletion and cancel, enforcing data-model.md `accounts.status` and `accounts.eraseAt` by date, in `apps/service/src/accounts/deletion.ts`
- [ ] T134 [US7] Implement the idempotent maintenance job (erasure, unverified, inactivity, trash, capacity) in `apps/service/src/maintenance/`
- [ ] T135 [US7] Run maintenance at start and hourly, and add the authenticated call, in `apps/service/src/maintenance/schedule.ts`
- [ ] T136 [P] [US7] Add the daily maintenance workflow in `.github/workflows/maintenance.yml`
- [ ] T137 [US7] Implement deletion choices, backup offer, typed confirmation and cancel in `apps/web/src/pages/settings/delete-data.tsx`
- [ ] T138 [US7] Handle a deleted account on other devices in `apps/web/src/sync/account-ended.tsx`

**Checkpoint**: Nothing about a DM remains after erasure

---

## Phase 11: User Story 5 - Players control their characters (Priority: P2)

**Goal**: A private player page that receives nothing meant only for the DM

**Independent Test**: Run DM and two players together, inspect everything sent to players, and try to change another character

### Tests for User Story 5

- [ ] T139 [P] [US5] Write tests US5-01, 02, 03, 04, 10, 11, 14 and 15 with DM and players together in `tests/e2e/us5/play.spec.ts`
- [ ] T140 [P] [US5] Write tests US5-05, 06 and 16 as contracts/player-projection.md Required tests describe, with planted markers, in `tests/e2e/us5/secrets.spec.ts`
- [ ] T141 [P] [US5] Write tests US5-07, 08, 12 and 13 in `tests/e2e/us5/permissions.spec.ts`, and API tests in `apps/service/test/sharing.test.ts`
- [ ] T142 [P] [US5] Write test US5-09, simultaneous changes, one link on two devices, and all combatants hidden in `tests/e2e/us5/connection.spec.ts`
- [ ] T143 [P] [US5] Write property tests that hidden activity never changes the projection in `packages/core/test/projection.test.ts`

### Implementation for User Story 5

- [ ] T144 [P] [US5] Implement strict projection and intent schemas from contracts/player-projection.md in `packages/core/src/share/schemas.ts`
- [ ] T145 [US5] Implement projection building, public ids, labels, and current and round rules in `packages/core/src/share/project.ts`, enforcing data-model.md `combatant.revealed`, `combatant.playerLabel` and `combatant.publicId`
- [ ] T146 [US5] Add sharing collections in `apps/service/src/db/sharing.ts`, citing data-model.md `shares.campaignKey`, `shares.revision`, `shares.leaseDevice`, `shares.leaseUntil`, `playerLinks.tokenHash`, `playerLinks.revokedAt`, `intents.shareId`, `intents.clientId`, `intents.sequence` and `intents.state`
- [ ] T147 [US5] Implement shares, links, the publisher lease, intents and player connections in `apps/service/src/sharing/`
- [ ] T148 [US5] Implement publishing on content change, intent handling and chosen takeover in `apps/web/src/share/publisher.ts`
- [ ] T149 [US5] Implement sharing, link creation, replacement, revocation and ending on player pages in `apps/web/src/pages/players/sharing.tsx`
- [ ] T150 [US5] End links and erase sharing data on account deletion in `apps/service/src/accounts/deletion.ts`, and extend `tests/e2e/us7/account.spec.ts`
- [ ] T151 [US5] Implement reveal, reveal all, hide and label editing in `apps/web/src/pages/tracker/reveal.tsx`
- [ ] T152 [US5] Implement the player page as its own entry without DM code or storage access in `apps/web/src/play/`
- [ ] T153 [P] [US5] Test that the player bundle contains no DM modules and opens no DM storage in `tests/e2e/us5/bundle.spec.ts`
- [ ] T154 [P] [US5] Add player page and DM-player round-trip budget tests in `tests/perf/play.spec.ts`
- [ ] T155 [P] [US5] Add the load test of 20 sessions of one DM and six players in `tests/perf/sessions.spec.ts`

**Checkpoint**: Players take part without seeing secrets

---

## Phase 12: User Story 12 - Use either target (Priority: P2)

**Goal**: A published site and a self-updating Windows program with equal features

**Independent Test**: Follow the published instructions on a clean Windows computer; run the whole suite on each target

### Tests for User Story 12

- [ ] T156 [P] [US12] Write tests US12-01, 03 and 05 in `tests/e2e/us12/targets.spec.ts`
- [ ] T157 [P] [US12] Write tests US12-02, 06, 07, 08, 09 and 12, and data-folder failures, against the built program in `tests/e2e/us12/program.spec.ts`
- [ ] T158 [P] [US12] Write tests US12-04, 10 and 11, with tampered, older, unsigned, interrupted and unhealthy updates, using the synthetic older fixture, in `tests/e2e/us12/updates.spec.ts` and `apps/local/test/update.test.ts`

### Implementation for User Story 12

- [ ] T159 [P] [US12] Implement copying a link for another browser and the no-session page in `apps/web/src/pages/settings/local-link.tsx` and `apps/local/src/pages.ts`
- [ ] T160 [US12] Implement update checking, verification and staging from contracts/update-manifest.md in `apps/local/src/update/check.ts`
- [ ] T161 [US12] Implement installation at next start, health check and rollback with the database copy in `apps/local/src/update/install.ts`
- [ ] T162 [P] [US12] Implement the unsupported-browser message in `apps/web/index.html` and `apps/web/src/app/browser-check.ts`
- [ ] T163 [P] [US12] Implement manifest creation, signing and key rotation in `tools/release/sign.mjs`
- [ ] T164 [US12] Add the release workflow: full suite, service deployment and its `GET /ready` check before the app, Pages deployment, protected signing and release files, in `.github/workflows/release.yml`
- [ ] T165 [US12] **Maintainer** Create the signing key and protected `release` environment as `docs/release.md` describes, and commit only the public keys to `apps/local/src/update/keys.ts`

**Checkpoint**: Both targets are releasable

---

## Phase 13: User Story 10 - Run dungeons (Priority: P3)

**Goal**: Text dungeons with connected rooms and progress

**Independent Test**: Build a three-room dungeon, mark progress and start a combat from a room

### Tests for User Story 10

- [ ] T166 [P] [US10] Write tests US10-01, 02, 03, 06 and 07 in `tests/e2e/us10/rooms.spec.ts`
- [ ] T167 [P] [US10] Write tests US10-04 and 05 in `tests/e2e/us10/links.spec.ts`

### Implementation for User Story 10

- [ ] T168 [P] [US10] Implement dungeon schemas in `packages/core/src/schema/dungeon.ts`, citing data-model.md `dungeon.name`, `dungeon.description`, `dungeon.notes`, `room.dungeonId`, `room.name`, `room.description`, `room.traps`, `room.notes`, `room.state`, `room.creatures`, `room.items`, `connection.dungeonId`, `connection.roomAId`, `connection.roomBId` and `connection.label`
- [ ] T169 [US10] Implement rooms, connections, linked delete and restore, and combat creation in `packages/core/src/dungeon/commands.ts`, with tests in `packages/core/test/dungeon.test.ts`
- [ ] T170 [US10] Implement dungeon list, dungeon and room pages, location links and progress in `apps/web/src/pages/dungeons/`

**Checkpoint**: Dungeons work with combats and locations

---

## Phase 14: User Story 11 - Roll loot (Priority: P3)

**Goal**: Random loot with suggestions and a saved record

**Independent Test**: Roll a supplied and a custom table, reroll one result, save and delete it

### Tests for User Story 11

- [ ] T171 [P] [US11] Write tests US11-01, 02, 03 and 06 in `tests/e2e/us11/roll.spec.ts`
- [ ] T172 [P] [US11] Write tests US11-04, 07 and 08 in `tests/e2e/us11/tables.spec.ts`
- [ ] T173 [P] [US11] Write test US11-05, nested tables and loops in `packages/core/test/loot.test.ts` and `tests/e2e/us11/weights.spec.ts`

### Implementation for User Story 11

- [ ] T174 [P] [US11] Implement loot schemas in `packages/core/src/schema/loot.ts`, citing data-model.md `lootTable.name`, `lootTable.origin`, `lootTable.baselineId`, `lootTable.minLevel`, `lootTable.maxLevel`, `lootTable.rolls`, `lootTable.rows`, `lootRecord.lines`, `lootRecord.tableId` and `lootRecord.rolledAt`
- [ ] T175 [P] [US11] Write original supplied tables covering levels 1-20 for each ruleset in `packages/core/src/loot/supplied.ts`, with a coverage test in `packages/core/test/loot-supplied.test.ts`
- [ ] T176 [US11] Implement rolling, rerolling, problems and level suggestions in `packages/core/src/loot/roll.ts`
- [ ] T177 [US11] Implement the roller, table editor and loot record in `apps/web/src/pages/loot/`
- [ ] T178 [P] [US11] Add the loot budget test in `tests/perf/loot.spec.ts`

**Checkpoint**: All stories work

---

## Phase 15: Polish & Cross-Cutting Concerns

**Purpose**: Whole-product checks and release

- [ ] T179 Check that every list and record type meets FR-002, FR-003 and FR-004 with one table-driven test in `tests/e2e/consistency.spec.ts`
- [ ] T180 [P] Check that every acceptance scenario id in spec.md has a test on each target it applies to, as listed in `tests/e2e/applicability.json` (both unless listed), in `tools/check-scenarios.mjs`, and add it to `verify`
- [ ] T181 [P] Test hostile text in every field, import, sync and player input in `tests/e2e/hostile-input.spec.ts`
- [ ] T182 [P] Add content security policies for both targets and the service in `apps/web/index.html`, `apps/local/src/server.ts` and `apps/service/src/server.ts`
- [ ] T183 [P] Test a scripted 4-hour session without an account or network (SC-008), with time advanced, in `tests/e2e/long-session.spec.ts`
- [ ] T184 [P] Test the first-combat journey in under 5 minutes (SC-001) in `tests/e2e/first-combat.spec.ts`
- [ ] T185 [P] Scan the repository history and every build for secrets in `tools/check-secrets.mjs`, and add it to `verify`
- [ ] T186 [P] Save first-release data fixtures for future migrations in `tests/fixtures/v1/`
- [ ] T187 [P] Test that no page offers settings for choosing or configuring a database (FR-033) in `tests/e2e/settings.spec.ts`
- [ ] T188 [P] Run the primary tasks on the previous major version of each supported browser at release with `tools/previous-browsers.mjs`
- [ ] T189 [P] Write deployment, signing, rotation and recovery steps in `docs/release.md`
- [ ] T190 Extend `tools/check-deployed.mjs` with DM-player and device round trips email delivery, and 20 sessions of one DM and six players (SC-012)
- [ ] T191 Update `README.md` as FR-040, FR-048 and FR-050 require, keeping features marked planned until released
- [ ] T192 **Maintainer** Create Atlas in `eastus2` (confirm the free tier), verify the Resend domain, confirm that Render keeps logs and Resend keeps delivery records for at most 30 days, and set the host secrets as `docs/release.md` describes
- [ ] T193 **Maintainer** Run first-time tester sessions for SC-002 and record results in `specs/001-gm-toolkit-core/usability.md`
- [ ] T194 Run `verify` on both targets, `check:deployed` and every scenario in `specs/001-gm-toolkit-core/quickstart.md`; record what ran and what did not in `specs/001-gm-toolkit-core/validation.md`
- [ ] T195 Review all constitution principles for the release and record the result in `specs/001-gm-toolkit-core/validation.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup** → **Foundational** → user stories → **Polish**
- T014, T165, T192 and T193 wait on the maintainer. T014 gates T119 only if the measurement fails. None blocks other
  local building and testing.
- T189 comes before T164's first run.
- T165 and T192 follow `docs/release.md`, so T189 must be done before them.
- T150 also extends the erasure scan in `apps/service/test/maintenance.test.ts` (T132) to the sharing collections.

### User Story Dependencies

```text
Foundational ─┬─ US1 ─┬─ US2 ── US3 ── US4 ─┐
              │       ├─ US8                ├─ US5
              │       └─ US6 ── US7 ────────┘
              └─ US12 (program and updater)
US3 ── US9 ── US10        US2 + US3 ── US11
```

- **US1**: needs only Foundational. **US2** needs US1 for the campaign ruleset filter.
- **US3** needs US2, and includes NPC basics so that its test stands alone. **US4** needs US3.
- **US8** needs US1; its tests cover each type as it is registered.
- **US9** needs US3 for NPCs. **US10** needs US9 and US3. **US11** needs US2 and US3; links to rooms need US10.
- **US6** needs US1. **US7** needs US6 and the US8 export.
- **US5** needs US4 and US6; T150 needs US7.
- **US12** can start after Foundational, where the executable is built; its full-suite checks come last.

Phases follow priority. US8, US9, US6 and US7 come before US5 within P2 because US5 depends on US6, and T150 on US7.

### Within Each User Story

- Tests first, and failing; then schemas, rules, service, pages, budgets
- The story is complete when `verify` passes with no skips or retries

### Parallel Opportunities

- Setup: T002-T009 after T001
- Foundational: T012 + T013 first; then storage (T019-T026) and UI (T027-T030) can proceed separately
- After US3: US4, US9 and US11 (except room links); US6 and US8 from US1 onwards; US12 at any time
- Shared files to coordinate when branches run together: `packages/core/src/schema/registry.ts`,
  `packages/core/src/records/commands.ts`, `apps/web/src/app/`, `apps/service/src/server.ts`

---

## Parallel Examples

```text
US1:  T040 + T041 + T042; T043
US2:  T048-T050; then T054-T057; then T063-T066
US3:  T069-T071; then T072-T075; then T077-T079
US4:  T081-T084; then T085 + T086
US8:  T092-T094; T098
US9:  T099 + T100; T101 + T102; then T105 + T106
US6:  T108-T113; T114-T116 + T118; then T124 + T126-T128
US7:  T130-T132; T136
US5:  T139-T143; T144; then T153-T155
US12: T156-T158; T159 + T162 + T163
US10: T166 + T167
US11: T171-T173; T174 + T175
```

---

## Implementation Strategy

### MVP First

1. Setup and Foundational, with the Risk 1 measurement
2. User Story 1, then stop and validate on both targets

User Stories 1-4 are the first build useful at a table. The MVP is an internal checkpoint: the specification ships all
stories in one release.

### Incremental Building

Finish and verify one story at a time in phase order, or use one branch and worktree per story where the parallel list
allows. Bring the target branch into each story branch and run the full suite before merging.

### Rules That Stop Work

- A failing, flaky or skipped test blocks the merge, even if it was there before
- A missed budget is fixed, not raised
- Removing a test, loosening an assertion or relaxing a budget needs the maintainer's recorded approval
