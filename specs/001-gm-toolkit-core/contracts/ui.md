# Contract: User Interface

Hash routes on both targets.

| Route | Page |
| --- | --- |
| `#/` | Campaigns |
| `#/library/{creatures,spells,conditions,items}[/:id]` | Reference library |
| `#/c/:campaign/{players,combats,dungeons,loot,locations,npcs,organizations}[/:id]` | Campaign lists and records |
| `#/c/:campaign/combats/:id/run` | Combat tracker |
| `#/trash`, `#/conflicts`, `#/settings`, `#/account`, `#/privacy`, `#/about` | Shared pages |
| `#/play/:token` | Player page; served from its own HTML entry and bundle, without DM code |

- All pages use `packages/ui`. A lint rule forbids importing React Aria or defining colours, type sizes or spacing
  elsewhere.
- Every list has search, filters, sort, Create and an empty state. Every record has Edit, Copy where allowed, Delete and
  an Undo message.
- Create is always first in the page header's actions. Delete is always last in a record's menu.
- Sync state is in the header of every DM page when sync is on.
- Budgets and maximum steps are in the spec. Each has a `@perf` or `@steps` test, and each primary task a `@keyboard`
  test.
- axe runs on every route in light and dark themes at 360, 1280 and 1920 px, and on the player page at 320 px.
