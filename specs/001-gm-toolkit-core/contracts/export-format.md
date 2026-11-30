# Contract: Export Format

One UTF-8 JSON file, named `gm-toolkit-<campaign or all>-<date>.json`.

| Field | Contents |
| --- | --- |
| `format` | `"gm-toolkit-export"` |
| `version` | Export format version, starting at 1 |
| `dataVersion` | Stored data version |
| `scope` | `all` or `campaign` |
| `exportedAt`, `appVersion` | Information only |
| `records` | Every DM record in [data-model.md](../data-model.md), including trash, customizations and hidden markers |
| `checksum` | SHA-256 of the canonical `records` JSON |

- Never included: account details, sessions, device ids, device settings, share state, player links, outbox.
- A campaign export includes the global custom and customized entries it refers to. Baseline entries are by `baselineId`.
- Import: validate, migrate in memory, show a summary, ask for keep both, replace or skip, then make one
  `commit`. With sync on, the same commit adds ordinary outbox entries based on current versions, so differing edits made
  elsewhere become conflicts. Keep both gives new ids and rewrites links. The limit is 100 MB.
- Refused with a reason, changing nothing: wrong format, bad checksum, newer version, invalid record.
