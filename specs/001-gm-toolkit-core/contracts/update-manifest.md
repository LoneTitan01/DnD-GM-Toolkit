# Contract: Windows Update Manifest

Published with each GitHub release: `GM-Toolkit.exe`, `update.json` and `update.json.sig` (Ed25519 over the exact bytes).

`update.json`: `{ "version", "minDataVersion", "dataVersion", "file", "size", "sha256", "publishedAt" }`.

1. While running, at start and every 6 hours, fetch the manifest. The request has no identifiers.
2. Accept it only if the signature matches an embedded public key, the version is higher, and the size and hash match.
3. Store the file as staged. Never interrupt the session.
4. At the next start: verify again, copy the database, move the current executable aside, move the new one in and start
   it.
5. The new program must report ready within 30 s. Otherwise restore the executable and the database copy, and do not try
   that version again.
6. If the folder is not writable, keep the installed version and tell the DM.

Any failure leaves the installed version working. Offline starts skip the check without delay.
