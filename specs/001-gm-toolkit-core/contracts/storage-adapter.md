# Contract: Storage Adapter

The only difference between targets. App code uses this interface and nothing else to store data.

| Operation | Guarantee |
| --- | --- |
| `open()` | Runs migrations; if it cannot, fails without changing data |
| `get(type, id)`, `list(type, filter)` | Consistent with the latest committed write |
| `commit(changes, expected)` | All or nothing. Resolves only when durable. Mismatched `expected` versions give `stale` |
| `subscribe(listener)` | Committed changes from this and other tabs |
| `usage()` | Bytes used, and whether storage is persistent |
| `snapshot()` | Consistent copy for export |
| `replaceAll(snapshot)` | All or nothing |
| `destroy()` | Returns to first-visit state |

Failures: `full`, `unavailable`, `stale`, `newer-version`, `damaged`. A failed `commit` changes nothing.

| | Published site | Local web app |
| --- | --- | --- |
| Store | IndexedDB, strict durability | SQLite through the local server |
| Other tabs | BroadcastChannel | Server events |
| Shared between browsers | No | Yes |

One contract test suite runs against both, including process kills during `commit`.

## Local server

Listens on `127.0.0.1:47615`, or the next free port up to 47625. Serves the app and `/api/*`.

- `GET /open?code=`: a one-time code, valid for 60 s, sets the session cookie and redirects. New codes come from starting
  the program or `POST /api/open-code` in an authenticated browser.
- `/api/*` needs the cookie, an exact `Host` and, for changes, an exact `Origin`. No CORS headers are ever sent.
- Without a session, the page says to open GM Toolkit or copy a link from a browser already using it.
- A second start of the program asks the running one, through a lock file readable only by that Windows user, to open the
  browser, then exits.
- Data: `%LOCALAPPDATA%\GM Toolkit\data\toolkit.db`. `GMTK_DATA_DIR` overrides it, and tests always set it.
