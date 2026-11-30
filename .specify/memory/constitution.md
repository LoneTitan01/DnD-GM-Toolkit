# DnD GM Toolkit Constitution

## Core Principles

### I. Consistent UI

- Every page, including the player-facing page, MUST use one shared set of design tokens (colour,
  type, spacing) and one shared component library. Pages MUST NOT define one-off replacements for
  a component that the library already provides.
- The same action MUST have the same label, icon, relative placement and behaviour on every page.
- Loading, empty, error, confirmation and success states MUST use the shared patterns.
- A new UI pattern MUST be added to the shared library before or with its first use.

**Rationale**: A DM switches pages constantly during a session. What they learn on one page has to
work on every other.

### II. Easy to Use

- Each spec MUST name its primary user tasks and the number of steps each takes. A change MUST NOT
  add steps to an existing primary task unless its spec justifies the increase.
- During an active combat, common actions (apply damage, change a condition, advance the turn)
  MUST take no more than two interactions from the combat tracker, excluding typed values.
- The primary tasks MUST be completable without external documentation.
- User-facing messages MUST use plain language; errors MUST say what happened and what to do next.
- Forms MUST provide safe defaults and MUST keep the user's input when validation fails.

**Rationale**: The toolkit competes with running the game for the DM's attention, so every extra
step costs the whole table time.

### III. End-to-End Testing

- Every user story MUST have automated end-to-end tests covering each of its acceptance scenarios,
  including its failure paths, through the real user interface.
- End-to-end tests MUST run against a production build. Only third-party services outside the
  project's control may be replaced with test doubles.
- Journeys involving both DM and player MUST be tested with both running at once.
- Every fixed user-visible bug MUST gain an end-to-end test that fails without the fix.
- Tests MUST be independent of one another and MUST NOT read or alter a user's real data.

**Rationale**: The value is in whole journeys that cross storage, sync and two audiences. Tests of
isolated parts cannot show that those journeys work.

### IV. Full Test Pass (NON-NEGOTIABLE)

- The entire suite (lint, type checks, unit, integration and end-to-end) MUST pass before any
  change is merged or released. A partial run is not a pass.
- A pass means zero failures and zero skipped tests. Tests that apply to only some platforms MUST
  be selected by project configuration, not skipped at run time.
- A flaky test is a failing test: its cause MUST be fixed. A pass obtained only by retrying MUST
  NOT count.
- Removing a test, loosening an assertion or relaxing a budget requires the maintainer's explicit
  approval, recorded with the change.
- Failures that predate a change still block it.

**Rationale**: A suite that is allowed to be partly red stops being evidence of anything.

### V. DM Secrets Stay Secret (NON-NEGOTIABLE)

- DM-only data MUST NOT reach a player's device in any form, including payloads, caches, logs,
  identifiers and error messages. Hiding data in the UI does not satisfy this rule.
- Data sent to players MUST be built from an explicit allowlist. New fields are DM-only by default.
- A player MUST be able to change only their own character, with the permission enforced outside
  the player's client.
- Every feature that sends data to players MUST have automated tests that inspect the transmitted
  data, not only the rendered page.

**Rationale**: A single leaked stat block, location or initiative entry spoils the campaign, and
players can open developer tools.

### VI. Data Safety and Ownership

- A confirmed save MUST survive a reload, a browser or app crash, and a restart.
- Failed saves MUST be reported to the user and MUST NOT be presented as successful.
- Destructive actions MUST be undoable or recoverable; bulk or permanent deletion MUST also be
  confirmed.
- DMs MUST be able to export all of their data in a documented format and import it again without
  loss.
- Stored data MUST carry a schema version. Every schema change MUST ship with a migration tested
  from each previously released version, and a failed migration MUST leave the original data intact.

**Rationale**: A campaign can represent years of work, and it belongs to the DM.

### VII. Local-First with Sync

- Once loaded, every DM feature except syncing and communicating with players MUST work with no
  network connection.
- Edits MUST be stored on the device first. Sync MUST run in the background, MUST NOT block the
  interface, and MUST resume automatically when the connection returns.
- Sync MUST NOT silently discard an edit. Conflicts MUST be merged without loss or shown to the DM
  with both versions kept.
- The current sync state (synced, pending, offline or failed) MUST be visible to the DM.
- Sync MUST behave the same with the default database and with one the DM supplies.

**Rationale**: Games are played in basements, shops and conventions, where the network is
unreliable and a session cannot stop for it.

### VIII. Secure and Licensed

- Secrets and database credentials MUST NOT appear in the repository, its history, logs, exports
  or any published build. All code served by GitHub Pages MUST be treated as public.
- Connection details a DM supplies MUST stay on that DM's devices and MUST NOT be sent to any
  service other than the database they identify.
- All input from users, players, imports and sync MUST be validated and safely rendered.
- Shipped game content MUST be openly licensed (for example, the SRD) with its required
  attribution. All other content MUST be supplied by the user and MUST NOT be redistributed by
  the project.
- Dependencies with known high or critical vulnerabilities MUST NOT be released.

**Rationale**: The published site is readable by anyone, and game rules text is not free to ship
merely because it is easy to find.

### IX. Accessibility

- Every page MUST meet WCAG 2.2 level AA.
- Every function MUST be operable by keyboard alone, with visible focus and a logical focus order.
- Meaning MUST NOT be carried by colour alone.
- Every page MUST pass automated accessibility checks in the end-to-end suite. Keyboard operation
  of each primary task MUST be covered by an end-to-end test.

**Rationale**: Everyone at the table needs to take part, often on a small screen in poor light.

### X. Fast at the Table

- Combat tracker and player page interactions MUST show their result on the acting device within
  100 ms at the 95th percentile.
- Each spec with an in-session action MUST set a measurable time budget for it, stating the
  device profile and data volume.
- Budgets MUST be enforced by automated tests in conditions where the suite's own load does not
  distort the measurement.
- A missed budget MUST be fixed in the product or the measurement. It MUST NOT be raised to make
  a test pass.

**Rationale**: A tool that is slower than paper will be put away mid-combat.

### XI. One App, Two Targets

- The GitHub Pages site and the local web app MUST be built from one codebase and offer the same
  features.
- Any unavoidable difference MUST be documented in the spec and README, isolated behind a shared
  interface, and tested on each target.
- Data exported from either target MUST import into the other.
- The end-to-end suite MUST run against both targets.

**Rationale**: DMs choose by convenience. Neither choice may become second class or strand data.

## Product and Platform Constraints

- Both the GitHub Pages site and the local web app run in a browser. GitHub Pages serves static
  files only, so no feature may assume server code on that host.
- The plan for a feature that needs a shared service (such as sync or the player-facing page) MUST
  state where the service runs, how clients authenticate, and how both targets reach it.
- Data is either global to the DM (bestiary, spells, conditions, items) or owned by one campaign
  (players, combats, dungeons, loot, locations, NPCs, organizations). Each spec MUST state the
  scope of any data it adds.
- Each plan MUST list the supported browsers and viewport sizes. The player-facing page MUST
  support phone-sized viewports.
- The README MUST describe features as planned until they are available to users.

## Development Workflow and Quality Gates

1. **Specify**: Every feature starts with a spec containing testable acceptance scenarios, the data
   players can see, and any budgets required by Principle X.
2. **Plan**: The plan MUST include a Constitution Check covering every principle. Work MUST NOT
   proceed past planning with an unresolved violation.
3. **Implement**: Tests MUST be delivered in the same change as the behaviour they verify.
4. **Review**: Reviewers MUST check the change against this constitution, including the UI
   consistency and usability rules that automation cannot fully verify.
5. **Merge**: The full suite MUST pass on the exact content to be merged, including the current
   target branch.
6. **Release**: The full suite MUST pass on the release build of each target, and the README and
   user-facing instructions MUST match the release.

Anyone reporting test results MUST state what was run and what was not.

## Governance

- This constitution supersedes other project practices. Where a spec, plan or task conflicts with
  it, the constitution prevails.
- **Amendments** MUST be proposed as a documented change giving the reason, the effect on existing
  work, and a migration plan where existing work would no longer comply. The maintainer MUST
  approve an amendment before it takes effect.
- **Versioning** follows semantic versioning: MAJOR for removing or incompatibly redefining a
  principle or governance rule, MINOR for adding or materially expanding one, and PATCH for
  clarifications that do not change meaning.
- **Compliance** MUST be verified in every plan and every review. Each release MUST include a
  review of all principles.
- **Exceptions** require the maintainer's written approval, a stated scope, and an expiry date or
  removal condition, recorded in the plan. NON-NEGOTIABLE principles permit no exceptions and can
  be changed only by amendment.

**Version**: 1.0.0 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-11-29
