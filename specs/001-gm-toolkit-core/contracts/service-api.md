# Contract: Service API

Base path `/v1`. JSON over HTTPS. Bodies are validated strictly and limited to 1 MB. Allowed origins: the published site
and `http://127.0.0.1` on ports 47615-47625. No cookies. DM calls use `Authorization: Bearer <session>`; player calls use
the link token.

Errors: `{ "code", "message", "fields"?, "retryAfter"? }`. `message` is plain language and says what to do next.

| Code | HTTP | Meaning |
| --- | --- | --- |
| `invalid` | 400 | Validation failed; `fields` lists problems |
| `unauthenticated` | 401 | Sign in again |
| `account-deleting` | 403 | Only cancel is allowed |
| `registration-closed` | 403 | Capacity |
| `not-found` | 404 | Also used for anything owned by someone else |
| `quota` | 413 | Over 5 MB; lists the largest records |
| `update-required` | 426 | Client too old |
| `rate-limited` | 429 | With `retryAfter` |
| `unavailable` | 503 | Database unreachable |

## Account

| Call | Notes |
| --- | --- |
| `GET /registration` | `open` or `closed`, with reason |
| `POST /register` | `email`, `password`, `ageConfirmed: true`, `privacyVersion`. Always 202 when well formed and open |
| `POST /verify`, `POST /verify/resend` | Resend is always 202 |
| `POST /login` | Verified accounts only; same error for an unknown address and a wrong password |
| `POST /logout`, `POST /logout-all` | |
| `POST /reset`, `POST /reset/confirm` | Request is always 202; confirming ends all sessions |
| `GET /account` | Status, usage, `eraseAt` |
| `POST /account/delete` | Password again; returns `eraseAt`; ends sessions and links |
| `POST /account/delete/cancel` | Email and password |

Limits: sign-in 5 per 15 min per account and 30 per address; registration 5 per hour per address; email 3 per hour per
account; link attempts 20 per minute per address.

## Sync

- `POST /sync/push`: `{ deviceId, ops: [{ deviceSeq, recordId, type, schema, kind, field?, baseVersion?, value? }] }`.
  Kinds: `create`, `set`, `add`, `remove`, `delta`, `delete`, `restore`. Reply for each: `applied { version }`,
  `conflict { theirs, version }` or `rejected { code }`. Operations already applied for the device are acknowledged again
  without effect. One batch is one transaction.
- `GET /sync/pull?after=<seq>&limit=500`: records, conflicts and tombstones in sequence order.
- `POST /sync/resolve`: conflict id, chosen value, version.
- `GET /sync/live` (WebSocket): `{ seq }` hints only; the client then pulls.

`set` is applied when `baseVersion` equals the stored version or the values are equal. `delete` of a record changed since
its base is a conflict that keeps the edit. A client older than the stored schema receives `update-required`.

## Sharing

| Call | Notes |
| --- | --- |
| `POST /shares` | Start; returns the share id. Does not need sync |
| `PUT /shares/{id}/projection` | `revision`, campaign part, character parts. Refuses an older revision |
| `POST /shares/{id}/links` | Public character id; returns the token once |
| `DELETE /shares/{id}/links/{linkId}` | Takes effect at once, closing open connections |
| `GET /shares/{id}/intents?after=` | Pending intents |
| `POST /shares/{id}/intents/{n}` | `applied` or `declined` with reason |
| `DELETE /shares/{id}` | Deletes projection, links and intents |
| `GET /shares/{id}/live` (WebSocket) | Intent hints |

One device publishes at a time. `POST /shares/{id}/lease` takes or renews a 30 s lease; `takeOver: true` takes it from
another device and is sent only when the DM chooses. An expired lease is not taken without that choice. Publishing
without the lease is refused.

## Player

- `GET /play` and `GET /play/live` (WebSocket): campaign part and own character part, then changes.
- `POST /play/intents`: see [player-projection.md](player-projection.md).
- Unknown, revoked and malformed tokens all give the same `not-found`.

WebSocket tokens go in the first message, never the URL. Heartbeats are every 30 s.

## Operations

- `GET /health`: no database use; also the wake-up call. `GET /ready`: checks the database.
- `POST /maintenance`: bearer secret compared in constant time; idempotent; returns counts only.

Configuration, in host secrets only: `MONGODB_URI`, `EMAIL_API_KEY`, `EMAIL_FROM`, `MAINTENANCE_KEY`, `ALLOWED_ORIGIN`.
