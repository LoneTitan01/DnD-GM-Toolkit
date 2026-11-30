# Data Model: GM Toolkit Core

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md)

## Conventions

Every DM record has this envelope. All fields are DM-only unless
[player-projection.md](contracts/player-projection.md) lists them.

| Field | Type | Rule |
| --- | --- | --- |
| `id` | UUID | Random, assigned on the device |
| `type` | string | Record type below |
| `schema` | integer | Schema version of this type |
| `campaignId` | UUID or null | Null for global types |
| `createdAt`, `updatedAt` | ISO time | Display only; never used to resolve conflicts |
| `deletedAt` | ISO time or null | In the trash when set; purged 30 days later |
| `versions` | map of field to integer | Last server version of each field, when synced |

- Names: 1-120 characters after trimming. Text: up to 20,000 characters. Formatting is a safe subset with no HTML.
- Links are stored once, as Link records. Deleting an end hides the link; restoring shows it again.
- A record and its changes are saved in one transaction.

## Global records

### Reference entry: `creature`, `spell`, `condition`, `item`

| Field | Rule |
| --- | --- |
| `name` | Required |
| `ruleset` | `2014` or `2024` |
| `source` | `SRD 5.1`, `SRD 5.2.1` or DM text |
| `origin` | `baseline`, `customized` or `custom` |
| `baselineId` | Stable slug, such as `2024/creature/aboleth`; set for baseline and customized |
| `data` | Type-specific fields |
| `playerVisible` | Conditions only; default false for customized and custom, true for baseline |

- Baseline entries ship in `packages/srd-data` and are not stored. A **customization** stores only changed fields by
  `baselineId`; a **hidden** marker stores a deletion. Reverting removes either.
- `creature.data`: size, type, alignment, AC, HP and formula, speeds, six abilities, saves, skills, vulnerabilities,
  resistances, immunities, senses, languages, CR, XP, proficiency bonus, initiative bonus, traits, actions, bonus
  actions, reactions, legendary actions, and all other fields in the source. XP may be unknown for custom entries.
- `spell.data`: level, school, classes, casting time, ritual, range, components, materials, duration, concentration, text,
  higher-level text.
- `condition.data`: text, and levels where the source has them (exhaustion).
- `item.data`: category, rarity, attunement, cost, weight, properties, damage, armour class, text.

### `deviceSettings`

One per installation, neither synced nor exported: `theme`, `lastCampaignId`, `syncOn` (default false),
`backupReminderAt`.

## Campaign records

### `campaign`

`name` (required), `description`, `ruleset` (`2014`, `2024` or `both`; required), `share` (null or share state).

### `player`

`name` (required), `initiativeBonus` (whole number from -20 to 20, default 0), `level` (1-20), `passivePerception` (0-50,
optional). **No other fields.** Combat never changes them.

### `combat`

`name` (required), `state`, `initiativeLocked`, `round` (0 until the first round begins), `currentCombatantId`, `order` (combatant ids).

```text
prepared --start--> active --pause--> paused --resume--> active
                      |                 |
                      +----- finish ----+--> finished
```

- At most one `active` combat in a campaign, checked in the same transaction as the change.
- An `active` combat with `round` 0 is collecting initiative. Beginning sets `round` to 1 and gives the turn to the
  highest total; combatants without a total are last. Advancing past the last adds one to `round`.
- Removing the current combatant moves the turn to the next.
- Copying makes a `prepared` combat without initiative totals, conditions or damage.

### `combatant`

| Field | Rule |
| --- | --- |
| `combatId` | Required |
| `kind` | `player`, `npc` or `creature` |
| `sourceId` | The player, NPC, or creature |
| `name` | Copied; numbered when several share a source |
| `initiativeTotal` | Whole number from -50 to 100, or null; belongs to this combat only |
| `initiativeBonus` | Whole number from -20 to 20; copied, or entered for an NPC without a stat block |
| `ac` | Creature and NPC only; whole number from 0 to 50; copied, or entered for an NPC without a stat block |
| `conditions` | List of id, condition reference, optional rounds left, optional note |
| `concentration` | Text or null |
| `statBlock` | Creature and NPC only; a copy |
| `hp`, `maxHp`, `tempHp` | Creature and NPC only; `0 <= hp <= maxHp`, `tempHp >= 0` |
| `ally` | Creature and NPC only; default false |
| `revealed` | Creature and NPC only; default false |
| `playerLabel` | Defaults to "Creature N" in order of reveal |
| `publicId` | Random; created on reveal, replaced if hidden again |

Players are always shown to players. Durations count down at the end of the combatant's turn.

### `combatEvent`

Ordered changes with their inverses, for undo: `combatId`, `seq`, `change`, `inverse`, `actor` (`dm` or `player`).
The last 200 are kept; at least 50 can be undone, after a reload too.

### World

| Type | Fields |
| --- | --- |
| `location` | `name`, `description`, `notes`, `parentId` (no cycles) |
| `npc` | `name`, `description`, `notes`, `statBlock` (none, creature reference or custom) |
| `organization` | `name`, `description`, `notes` |
| `link` | `kind`, `aId`, `bId`, `role` (NPC-organization only). Kinds: `npc-location`, `npc-organization`, `organization-location`, `dungeon-location` |

A `(kind, aId, bId)` triple is unique. NPCs without a stat block join combats with the `maxHp`, `ac` and
`initiativeBonus` the DM enters.

### Dungeons

- `dungeon`: `name`, `description`, `notes`.
- `room`: `dungeonId`, `name` (required), `description`, `traps`, `notes`, `state` (`unexplored`, `explored`, `cleared`),
  `creatures` (reference and quantity 1-50), `items` (reference and quantity).
- `connection`: `dungeonId`, `roomAId`, `roomBId` (different rooms), `label`. Works both ways. Deleted and restored with
  either room.

### Loot

- `lootTable`: `name`, `origin` (`baseline`, `customized` or `custom`), `baselineId` (set unless `custom`), `minLevel` and `maxLevel` (both or neither; 1-20), `rolls` (dice or number), `rows` (weight of at
  least 1, and a result: coins by dice, item reference with quantity, nested table, text or nothing). Supplied tables are
  baseline; editing one customizes it for that campaign. Nesting may not loop.
- `lootRecord`: `lines`, `tableId`, `rolledAt`, optional link to a combat, room or location.

## Sync records (device)

- `outbox`: `deviceSeq`, operation, state. An edit and its outbox entry are saved together.
- `cursor`: last server sequence received.
- `conflict`: `recordId`, `field`, `mine`, `theirs`, versions. Resolving creates a normal edit.

## Service records (MongoDB)

| Collection | Fields | Constraints |
| --- | --- | --- |
| `accounts` | `email`, `passwordHash`, `status`, `ageConfirmedAt`, `bytesUsed`, `seq`, `lastActivityAt`, `warnedAt`, `eraseAt` | `email` unique; `ageConfirmedAt` required; `bytesUsed` at most 5 MB |
| `sessions` | `tokenHash`, `accountId`, `deviceId`, `lastUsedAt`, `expiresAt` | `tokenHash` unique; `expiresAt` 90 days after last use (TTL) |
| `emailTokens` | `tokenHash`, `accountId`, `purpose`, `expiresAt`, `usedAt` | `tokenHash` unique; `purpose` is `verify` (24 h) or `reset` (1 h); single use; `expiresAt` TTL |
| `devices` | `accountId`, `deviceId`, `deviceSeq` | (`accountId`, `deviceId`) unique; `deviceSeq` only increases |
| `records` | `accountId`, `recordId`, `fields`, `fieldVersions`, `seq`, `size`, `deleted` | (`accountId`, `recordId`) unique; indexed by (`accountId`, `seq`) |
| `conflicts` | `accountId`, `recordId`, `field`, `values` | `values` holds exactly two |
| `shares` | `accountId`, `campaignKey`, `projection`, `revision`, `leaseDevice`, `leaseUntil` | `campaignKey` unique and random; `revision` only increases |
| `playerLinks` | `tokenHash`, `shareId`, `characterId`, `revokedAt` | `tokenHash` unique |
| `intents` | `shareId`, `characterId`, `clientId`, `change`, `sequence`, `state` | (`shareId`, `sequence`) and (`shareId`, `clientId`) unique; `state` is `pending`, `applied` or `declined` |
| `rateLimits` | `keyHash`, `count`, `expiresAt` | `keyHash` unique; `expiresAt` TTL |
| `emailQuota` | `day`, `counts` | `day` unique |

Every query on DM data includes the account id from the session. `campaignKey` is not the record id.

### Account states

```text
unverified --verify--> active --delete--> pendingDeletion --7 days--> erased
     |                   ^                      |
   7 days                +------ cancel --------+
     v
   erased          active --12 months unused, 2 accepted warnings--> erased
```

- `pendingDeletion` ends all sessions and links at once; signing in allows only cancel. After `eraseAt`, it cannot be
  cancelled even if the job has not run.
- Erasure deletes rows for the account from every collection above.
- Registration closes when data plus indexes exceed 80% of 512 MB.

## Versions and migration

Each store records a `dataVersion`. Migrations are ordered, pure functions with fixtures from every release. They run on a
copy or inside one transaction; failure leaves the original. Data from a newer version is refused, not changed.
