# Synthetic older data set

Invented, harmless data used only by tests, so that update and migration tests have an older store to upgrade.

- `older-store.json`: a store at `dataVersion` 0 with two `syntheticNote` records at schema 1 (one in the trash). The
  invented difference: version 0 called the title `label`; version 1 calls it `name`.
- `index.ts`: the test-only pieces that go with it.
  - `syntheticStoreMigration0to1`: the store step from data version 0 to 1 (renames `label` to `name`).
  - `syntheticNoteType`: a record type at schema 2, whose per-type migration from schema 1 adds `pinned: false`.
  - `syntheticOlderStore`: the parsed JSON.

Use them by passing them in, never by registering them in production:

```ts
const registry = createTypeRegistry([syntheticNoteType]);
migrateData(syntheticOlderStore, { registry, storeMigrations: [syntheticStoreMigration0to1], currentVersion: 1 });
```

Result: `dataVersion` 1, notes with `name` and `pinned: false`. The input is not changed. Real fixtures for each release
belong in their own folder beside this one.
