# Feature Specification: GM Toolkit Core

**Feature Branch**: `001-gm-toolkit-core`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Everything in the README. We'll implement all features at once. DM has CRUD permissions starting from a baseline of DnD 5 and 5.5 (2014 and 2024) creatures, spells, conditions, and items that are available from open sources. For synchronization, ask me for the information you will need on my mongo database. The MongoDB settings should be blank when set to default."

## Clarifications

### Session 2026-11-29

- Q: Where does the default database live? → A: MongoDB Atlas, free tier.
- Q: Where can the service between browsers and the database run? → A: A free cloud host.
- Q: Who may store data in the default database? → A: Any DM who signs up.
- Q: How should a DM's own database work? → A: The option is removed. Sync is an opt-in program
  that requires signing in, and DMs must be able to delete all of their data.
- Q: Which openly licensed game content should the toolkit ship? → A: The official SRDs only: SRD 5.1 (2014) and
  SRD 5.2.1 (2024).
- Q: How should DMs sign in to use sync and share campaigns? → A: Email address and password.
- Q: Should players be able to use their pages over the local network when there is no internet connection? → A: No.
  Player pages need the internet; the DM keeps running combat offline, and the pages catch up on reconnection.
- Q: How should a DM install and start the local web app? → A: A downloadable program for Windows only, which starts
  the app and opens it in the browser. Other systems use the published site.
- Q: What should a dungeon contain beyond text descriptions of connected rooms? → A: Text only: rooms, exits, contents
  and progress.
- Q: When a combat ends, should a player character's hit points and conditions carry over to the next combat? → A:
  Player characters record only name, initiative bonus, level and optionally passive perception, none of which changes
  mid-combat. Initiative rolls (the total of the d20 and the bonus) persist per combat.
- Q: What should happen to sync accounts that nobody has used for a long time? → A: Delete after 12 months without a
  sign-in or sync, with email warnings 30 and 7 days before. Data on devices is kept.
- Q: On Windows, where should the local web app keep the DM's campaigns? → A: In a folder on the computer, managed by
  the program.
- Q: How should the Windows program get new versions? → A: Automatically: it downloads new versions and installs them
  the next time it starts.
- Q: What should the toolkit use a player character's level for? → A: Rating combat difficulty, using the campaign's
  ruleset where its SRD provides the rules, and suggesting a loot table suited to the party's level.

The own-database answer replaces two earlier statements: the README's "option in settings to point to your
own" database, and "MongoDB settings should be blank when set to default" in the input. There are no
database settings in this feature.

## User Scenarios & Testing *(mandatory)*

All stories ship in one release. Priorities give the order of importance and of building, not
separate releases.

### User Story 1 - Create and keep campaigns (Priority: P1)

A DM opens the toolkit, creates a campaign and starts working without an account. Everything they
save is still there next time, with or without a network connection.

**Why this priority**: Every per-campaign feature needs a campaign and storage that can be trusted.

**Independent Test**: Create, rename, switch, delete and restore campaigns; reload, restart and go
offline between steps.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the DM creates a campaign with a name and a ruleset (2014, 2024
   or both), **Then** it opens without asking them to sign in.
2. **Given** saved changes, **When** the page reloads, the browser crashes or the computer restarts,
   **Then** all confirmed saves are present.
3. **Given** the app has loaded once, **When** the network is unavailable, **Then** the app opens and
   every DM feature except sync and player communication works.
4. **Given** two campaigns, **When** the DM switches between them, **Then** only the selected
   campaign's data is shown on per-campaign pages.
5. **Given** a campaign, **When** the DM deletes it and confirms, **Then** it can be restored from the
   trash for 30 days with its contents and links.
6. **Given** the device cannot store a change, **When** the DM saves, **Then** the app says the save
   failed and what to do, and keeps the entered values.
7. **Given** an empty campaign name, **When** the DM saves, **Then** the app identifies the problem and
   keeps the other entered values.

---

### User Story 2 - Use and customize the reference library (Priority: P1)

A DM browses open-licensed 2014 and 2024 creatures, spells, conditions and items, and creates, edits,
copies and deletes entries to suit their games.

**Why this priority**: Stat blocks, conditions and items feed combat, loot and the player page.

**Independent Test**: In each of the four collections, find a baseline entry from each ruleset; create,
edit, copy, delete and restore entries.

**Acceptance Scenarios**:

1. **Given** a new installation, **When** the DM opens any of the four collections, **Then** the
   baseline entries for both rulesets are present and each shows its ruleset and source.
2. **Given** a collection, **When** the DM searches by name or filters by ruleset, source and the
   collection's main attributes, **Then** only matching entries are shown.
3. **Given** valid details, **When** the DM creates an entry, **Then** it appears in the collection and
   is available in every campaign.
4. **Given** a baseline entry, **When** the DM edits it, **Then** the edited version is used, it is
   marked as customized, and the original can be restored.
5. **Given** any entry, **When** the DM copies it, **Then** an independent entry is created.
6. **Given** a baseline or custom entry, **When** the DM deletes it, **Then** it leaves the list and can
   be undone or restored from the trash.
7. **Given** a customized or deleted baseline entry, **When** a later version of the app updates the
   baseline, **Then** the DM's customization or deletion is kept.
8. **Given** a campaign limited to one ruleset, **When** the DM picks a reference entry there, **Then**
   that ruleset is filtered by default and the filter can be changed.
9. **Given** invalid details, **When** the DM saves, **Then** the invalid fields are identified and all
   entered values are kept.

---

### User Story 3 - Prepare players and combats (Priority: P1)

A DM records the campaign's players and prepares combats using bestiary creatures, NPCs and players.

**Why this priority**: The combat tracker needs combatants.

**Independent Test**: Create players and a combat containing players, NPCs and several copies of one
creature, then edit, copy, delete and restore the combat.

**Acceptance Scenarios**:

1. **Given** a campaign, **When** the DM adds a player with a name, initiative bonus and level, **Then** the
   character is listed and can be added to combats; passive perception can be left empty.
2. **Given** a combat, **When** the DM adds a quantity of one creature, **Then** that many individually
   tracked, distinguishable combatants are added.
3. **Given** a prepared combat, **When** its source creature is edited or deleted, **Then** the
   combatants keep the stat block they were added with, and the DM can choose to refresh it.
4. **Given** a list of combats, **When** the DM views it, **Then** each shows whether it is prepared,
   active, paused or finished.
5. **Given** a player or combat, **When** the DM edits, copies (combats), deletes or restores it,
   **Then** the list reflects the change.
6. **Given** a quantity that is not a whole number from 1 to 50, **When** the DM adds creatures,
   **Then** nothing is added and the limit is explained.
7. **Given** a prepared combat with players and opponents in a ruleset that has difficulty rules, **When** the DM views
   it, **Then** its difficulty is shown, and changes when combatants, levels or ally marks change.
8. **Given** a combat that cannot be rated (no players, no opponents, an opponent without a known XP value, or no
   difficulty rules in the ruleset), **When** the DM views it, **Then** the reason is shown instead of a rating.

---

### User Story 4 - Run a combat (Priority: P1)

A DM runs the campaign's active combat: initiative, turns and rounds, damage, conditions and stat
blocks in one place.

**Why this priority**: This is the toolkit's main use during a session.

**Independent Test**: Run a prepared combat from initiative to finish, offline, including undo and a
reload in the middle.

**Acceptance Scenarios**:

1. **Given** a prepared combat, **When** the DM starts it, **Then** it becomes the campaign's only active
   combat and collects initiative; if another is active the DM must first pause or finish that one.
2. **Given** combatants, **When** initiative is entered or rolled, **Then** they are ordered highest
   first, and the DM can reorder ties.
3. **Given** an active combat, **When** the DM advances the turn past the last combatant, **Then** the
   next round starts with the first combatant.
4. **Given** a creature or NPC combatant, **When** the DM applies damage, healing or temporary hit points, **Then**
   temporary hit points absorb damage first and current hit points stay between 0 and the maximum.
5. **Given** a combatant, **When** the DM adds a condition with an optional duration, **Then** it is shown
   on the combatant, and at the end of its duration the DM is told that it expired.
6. **Given** a creature or NPC combatant, **When** the DM selects it, **Then** its stat block is shown
   beside the turn order without leaving the tracker.
7. **Given** any change in the tracker, **When** the DM undoes it, **Then** the previous state returns;
   at least the last 50 changes can be undone.
8. **Given** an active combat, **When** the page reloads or crashes, **Then** it resumes at the same round,
   turn and values.
9. **Given** an active combat, **When** the DM adds or removes a combatant, **Then** the current turn is
   kept, or moves to the next combatant if the current one was removed.
10. **Given** an invalid amount, **When** the DM applies it, **Then** nothing changes and the valid range
    is explained.
11. **Given** a player combatant, **When** its initiative is rolled, **Then** the total of a d20 and the
    character's initiative bonus is recorded for that combat.
12. **Given** a paused combat, **When** it is resumed, **Then** every combatant's initiative total and conditions
    are as they were; a player character added to another combat starts there with neither.
13. **Given** an active combat collecting initiative, **When** the DM begins the first round, **Then** the combatant
    with the highest total takes the first turn, and combatants without a total are last.
14. **Given** an NPC without a stat block, **When** the DM adds it to a combat, **Then** the DM enters its hit points,
    armor class and initiative bonus, and the tracker uses them.

---

### User Story 5 - Players control their characters (Priority: P2)

A player opens a private link on their phone, sets initiative, tracks their own conditions, and
sees whose turn it is and who is next. They receive nothing meant only for the DM.

**Why this priority**: It saves the DM work at the table but relies on Stories 3 and 4.

**Independent Test**: Run DM and two players together, inspect everything sent to the players, and
attempt to change another character.

**Acceptance Scenarios**:

1. **Given** a signed-in DM, **When** they share a campaign and create a link for a character, **Then** the
   player opens that character's page without an account.
2. **Given** a combat collecting initiative, **When** a player sets theirs, **Then** it appears in the DM's
   tracker.
3. **Given** a connected player, **When** they change their own conditions in the active combat, **Then** the DM
   sees it; when the DM changes them, the player sees it.
4. **Given** an active combat, **When** the turn advances, **Then** players see the current and next
   combatants among those revealed to them.
5. **Given** a hidden combatant, **When** it is added, acts, takes damage or is removed, **Then** nothing
   sent to any player changes as a result, except as scenario 16 states.
6. **Given** a revealed creature, **When** players see it, **Then** they receive only its player-facing
   label and place in the order, never its real name, hit points, initiative value, conditions or
   stat block.
7. **Given** a player, **When** a request to change another character, the turn or anything else is made
   from their device, **Then** it is refused and nothing changes.
8. **Given** a link, **When** the DM revokes or replaces it, **Then** the old link stops working at once
   and shows no campaign data.
9. **Given** a lost connection, **When** a player makes a change, **Then** it is shown as pending and sent
   on reconnection; the DM's tracker keeps working throughout.
10. **Given** no active combat, **When** a player opens their link, **Then** they see their character's name and a
    message that no combat is running.
11. **Given** initiative is locked, **When** a player tries to change it, **Then** they are told that only
    the DM can change it now.
12. **Given** an invalid or unknown link, **When** it is opened, **Then** the page explains that it does not
    work without saying whether the campaign exists.
13. **Given** a shared campaign, **When** the DM ends sharing, **Then** every link stops working at once and no data
    for that campaign's players remains on the service.
14. **Given** hidden combatants, **When** the DM reveals all, **Then** every one is shown to players; **When** the DM
    hides one again, **Then** it disappears from players' pages and gets a new identity if revealed later.
15. **Given** a campaign shared from one device, **When** the DM opens it on another, **Then** only the first sends
    updates to players until the DM chooses to take over on the second.
16. **Given** a hidden combatant whose turn it is, **When** the DM removes it, **Then** players see the same turn change
    as if the DM had advanced the turn, and nothing else.

---

### User Story 6 - Opt in to sync (Priority: P2)

A DM who wants the same data on several devices creates an account, signs in and turns on sync. A DM
who does not never has to.

**Why this priority**: The toolkit is useful on one device without it.

**Independent Test**: Sync two devices with online, offline and conflicting edits, and confirm that a
signed-out device sends no DM data.

**Acceptance Scenarios**:

1. **Given** a DM who has not opted in, **When** they use any feature, **Then** none of their data leaves
   the device and sign-in is never required for it.
2. **Given** the sign-up page, **When** the DM registers and verifies their email address, **Then** they
   can sign in; they have seen the privacy notice and confirmed that they are at least 16 first.
3. **Given** a signed-in DM, **When** sync has not been turned on, **Then** their data is still not
   synced.
4. **Given** sync is on for two devices, **When** a change is made on one, **Then** it appears on the other.
5. **Given** changes made offline, **When** the connection returns, **Then** they sync without any action.
6. **Given** different fields of one record edited on two devices, **When** they sync, **Then** both edits
   are kept.
7. **Given** the same field edited differently on two devices, **When** they sync, **Then** both versions
   are kept and the DM chooses.
8. **Given** a device with existing data, **When** the DM signs in on it, **Then** they choose whether to add
   that data to the account or keep it separate, and nothing is overwritten.
9. **Given** any page, **When** sync is on, **Then** its state is shown as synced, pending, offline or failed,
   with a reason and next step on failure.
10. **Given** a forgotten password, **When** the DM requests a reset, **Then** they can set a new one by
    email, and the response does not reveal whether the address is registered.
11. **Given** repeated failed sign-ins, **When** the limit is reached, **Then** further attempts are delayed.
12. **Given** the account storage limit is reached, **When** the DM makes a change, **Then** it is saved on the
    device, and sync shows what exceeded the limit and how to fix it.
13. **Given** sync is on, **When** the DM turns it off or signs out, **Then** the device's data stays unless
    they choose to remove it.
14. **Given** registration is closed for capacity, **When** someone tries to sign up, **Then** they are told
    and can keep using the toolkit without an account.
15. **Given** the sign-up page, **When** the DM has not confirmed that they are at least 16, **Then** no account is
    created and the reason is shown.
16. **Given** sync is on, **When** the DM imports data, **Then** the import reaches their other devices as ordinary
    edits, and differing edits made elsewhere are kept as conflicts.

---

### User Story 7 - Delete all my data (Priority: P2)

A DM deletes everything the toolkit holds about them, from the service, the device or both.

**Why this priority**: Open registration makes this an obligation.

**Independent Test**: Delete with each choice, then verify on the service, the original device, a second
device and a player link.

**Acceptance Scenarios**:

1. **Given** settings, **When** the DM chooses to delete their data, **Then** they can select account and
   synced data, this device's data, or both, and are told exactly what will be removed.
2. **Given** the confirmation, **When** it is shown, **Then** it offers a backup and requires a typed
   confirmation; account deletion also requires signing in again.
3. **Given** account deletion is confirmed, **When** it takes effect, **Then** sync and player links stop at
   once and the DM is told the date of permanent erasure, 7 days later.
4. **Given** the 7 days have not passed, **When** the DM signs in and cancels, **Then** the account and all
   synced data return.
5. **Given** 7 days have passed, **When** erasure completes, **Then** no account, synced or player-shared data
   for that DM remains on the service.
6. **Given** a second device, **When** it next connects, **Then** it is signed out, uploads nothing and lets
   the DM keep or delete its local data.
7. **Given** the DM deletes this device's data, **When** the app reopens, **Then** it is in its first-visit
   state.
8. **Given** the service cannot be reached, **When** the DM confirms account deletion, **Then** they are told
   that it has not happened and their data is unchanged.
9. **Given** a DM without an account, **When** they open the same setting, **Then** they can delete this
   device's data.
10. **Given** an account unused for 12 months whose DM was sent both warnings, **When** the date in them is reached,
    **Then** the account and its data on the service are erased, and data on devices is kept.
11. **Given** a warned account, **When** the DM signs in, syncs or shares before that date, **Then** the deletion is
    cancelled and the 12 months start again.

---

### User Story 8 - Back up and move data (Priority: P2)

A DM exports all of their data to a file and imports it on either target.

**Why this priority**: It protects DMs who do not sync and lets them leave.

**Independent Test**: Export from one target, import into an empty copy of the other, and compare.

**Acceptance Scenarios**:

1. **Given** data, **When** the DM exports everything or one campaign, **Then** they receive one file in a
   documented format that contains no credentials or player links.
2. **Given** an export, **When** it is imported into an empty installation of either target, **Then** all
   data and links match the original.
3. **Given** existing data, **When** the DM imports, **Then** they see a summary first and choose to keep both,
   replace or skip for records that already exist.
4. **Given** a damaged, invalid or newer-version file, **When** it is imported, **Then** the reason is given
   and existing data is unchanged.
5. **Given** an import is interrupted, **When** the app reopens, **Then** the data is either wholly imported or
   unchanged.

---

### User Story 9 - Track the world (Priority: P2)

A DM records locations, NPCs and organizations and follows the links between them.

**Why this priority**: It is the main campaign record outside combat.

**Independent Test**: Create linked records of all three types and follow, remove and restore links from
each side.

**Acceptance Scenarios**:

1. **Given** a location and an NPC, **When** the DM links them from either side, **Then** each shows the other.
2. **Given** an NPC and several locations, **When** linked, **Then** the NPC shows all locations it frequents.
3. **Given** an organization, **When** the DM links NPCs (with an optional role) and locations, **Then** the
   links are shown on both sides.
4. **Given** an NPC, **When** the DM gives it a bestiary stat block or a custom one, **Then** it can be added to
   combats with it.
5. **Given** a linked record, **When** it is deleted, **Then** links to it disappear, and restoring it restores
   them.
6. **Given** any of the three lists, **When** the DM creates, edits, searches or deletes, **Then** the list
   reflects it, and invalid entries are explained with entered values kept.

---

### User Story 10 - Run dungeons (Priority: P3)

A DM describes a dungeon as connected rooms with their contents and tracks progress through it.

**Why this priority**: Useful for some sessions; other records can stand in for it.

**Independent Test**: Build a three-room dungeon, mark progress and start a combat from a room.

**Acceptance Scenarios**:

1. **Given** a dungeon, **When** the DM adds rooms and connects them, **Then** each room shows its exits, and
   each exit leads to the connected room.
2. **Given** a room, **When** the DM adds a description, creatures, traps, items and notes, **Then** they are
   shown together.
3. **Given** a room, **When** the DM marks it unexplored, explored or cleared, **Then** its state is shown in the
   dungeon.
4. **Given** a room with creatures, **When** the DM creates a combat from it, **Then** a prepared combat contains
   them.
5. **Given** a dungeon, **When** the DM links it to a location, **Then** each shows the other.
6. **Given** a connected room, **When** it is deleted, **Then** its connections are removed, and undo restores
   both.
7. **Given** a room without a name, **When** the DM saves, **Then** the problem is explained and values are kept.

---

### User Story 11 - Roll loot (Priority: P3)

A DM rolls random loot from supplied or custom tables and keeps a record of what was found.

**Why this priority**: Helpful, with easy substitutes.

**Independent Test**: Roll from a supplied and a custom table, reroll one result, save and delete it.

**Acceptance Scenarios**:

1. **Given** a campaign, **When** the DM picks a loot table and rolls, **Then** coins and items are shown, with
   each item opening its item entry.
2. **Given** a result, **When** the DM rerolls or removes one line, **Then** the other lines are unchanged.
3. **Given** a result, **When** the DM saves it, **Then** it is added to the campaign's loot record, optionally
   linked to a combat, dungeon room or location.
4. **Given** loot tables, **When** the DM creates, edits, copies, deletes or restores one, **Then** rolls use the
   current tables.
5. **Given** a custom weighted table, **When** it is rolled 10,000 times, **Then** each result's share is within
   2 percentage points of its weight.
6. **Given** a table that is empty or names a deleted item, **When** it is rolled, **Then** the problem is
   explained and no incorrect item is produced.
7. **Given** a campaign with players, **When** the DM opens the loot roller, **Then** tables whose level range includes
   the party's average level are suggested, and any other table can still be chosen.
8. **Given** a campaign without players, or no table for the party's level, **When** the DM opens the loot roller,
   **Then** no table is suggested and all tables are available.

---

### User Story 12 - Use either target (Priority: P2)

A DM uses the published site with nothing to install, or runs the same toolkit on their own computer.

**Why this priority**: It is how anyone reaches the other stories.

**Independent Test**: Follow the published instructions on a clean Windows computer and run the whole end-to-end
suite on each target.

**Acceptance Scenarios**:

1. **Given** a supported browser, **When** the DM opens the published site, **Then** they can use the toolkit
   without installing anything.
2. **Given** a clean Windows computer without developer tools, **When** the DM downloads and starts the program as
   the README describes, **Then** the local web app opens in their browser.
3. **Given** either target, **When** the same task is done, **Then** features and behaviour match.
4. **Given** a new version, **When** existing data is opened, **Then** it is upgraded without loss; if that fails,
   the original data is untouched and the DM is told.
5. **Given** an unsupported browser, **When** the app is opened, **Then** the DM is told which are supported.
6. **Given** the local web app is already running, **When** the DM starts it again, **Then** the running app opens and
   its data is available.
7. **Given** the local web app cannot start, **When** the DM starts it, **Then** they are told why and what to do.
8. **Given** data in the local web app, **When** the DM opens it in another browser or clears browsing data, **Then**
   the same data is shown.
9. **Given** data in the local web app, **When** the program is updated or removed and installed again, **Then** the
   data is kept.
10. **Given** a new version is published, **When** the running program has downloaded it and is next started, **Then** the
    new version opens with all data kept, and a running session is never interrupted.
11. **Given** an update cannot be downloaded, verified or installed, **When** the DM starts the program, **Then** the
    installed version opens with its data unchanged.
12. **Given** the local web app is running, **When** another device or an unrelated website tries to read or change its
    data, **Then** it is refused.

### Edge Cases

- The app is open in two tabs: edits in one appear in the other, and neither silently overwrites.
- The browser may clear data stored by the published site: the DM is warned and reminded to back up or sync.
- The local web app's data folder is missing, full, read-only or damaged: the DM is told what to do, and nothing in it
  is overwritten.
- A record is deleted on one device and edited on another: the edit is kept and the DM decides.
- Both DM and player change a character at once: condition additions and removals are both applied; for initiative the DM's value wins and the player is told.
- The service has been idle: the app shows that it is connecting and stays usable.
- A verification or reset email does not arrive: the DM can request another, subject to the attempt limits, and
  can keep using the toolkit without an account.
- The service or database is down or full: local work continues and sync shows failed with a reason.
- An old app version meets newer synced data: it stops syncing, asks for an update and changes nothing.
- The same baseline entry is customized on two devices: handled as any other conflict.
- A player opens one link on two devices: both show the same character and stay in step.
- Every combatant is hidden: players see that a combat is running, with no order.
- Every combatant has the same initiative: order is stable until the DM changes it.
- Combatant at 0 hit points: stays in the order until the DM removes it.
- Text containing markup or script, from any source, is shown as plain text or safe formatting.
- A device clock is wrong: no edit is lost because of it.

## Requirements *(mandatory)*

### Functional Requirements

**Campaigns and records**

- **FR-001**: DMs MUST be able to create, view, edit, delete and restore campaigns, each with a ruleset of
  2014, 2024 or both.
- **FR-002**: DMs MUST be able to create, view, edit, delete and restore every record type in this
  specification.
- **FR-003**: Every list MUST support search by name, and filters and sorting on its main attributes.
- **FR-004**: Deleted records MUST be recoverable for 30 days, and the trash MUST show when each will be erased; single deletions MUST also offer immediate undo.
- **FR-005**: The app MUST save to the device first, and MUST report a save as successful only when it is stored.
- **FR-006**: All DM features except sync and player communication MUST work offline after first load.

**Reference library**

- **FR-007**: The app MUST ship every creature, spell, condition and item in the openly licensed 2014 (SRD 5.1)
  and 2024 (SRD 5.2.1) rules, checked against an inventory of each source, and MUST NOT ship reference entries from
  any other source.
- **FR-008**: Every baseline entry MUST show its ruleset and source, and the app MUST show the attribution that
  each license requires.
- **FR-009**: The 2014 and 2024 versions of an entry MUST be separate entries.
- **FR-010**: DMs MUST be able to create entries; copy any entry; and edit, delete and restore baseline and
  custom entries. Edited baseline entries MUST be able to return to the original.
- **FR-011**: Baseline updates MUST NOT overwrite DM customizations or bring back deleted entries.
- **FR-012**: Creatures MUST hold the full stat block; spells, conditions and items MUST hold the full set of
  fields in their source.

**Players, combats and tracker**

- **FR-013**: Player records MUST hold only name (required), initiative bonus (required whole number, default 0),
  level (required, 1 to 20) and passive perception (optional). Initiative bonus ranges from -20 to 20, and passive
  perception from 0 to 50. Combat MUST NOT change them.
- **FR-014**: Combats MUST accept players, NPCs and bestiary creatures, with each combatant tracked separately.
  Creature and NPC combatants MUST hold their own copy of their stat block, or, for NPCs without one, the hit points,
  armor class and initiative bonus the DM enters. Each combatant's initiative total and
  conditions MUST belong to that combat only. Player combatants have no hit points or stat block.
- **FR-015**: A campaign MUST have at most one active combat. Combats can be paused, resumed and finished. A
  started combat MUST collect initiative until the DM begins the first round.
- **FR-016**: The tracker MUST support entered and rolled initiative totals, tie ordering, rounds, turns, and
  conditions with optional durations and concentration for every combatant, and damage, healing and temporary hit
  points for creatures and NPCs. A rolled total is a d20 plus the combatant's initiative bonus.
  Totals range from -50 to 100.
- **FR-017**: The tracker MUST show stat blocks in place and MUST undo at least the last 50 changes, including
  after a reload.
- **FR-052**: The app MUST rate each combat's difficulty from its player characters' levels and its opponents, using
  the rules in the campaign ruleset's SRD, or the 2024 SRD when the campaign uses both. It MUST NOT use difficulty rules
  from any other source. Creature and NPC combatants are opponents unless the DM marks them as allies; allies are not
  counted. Ratings are DM-only.

**Player-facing page**

- **FR-018**: A signed-in DM MUST be able to share a campaign and create, revoke and replace a private,
  unguessable link for each character. Sharing MUST NOT require turning on sync. Player pages MUST use the
  internet service on both targets; on reconnection, DM and player changes made meanwhile MUST be exchanged.
- **FR-019**: Players MUST be able to set their initiative total until the DM locks it, and to change their own
  conditions while their character is in the active combat.
- **FR-020**: Players MUST receive only the data listed in Player-Visible Data.
- **FR-021**: Non-player combatants MUST be hidden until revealed. Revealing one or all MUST be one action of
  at most two steps. A revealed combatant's label MUST default to a generic one numbered in order of reveal.
- **FR-058**: DMs MUST be able to hide a revealed combatant again, after which it MUST be given a new identifier if
  revealed.
- **FR-059**: One DM device at a time MUST send updates to players. Another MUST take over only when the DM chooses.
- **FR-022**: Player permissions MUST be enforced outside the player's device.
- **FR-023**: When a hidden combatant is current, players MUST continue to see the last revealed one as current
  and the round number it acted in.
- **FR-024**: Ending sharing MUST remove that campaign's player data from the service and stop its links.

**Accounts and sync**

- **FR-025**: Sync MUST be off by default and MUST require both signing in and turning it on.
- **FR-026**: Any DM MUST be able to register with an email address and password, verify the address, reset the
  password, sign out, and sign out of all devices. Email address and password MUST be the only sign-in method.
- **FR-027**: The service MUST limit repeated sign-in, registration, reset and link attempts.
- **FR-055**: Passwords MUST have at least 12 characters and MUST NOT be on a list of common passwords.
- **FR-056**: A session MUST end after 90 days without use.
- **FR-057**: Accounts whose email address is not verified within 7 days MUST be erased, as the sign-up page states.
- **FR-028**: Sync MUST cover all DM data except device settings, including customizations, trash and active combats; unmodified
  baseline entries MUST NOT count towards storage.
- **FR-029**: Sync MUST run in the background, resume automatically, and never discard an edit silently.
  Conflicts MUST keep both versions until the DM chooses.
- **FR-030**: Each account MUST be limited to 5 MB of synced data, with usage shown and a warning at 80%.
- **FR-031**: Registration MUST close automatically at 80% of total service storage; existing accounts keep
  working.
- **FR-049**: An account with no sign-in, sync or sharing activity for 12 months MUST be erased after warning emails
  30 and 7 days before. If either warning was not accepted for delivery, the account MUST NOT be erased.
- **FR-054**: Registration MUST require the DM to confirm that they are at least 16, MUST NOT collect a birth date, and
  MUST be refused without that confirmation. The privacy notice MUST state the minimum age.
- **FR-032**: A DM MUST be able to reach only their own data, enforced by the service.
- **FR-033**: The app MUST offer no settings for choosing or configuring a database.
- **FR-034**: A privacy notice MUST state what is stored, why, where, for how long, who can read it and how to
  delete it.

**Deletion, backup and delivery**

- **FR-035**: DMs MUST be able to delete account and synced data, device data, or both, as in User Story 7.
- **FR-036**: Account deletion MUST take effect at once, be cancellable for 7 days, and then be permanent.
  Operational logs MUST NOT hold campaign content and MUST expire within 30 days, as MUST the
  email provider's delivery records, which the privacy notice MUST disclose.
- **FR-037**: DMs MUST be able to export and import all data or one campaign without loss, in a documented
  format.
- **FR-038**: Stored, synced and exported data MUST carry a schema version and be upgraded without loss.
- **FR-039**: Both targets MUST offer the same features, pass the same end-to-end suite and exchange data.
- **FR-047**: The local web app MUST be a downloadable program for 64-bit Windows 10 and 11 that needs no developer
  tools, starts the app and opens it in the default browser.
- **FR-051**: The local web app MUST download new versions in the background and install them the next time it starts.
  It MUST install only updates verified as published by the project and unaltered, MUST fall back to the installed
  version on any failure, MUST start normally offline, and MUST NOT send DM data when checking.
- **FR-050**: The local web app MUST keep DM data in a folder on the computer, shared by every browser the same
  Windows user opens it in, and accessible only through the app on that computer. The published site MUST keep it in
  the browser. The README MUST document this difference.
- **FR-048**: The README MUST state that other operating systems use the published site, and explain any security
  warning that Windows shows for the download.
- **FR-040**: The README MUST be updated to remove the own-database option, describe opt-in sync and data
  deletion, and give the site link and installation steps on release.

**World, dungeons and loot**

- **FR-041**: Locations, NPCs and organizations MUST support many-to-many links shown on both sides. Locations
  can also be nested.
- **FR-042**: Dungeons MUST hold rooms, connections, contents and exploration state as text only, and create
  combats from rooms.
- **FR-043**: The loot roller MUST support weighted tables of coins, items and nested tables, rerolling single
  lines, and a saved loot record.
- **FR-053**: Loot tables MUST have an optional level range, set on every general supplied table so that each level from
  1 to 20 has at least one. The roller MUST suggest tables that include the average level of the campaign's players,
  rounded to the nearest whole number with halves rounded up.
- **FR-044**: Supplied loot tables MUST be original or openly licensed.

**All pages**

- **FR-045**: Every page MUST use the shared components and state patterns, meet WCAG 2.2 AA, and be fully
  operable by keyboard.
- **FR-046**: The player page MUST work at 320 CSS pixels wide; DM pages MUST work from 360 pixels wide.

### Primary Tasks

Steps are interactions from the named starting page, excluding typing.

| Task | Starting page | Maximum steps |
| --- | --- | --- |
| Create a campaign | Home | 3 |
| Find and open a reference entry | Its collection | 2 |
| Create a record | Its list | 2 |
| Add creatures to a combat | Combat | 4 |
| Start a combat | Combat | 1 |
| Begin the first round | Combat tracker | 1 |
| Apply damage or healing | Combat tracker | 2 |
| Add or remove a condition | Combat tracker | 2 |
| Advance the turn | Combat tracker | 1 |
| Open a combatant's stat block | Combat tracker | 1 |
| Reveal a combatant | Combat tracker | 2 |
| Set initiative | Player page | 2 |
| Change own condition | Player page | 2 |
| Share a character link | Player | 2 |
| Link two world records | Either record | 3 |
| Roll and save loot | Loot | 3 |
| Turn on sync when signed in | Settings | 2 |
| Export everything | Settings | 2 |
| Delete all data | Settings | 5 |

### Player-Visible Data

This is the complete list. Anything not listed, including every future field, is DM-only.

| Data | Which player |
| --- | --- |
| Character name; in the active combat, own conditions, durations and initiative total | That character's player only |
| Names and text of conditions currently on the character or available to choose; DM-customized text only if the DM marks it player-visible | That character's player only |
| Whether a combat is running, collecting initiative or locked | All players in the campaign |
| Round number | All players in the campaign |
| Names of player characters in the combat and their place in the order | All players in the campaign |
| Label and place in the order of revealed combatants | All players in the campaign |
| Which revealed combatant is current and which is next | All players in the campaign |

Identifiers sent to players must be specific to sharing and reveal nothing about DM records or hidden
combatants.

### Data Scope

- **Global to the DM**: creatures, spells, conditions, items, customizations, account.
- **One device**: settings. They are neither synced nor exported.
- **Owned by one campaign**: players, combats, dungeons, loot tables and records, locations, NPCs,
  organizations, sharing links.
- Supplied loot tables are available in every campaign; editing one customizes it for that campaign.

### Time Budgets

Device profiles: **laptop**, the project's standard 4-core test runner at full speed, 1280 by 800; **phone**, the same
runner with its processor slowed 4 times, 360 by 800. Data volume: full baseline plus 1,000 custom entries, 20 campaigns, 500 records in the open campaign,
and 30 combatants in the active combat. Times are 95th percentile.

| Action | Device | Budget |
| --- | --- | --- |
| Any combat tracker change shown | Laptop and phone | 100 ms |
| Any player page change shown on that device | Phone | 100 ms |
| Stat block shown from the tracker | Laptop and phone | 100 ms |
| Search results updated | Laptop | 200 ms |
| App usable when reopened offline | Laptop and phone | 3 s |
| Loot rolled and shown | Laptop | 200 ms |
| Change passed between connected DM and player | Any | 2 s |
| Change passed between connected synced devices | Any | 10 s |
| First connection after the service was idle | Any | 60 s, app usable meanwhile |

### Key Entities

- **DM account**: optional; email address, sign-in details, sync choice, storage used, deletion date if any.
- **Campaign**: name, description, ruleset; owns all per-campaign records.
- **Creature, Spell, Condition, Item**: global reference entries with ruleset, source and origin (baseline,
  customized or custom).
- **Player**: a player character in one campaign; name, initiative bonus, level, optional passive perception; may
  have a sharing link.
- **Combat**: combatants, state (prepared, active, paused, finished), round, current turn, change history.
- **Combatant**: one participant in one combat; its initiative total, conditions, reveal state and player-facing
  label; for creatures and NPCs, also its stat block copy, hit points and ally mark.
- **Location**: a place; may sit within another; linked to NPCs, organizations and dungeons.
- **NPC**: a character; linked to locations and organizations; may have a stat block.
- **Organization**: a group; linked to NPCs, with roles, and to locations.
- **Dungeon and Room**: connected rooms with contents and exploration state.
- **Loot table and Loot record**: weighted results with an optional level range, and saved rolls.
- **Sharing link**: private access to one character; can be revoked.
- **Conflict**: versions of one value awaiting the DM's choice.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new DM goes from first opening the toolkit to a running combat with four players and three
  creatures in under 5 minutes, without documentation.
- **SC-002**: At least 90% of first-time testers complete each primary task unaided on the first attempt.
- **SC-003**: 100% of inventoried baseline entries are present, and match their source in all fields.
- **SC-004**: All time budgets and step limits are met on both targets.
- **SC-005**: Inspection of everything sent to players across all player scenarios finds no data outside the
  Player-Visible Data list.
- **SC-006**: In 1,000 simulated sequences of edits, disconnections, crashes and conflicts, no confirmed save is
  lost.
- **SC-007**: A full export and import reproduces 100% of records and links in both directions between targets.
- **SC-008**: A DM without an account completes a 4-hour offline session with no feature loss beyond sync and
  player communication.
- **SC-009**: After deletion completes, no data for that DM can be found on the service. Only the email provider's
  delivery records may remain, for at most 30 days.
- **SC-010**: Every page has zero automated accessibility violations at WCAG 2.2 AA, and every primary task can be
  completed by keyboard alone.
- **SC-011**: Every acceptance scenario has a passing end-to-end test on each target it applies to, with no skipped
  tests and no passes obtained by retrying. Scenarios apply to both targets unless they name one.
- **SC-012**: The service supports 20 simultaneous shared sessions of one DM and six players within the time
  budgets.

## Assumptions

- Both SRDs are published under CC BY 4.0. Other publishers' open content is out of scope for this feature; DMs
  can add their own entries.
- **Sharing requires an account** because players reach the DM through the service. Only Player-Visible Data for
  that campaign, and what is needed to run sharing, is stored if sync is off.
- **Players need no account.** Anyone holding a character's link can act as that character until it is revoked.
- SRD 5.2.1 contains combat difficulty rules and SRD 5.1 does not (checked in both documents), so campaigns using only
  2014 show that no rating is available.
- Player characters' conditions, like their initiative totals, belong to one combat, because the player record does
  not hold them. Players track their own hit points outside the toolkit.
- **Permanent erasure** follows Principle VI: the DM confirms it after being offered a backup, or is told beforehand
  when it will happen and how to prevent it (the trash, unverified and unused accounts).
- **Dependencies**: a MongoDB Atlas free-tier database (512 MB shared; Azure `eastus2`, Virginia), a free-tier cloud host
  that may pause when idle, and a way to send account emails. The 5 MB limit allows roughly 80 full accounts before
  registration closes.
- The maintainer supplies service credentials only to the host's secret settings. They never appear in the
  repository, a published build or a conversation.
- One DM per campaign; English only; current and previous major versions of Chrome, Edge, Firefox and Safari.
- **Out of scope**: choosing a database, image uploads and map drawing, full character sheets, player hit points,
  co-DMs, chat, automated rule resolution, importing from other tools, native mobile apps, local web app downloads for
  macOS and Linux, and player pages over a local network without internet.
