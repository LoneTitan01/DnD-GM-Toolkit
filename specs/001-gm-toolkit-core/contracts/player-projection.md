# Contract: Player Projection

The only data that may reach a player. Schemas are strict: an unknown field is an error, on the DM's device and on the
service. Adding a field requires amending the spec's Player-Visible Data list.

## Campaign part (same for all players)

| Field | Type |
| --- | --- |
| `schema` | integer |
| `revision` | integer; increases only when content changes |
| `phase` | `none`, `collecting`, `running` |
| `initiativeLocked` | boolean |
| `round` | integer or null; see rule 4 |
| `order` | list of `{ id, label, isPlayer }`, in turn order |
| `currentId`, `nextId` | id from `order`, or null |

## Character part (that character's player only)

| Field | Type |
| --- | --- |
| `id`, `name` | public id; character name |
| `inCombat` | boolean |
| `initiativeTotal` | integer or null |
| `conditions` | list of `{ id, conditionId, name, text, roundsLeft }` |
| `availableConditions` | list of `{ conditionId, name, text }` |

## Rules

1. Hidden combatants are absent. Nothing counts, spaces or numbers around them.
2. All ids, including `conditionId`, are random and made for the share. None equals a DM record id.
3. Labels of non-players are `playerLabel`. Their initiative, hit points, conditions and source are never present.
4. While a hidden combatant is current, `currentId` and `round` keep their values from the last revealed turn. `nextId`
   is the next revealed combatant in the order after the current position.
5. The DM's device sends a projection only if its content differs from the last one sent.
6. Text of customized or custom conditions is empty unless `playerVisible`. Their names appear only if `playerVisible` or
   currently on that character.
7. `paused`, `prepared` and `finished` combats give `phase: none`. An active combat with round 0 gives `collecting`, and
   with a later round `running`. `order` is empty, and `round`, `currentId` and `nextId` are null, unless `running`.
8. Removing the current hidden combatant moves the turn, and is sent as any other turn change.

## Player intents

`setInitiative { total: -50..100 }`, `addCondition { conditionId, roundsLeft? }`, `removeCondition { id }`.

- The character comes from the link, never from the message.
- `setInitiative` is refused when `initiativeLocked` or not `inCombat`. Condition changes are refused unless `inCombat` and the phase is
  `running` or `collecting`.
- Each intent has a client id, so a resend is harmless. The service stores it before acknowledging it, then shows it to
  that player as pending until the DM's device applies or declines it.
- An intent that conflicts with the DM's initiative value is declined with reason `dm-set`.

## Required tests

Capture every byte sent to players (HTTP, WebSocket, caches, storage) during all User Story 5 scenarios. Fail on any key
outside this contract or any planted marker in DM data. Assert that no frame is sent for hidden activity.
