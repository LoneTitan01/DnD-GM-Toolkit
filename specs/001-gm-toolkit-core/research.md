# Research: GM Toolkit Core

**Date**: 2026-11-29 | **Plan**: [plan.md](plan.md)

Facts marked **unverified** could not be confirmed from an official source and have a check in the plan's risks.

## R1. Game content and difficulty rules

- **Decision**: Extract both baselines from the official PDFs into reviewed JSON committed to the repository. Ship
  difficulty ratings for 2024 only.
- **Rationale**: The text of both PDFs was extracted and searched, ignoring spacing.
  - SRD 5.2.1 has "Combat Encounters" (pp. 202-203) with the table "XP Budget per Character" for levels 1-20.
  - SRD 5.1 has no XP budget, threshold, encounter difficulty or encounter multiplier rules. 2014-only campaigns
    therefore show that no rating is available (FR-052). Campaigns using both use the 2024 rules.
  - No treasure-hoard roll tables were found in either, so supplied loot tables are original (FR-044).
- **Rating rule**: budgets are the sum, over player characters in the combat, of the table value at each character's
  level. Opponent XP up to the low, moderate or high budget is rated Low, Moderate or High; more is "Above high". The
  SRD multiplies one party level by the party's size; summing per character gives the same result when levels match.
- **Required attribution** (shown on the About page and in the README, exactly as each document gives it):
  - 5.1: "This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast
    LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the
    Creative Commons Attribution 4.0 International License available at
    https://creativecommons.org/licenses/by/4.0/legalcode."
  - 5.2.1: "This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast
    LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution
    4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode."
  - Both ask for no other attribution to Wizards. "Compatible with fifth edition" is allowed.
- **Alternatives considered**: Community JSON datasets as the source (they mix in other licences and corrections; used
  for cross-checking only, and not shipped). Extracting at build time (PDF tooling would become part of every build).

## R2. Service host

- **Decision**: One Docker container on Render's free web service, Virginia region, kept portable. Confirmed by the
  maintainer on 2026-11-29.
- **Rationale**: Render's free instances cannot run up a bill without a payment method; they get 750 hours a month,
  enough for one always-on service; WebSocket traffic counts as activity; and Virginia is close to Atlas `eastus2`.
- **Limits that shape the design** ([Render](https://render.com/docs/free)):
  - It spins down after 15 minutes without traffic and takes "about one minute" to start. The spec's budget is 60 s at
    the 95th percentile, so this is **Risk 1**. The app sends a wake-up request as soon as a signed-in DM or a player
    opens it, and stays usable meanwhile.
  - SMTP ports are blocked, so email uses an HTTP API.
  - It may restart at any time and has no persistent disk, so all state is in the database and clients reconnect.
  - Hobby workspaces include 5 GB of outbound bandwidth a month. All static content is on GitHub Pages, so the service
    sends only data.
- **Alternatives considered**:

| Host | Why not |
| --- | --- |
| Azure Container Apps | Same region as Atlas, and free for roughly 200 active hours a month at 0.25 vCPU and 0.5 GiB, but needs a payment card and bills beyond that. Its HTTP scaling has a known mismatch with long WebSockets (**unverified**). **First fallback** if Risk 1 fails. |
| Azure App Service F1 | 5 WebSockets and 60 CPU minutes a day; not supported for production. Cannot meet SC-012. |
| Fly.io, Railway | No permanent free tier sufficient for this (third-party sources). |
| Serverless functions | No long-lived connections. |

## R3. Database

- **Decision**: MongoDB Atlas free cluster, Azure `eastus2` (Virginia), official Node driver, used only by the service.
- **Facts** ([Atlas limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)): 0.5 GB including
  indexes; 500 connections; 100 operations a second; 10 GB in and out per rolling 7 days; MongoDB 8.0; pauses after 30
  days with no connections.
- **Consequences**: connection pool of at most 20; batched writes; share state cached in memory but written before it is
  acknowledged; a daily maintenance call also prevents pausing.
- `eastus2` is in Atlas's Azure table as "Virginia, USA". Whether it offers the **free** tier is **unverified**, because
  the page's support column did not render. Confirm it when creating the cluster. Nothing in the code depends on region.
- **Network access**: Render's free outbound addresses are shared, so access relies on TLS, a generated password and a
  database user limited to one database, with the Render outbound ranges allowlisted.

## R4. Email

- **Decision**: Resend through its HTTP API, behind an `EmailSender` interface. Confirmed by the maintainer on 2026-11-29.
  It needs a domain the maintainer owns (estimated at US$10-15 a year).
- **Why email at all**: verification, password reset and the inactivity warnings (FR-026, FR-049).

| Provider | Free allowance | Own domain | Verdict |
| --- | --- | --- | --- |
| [Resend](https://resend.com/pricing) | 3,000 a month, 100 a day | Required | **Recommended**: simple HTTP API, 30-day retention, enough for the account limit |
| [SMTP2GO](https://www.smtp2go.com/pricing/) | 1,000 a month; no card | Account signup refuses public email domains | Good second choice |
| [Azure Communication Services](https://learn.microsoft.com/azure/communication-services/concepts/email/email-overview) | None found; illustrative US$0.00025 each | **Not required** (Azure subdomain) | Choose this to avoid a domain. Limited to 5 a minute and 10 an hour, and needs an Azure subscription |
| [MailerSend](https://www.mailersend.com/pricing) | 500 a month | Unverified | Card required; 1-day retention |
| [Postmark](https://postmarkapp.com/pricing) | 100 a month | Unverified | Too small |
| Brevo | 300 a day (third-party sources) | Unverified | Official pages could not be read |

- **Quota handling**: a daily counter reserves 30 of 100 messages for resets and warnings. When registration's share is
  used, sign-up says to try again tomorrow. Warnings retry daily; an account is never erased without both accepted.

## R5. Reaching players and the default database from both targets

- **Decision**: Static app on GitHub Pages; the service is the only component that talks to MongoDB. Both targets call
  the same HTTPS/WebSocket service. Player links always point to the published site, with the token in the URL fragment
  so that it reaches no server log.
- **Rationale**: Browsers cannot speak the MongoDB protocol, and credentials may not be in the page (Principle VIII).
- **Authentication**: opaque 256-bit session tokens in the `Authorization` header, stored hashed on the server. Cookies
  would be third-party on both targets. Player tokens are opaque, 256-bit, hashed and scoped to one character.

## R6. Client storage

- **Decision**: one `StorageAdapter` interface with two implementations: IndexedDB (published site) and the local
  program's HTTP API over SQLite (`node:sqlite`, WAL, `synchronous=FULL`).
- **Rationale**: FR-050 requires different locations, and Principle XI requires them to be isolated behind one interface.
  SQLite gives atomic commits across crashes and power loss.
- IndexedDB transactions use `durability: "strict"`, the app requests persistent storage, and it warns if refused.
- **Alternatives considered**: JSON files (no atomic multi-record commits); Electron (does not use the DM's browser).

## R7. Sync

- **Decision**: field-level operations with server-assigned versions. Each edit names the field version it was based on.
  The server accepts it, or records a conflict holding both values. Lists of links and conditions use add and remove
  operations; hit points use deltas.
- **Rationale**: FR-029 needs both values kept for the DM; versions come from the server, so device clocks do not matter.
  Operations are numbered per device, so resending is harmless.
- **Alternatives considered**: CRDT libraries such as Yjs resolve same-field edits automatically, which FR-029 forbids;
  whole-record last-write-wins loses edits.

## R8. Keeping DM secrets

- **Decision**: the DM's device builds a player projection from a strict allowlist schema and sends only that. The
  service validates it against the same strict schema and never derives player data from synced DM data.
- **Details**: hidden combatants are absent, not flagged. Identifiers are random and made on reveal. Places are ranks
  among revealed combatants. An update is sent only if the projection's content changed, so hidden activity causes no
  traffic.
- **Alternative considered**: filtering on the service (puts DM data one mistake away from players).

## R9. Windows program

- **Decision**: a Node 24 single executable that serves the app on `127.0.0.1` and opens the default browser. Data goes in
  `%LOCALAPPDATA%\GM Toolkit\data`.
- **Protection**: loopback binding; `Host` and `Origin` checks; a session cookie (`HttpOnly`, `SameSite=Strict`) obtained
  with a one-time code in the opening URL. Another browser gets in by a "Copy link for another browser" action.
- **Updates**: the running program downloads a release and checks an Ed25519-signed manifest, SHA-256 and a higher
  version. At the next start it backs up the database, swaps the executable and health-checks the new one. On failure it
  restores the previous executable and database.
- **Signing key**: in a protected GitHub Actions environment that needs the maintainer's approval. Two public keys are
  embedded so that the key can be rotated. This is separate from Windows code signing, so SmartScreen may warn (FR-048).
- Node 24 provides `node:sqlite`, Ed25519, `node:sea` and `crypto.argon2`; each was confirmed on 24.22.3. Node on Windows
  must be 24.16 or later, from earlier experience of silent TCP crashes in older releases.
- **Alternatives considered**: Electron or Tauri (own window, not the browser); a small launcher with separate bundles
  (the bundled runtime could not be updated with the app).

## R10. Front end

- **Decision**: TypeScript 6.0, React 19, Vite 8, hash routing, React Aria Components with the project's own styling, and
  Zod schemas shared by all packages.
- **Rationale**: React Aria supplies accessible behaviour (Principle IX) without imposing a look; hash routes need no
  server rewrites on Pages. TypeScript is held at 6.0 because `typescript-eslint` 8.74 supports versions below 6.1.
- A service worker precaches the app and baseline for offline use.
- Search uses an in-memory index built when a collection first opens; long lists are virtualized.

## R11. Accounts and abuse

- **Decision**: `crypto.argon2` (argon2id, 19 MiB, 2 passes), at most two hashes at once; passwords of 12 or more
  characters, checked against a common-password list; rate limits by account and address, stored in the database.
- Registration requires confirming "I am 16 or older". No birth date is collected. Unverified accounts are removed after
  7 days.
- Registration and reset give the same response whether or not the address is known.

## R12. Maintenance and observability

- **Decision**: one idempotent maintenance job (erasure, inactivity, trash, capacity) runs at service start, hourly while
  awake, and daily through a scheduled GitHub Actions call with a secret. A failed run emails the maintainer through
  GitHub. Structured logs hold request id, route, status and duration only. Render keeps logs 7 days on its base plan.
- Scheduled workflows stop after 60 days without repository activity, so release instructions include re-enabling them.

## R13. Testing

- **Decision**: Vitest 5, fast-check for sync and crash sequences, a real MongoDB 8 replica set through
  `mongodb-memory-server`, Playwright 1.65 with axe. Only email is replaced with a double.
- Playwright projects: `pages` on Chromium, Firefox and WebKit; `local` on Chromium and Firefox, against the built
  program on Windows. `retries: 0`; a check fails on any skip. Platform differences use tags and `grepInvert`.
- Two passes: everything except `@perf` in parallel, then `@perf` alone with one worker.
- WebKit on Playwright stands in for Safari. SC-002 needs people and is a release activity.
