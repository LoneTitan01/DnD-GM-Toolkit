// zod is re-exported by core because tests/ has no node_modules of its own.
import { defineRecordType, nameSchema, z, type StoreMigration } from '../../../packages/core/src/index.js';
import olderStore from './older-store.json';

// Test-only. Nothing here is registered in production code; tests pass these to createTypeRegistry and migrateData.
// See README.md in this folder.

/** A synthetic record type at schema 2. Schema 1 had `label`; schema 2 adds `pinned` (default false). */
export const syntheticNoteType = defineRecordType({
  name: 'syntheticNote',
  schema: 2,
  scope: 'campaign',
  fields: z.strictObject({ name: nameSchema, pinned: z.boolean() }),
  migrations: [
    {
      from: 1,
      migrate: (fields) => ({ ...fields, pinned: false }),
    },
  ],
});

/** Store step from dataVersion 0 to 1: the invented difference is that v0 called the title `label`; v1 calls it `name`. */
export const syntheticStoreMigration0to1: StoreMigration = {
  from: 0,
  migrate: (records) =>
    records.map((record) => {
      const { label, ...rest } = record as Record<string, unknown>;
      return label === undefined ? rest : { ...rest, name: label };
    }),
};

/** A dataVersion 0 store. Treat as read-only; the migrate functions never change it. */
export const syntheticOlderStore: { dataVersion: number; records: unknown[] } = olderStore;
