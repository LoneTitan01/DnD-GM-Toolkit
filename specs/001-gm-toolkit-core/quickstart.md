# Quickstart: Validating GM Toolkit Core

The commands are the ones implementation must provide. Nothing is built yet.

## Prerequisites

- Node 24.16 or later, with Corepack (`corepack pnpm ...` if `pnpm` is not on PATH)
- Windows 10 or 11 for the local program; any system for everything else
- No Atlas or email account: tests start a temporary MongoDB and a fake email sender

## Set up and check

| Command | Expected |
| --- | --- |
| `corepack pnpm install` | Finishes without errors |
| `corepack pnpm exec playwright install` | Browsers installed |
| `corepack pnpm verify` | Lint, types, unit, integration and end-to-end all pass; zero skipped; zero retries |
| `corepack pnpm srd:check` | Every inventoried entry is present and valid for both SRDs |
| `corepack pnpm test:e2e` | Runs the parallel pass, then `@perf` alone |
| `corepack pnpm test:e2e --project=local` | Runs against the built program, using a temporary data folder |

Tests set `GMTK_DATA_DIR`; they must never touch `%LOCALAPPDATA%\GM Toolkit`.

## Run by hand

- `corepack pnpm dev`: app, service, temporary database and an email inbox page.
- `corepack pnpm build:local`: builds `GM-Toolkit.exe`.

## Validation scenarios

| # | Do | Expect | Stories |
| --- | --- | --- | --- |
| 1 | Create a campaign, go offline, reload | Campaign still there; everything but sync and sharing works | 1 |
| 2 | Edit a baseline creature, then revert it | Marked customized, then original | 2 |
| 3 | Add four level 3 players and three creatures in a 2024 campaign | Difficulty shown; a 2014 campaign says why it is not | 3 |
| 4 | Start, damage, add a condition, advance, kill the browser, reopen, undo | Same turn and values; undo works | 4 |
| 5 | Share; open two player links; add and act with a hidden creature | Players see nothing and receive no message | 5 |
| 6 | Edit one field on two devices offline, reconnect | Both values offered | 6 |
| 7 | Delete the account, cancel, delete again, advance 7 days, run maintenance | Restored; then no rows remain | 7 |
| 8 | Export from one target, import to the other | Identical data and links | 8 |
| 9 | Link an NPC to two locations, delete and restore one | Links disappear and return | 9 |
| 10 | Create a combat from a dungeon room | Prepared combat contains its creatures | 10 |
| 11 | Open loot with level 5 players | Level 5 tables suggested; roll saves | 11 |
| 12 | Start the program twice; open its link in a second browser; offer a tampered update | One program; same data; update refused | 12 |

Details: [data model](data-model.md), [player projection](contracts/player-projection.md),
[service API](contracts/service-api.md), [storage](contracts/storage-adapter.md),
[export](contracts/export-format.md), [updates](contracts/update-manifest.md), [UI](contracts/ui.md).

## Deployment, done by the maintainer

Enter secrets only in the provider's own settings.

1. Atlas: create a free cluster on Azure, `eastus2`, and confirm that the free tier is offered there. Create a user limited
   to one database.
2. Domain and Resend: verify the domain; create a sending key.
3. Render: create a free web service in Virginia from the repository's Dockerfile; set the variables in the
   [service API](contracts/service-api.md).
4. GitHub: enable Pages; add `MAINTENANCE_KEY` for the daily workflow; create a protected `release` environment holding
   the update signing key.
5. Run `corepack pnpm check:deployed` (20 cold starts, round trips between a test DM and player, 20 shared sessions, email
   delivery). It must meet the budgets before release.
