import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CURRENT_DATA_VERSION,
  CoreError,
  assertMigrationChain,
  createTypeRegistry,
  migrateData,
  storeMigrations,
  type StoreMigration,
} from '../src/index.js';
import {
  syntheticNoteType,
  syntheticOlderStore,
  syntheticStoreMigration0to1,
} from '../../../tests/fixtures/synthetic/index.js';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

// The synthetic type and migration are registered here, in the test, never in production code.
const registry = createTypeRegistry([syntheticNoteType]);
const options = { registry, storeMigrations: [syntheticStoreMigration0to1], currentVersion: 1 };

describe('migrateData', () => {
  it('production data version is 1 and has no store steps yet', () => {
    expect(CURRENT_DATA_VERSION).toBe(1);
    expect(storeMigrations).toEqual([]);
    expect(() => assertMigrationChain(storeMigrations)).not.toThrow();
  });

  it('upgrades the synthetic dataVersion 0 store, store step then record step', () => {
    const input = deepFreeze(structuredClone(syntheticOlderStore));
    const result = migrateData(input, options);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.dataVersion).toBe(1);
    expect(result.value.fromVersion).toBe(0);
    expect(result.value.changed).toBe(true);
    expect(result.value.records).toHaveLength(2);
    expect(result.value.records[0]).toMatchObject({ name: 'Bring a lantern', pinned: false, schema: 2 });
    expect(result.value.records[0]).not.toHaveProperty('label');
    // The trash and the versions map survive.
    expect(result.value.records[1]).toMatchObject({ deletedAt: '2026-02-01T09:00:00.000Z', versions: { label: 4 } });
  });

  it('never mutates its input (deep-frozen) and returns new objects', () => {
    const input = deepFreeze(structuredClone(syntheticOlderStore));
    const before = JSON.stringify(input);
    const result = migrateData(input, options);
    expect(result.ok).toBe(true);
    expect(JSON.stringify(input)).toBe(before);
    expect(input.dataVersion).toBe(0);
  });

  it('is idempotent: current data comes back equal and unchanged', () => {
    const first = migrateData(syntheticOlderStore, options);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = migrateData({ dataVersion: first.value.dataVersion, records: first.value.records }, options);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.records).toEqual(first.value.records);
    expect(second.value.changed).toBe(false);
  });

  it('upgrades a record schema even when the data version is current', () => {
    const { label, ...rest } = syntheticOlderStore.records[0] as Record<string, unknown>;
    const record = { ...rest, name: label };
    const result = migrateData({ dataVersion: 1, records: [record] }, options);
    expect(result.ok && result.value.changed).toBe(true);
    expect(result.ok && result.value.records[0]).toMatchObject({ pinned: false, schema: 2 });
  });

  it('refuses newer data with a typed error and no change', () => {
    const input = deepFreeze({ dataVersion: 2, records: [] as unknown[] });
    const result = migrateData(input, options);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBeInstanceOf(CoreError);
    expect(result.error.code).toBe('newer-data');
    expect(result.error.message).toMatch(/newer version/);
    expect(result.error.message).toMatch(/Update GM Toolkit/);
  });

  it('refuses newer records inside current data', () => {
    const record = { ...(syntheticOlderStore.records[0] as object), schema: 9 };
    const result = migrateData({ dataVersion: 1, records: [record] }, options);
    expect(!result.ok && result.error.code).toBe('newer-record');
  });

  it('refuses malformed data', () => {
    const codes = [
      migrateData(null, options),
      migrateData({ records: [] }, options),
      migrateData({ dataVersion: 1 }, options),
      migrateData({ dataVersion: -1, records: [] }, options),
      migrateData({ dataVersion: 0.5, records: [] }, options),
      migrateData({ dataVersion: '1', records: [] }, options),
    ].map((r) => (r.ok ? 'ok' : r.error.code));
    expect(codes).toEqual(['invalid-data', 'invalid-data-version', 'invalid-data', 'invalid-data-version', 'invalid-data-version', 'invalid-data-version']);
  });

  it('fails as a whole when one record is invalid, leaving the original alone', () => {
    const input = deepFreeze({
      dataVersion: 0,
      records: [...syntheticOlderStore.records, { id: 'bad', type: 'syntheticNote', schema: 1 }],
    });
    const result = migrateData(input, options);
    expect(!result.ok && result.error.code).toBe('invalid-record');
    expect(input.records).toHaveLength(3);
    expect((input.records[0] as Record<string, unknown>).label).toBe('Bring a lantern');
  });

  it('reports unknown types', () => {
    const record = { ...(syntheticOlderStore.records[0] as object), type: 'ghost' };
    const result = migrateData({ dataVersion: 1, records: [record] }, options);
    expect(!result.ok && result.error.code).toBe('unknown-type');
  });

  it('reports a missing step', () => {
    const result = migrateData(syntheticOlderStore, { ...options, storeMigrations: [] });
    expect(!result.ok && result.error.code).toBe('migration-missing');
  });

  it('reports a failing or malformed step as migration-failed', () => {
    const throwing: StoreMigration = {
      from: 0,
      migrate: () => {
        throw new Error('boom');
      },
    };
    const notList = { from: 0, migrate: () => 'nope' as unknown as unknown[] };
    for (const step of [throwing, notList]) {
      const input = deepFreeze(structuredClone(syntheticOlderStore));
      const result = migrateData(input, { ...options, storeMigrations: [step] });
      expect(!result.ok && result.error.code).toBe('migration-failed');
      expect(!result.ok && result.error.message).toMatch(/Nothing was changed/);
    }
  });

  it('protects the input even from a step that mutates its argument', () => {
    const naughty: StoreMigration = {
      from: 0,
      migrate: (records) => {
        (records[0] as Record<string, unknown>).label = 'tampered';
        records.length = 0;
        return records;
      },
    };
    const input = structuredClone(syntheticOlderStore);
    const result = migrateData(input, { ...options, storeMigrations: [naughty] });
    expect(result.ok).toBe(true);
    expect(input.records).toHaveLength(2);
    expect((input.records[0] as Record<string, unknown>).label).toBe('Bring a lantern');
  });

  it('runs several store steps in order', () => {
    const order: number[] = [];
    const steps: StoreMigration[] = [1, 0, 2].map((from) => ({
      from,
      migrate: (records) => {
        order.push(from);
        return records;
      },
    }));
    const result = migrateData({ dataVersion: 0, records: [] }, { registry, storeMigrations: steps, currentVersion: 3 });
    expect(result.ok && result.value.dataVersion).toBe(3);
    expect(order).toEqual([0, 1, 2]);
  });

  it('property: migrating valid current data never changes it and never touches the input', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 8 }), (names) => {
        fc.pre(names.every((n) => n.trim().length > 0 && !/[\ud800-\udfff]/.test(n)));
        let i = 0;
        const source = {
          now: () => new Date(Date.UTC(2026, 0, 1)),
          newId: () => `00000000-0000-4000-8000-${String(++i).padStart(12, '0')}`,
        };
        const records = names.map((name) =>
          registry.create('syntheticNote', { name, pinned: false }, { campaignId: '00000000-0000-4000-8000-0000000000c1', source }),
        );
        const input = deepFreeze({ dataVersion: 1, records });
        const before = JSON.stringify(input);
        const result = migrateData(input, options);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.records).toEqual(records);
        expect(result.value.changed).toBe(false);
        expect(JSON.stringify(input)).toBe(before);
      }),
    );
  });

  it('property: arbitrary JSON never throws and never changes', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const before = JSON.stringify(value);
        expect(() => migrateData(value, options)).not.toThrow();
        expect(JSON.stringify(value)).toBe(before);
      }),
    );
  });
});

describe('assertMigrationChain', () => {
  const step = (from: number): StoreMigration => ({ from, migrate: (r) => r });

  it('accepts unbroken chains', () => {
    expect(() => assertMigrationChain([], 1)).not.toThrow();
    expect(() => assertMigrationChain([step(0)], 1)).not.toThrow();
    expect(() => assertMigrationChain([step(2), step(1)], 3)).not.toThrow();
  });

  it('rejects gaps, duplicates and steps beyond the target', () => {
    expect(() => assertMigrationChain([step(1), step(3)], 4)).toThrow(CoreError);
    expect(() => assertMigrationChain([step(0), step(0)], 1)).toThrow(/Two/);
    expect(() => assertMigrationChain([step(1)], 1)).toThrow(/beyond/);
    expect(() => assertMigrationChain([step(0)], 3)).toThrow(/No store migration/);
  });
});
