import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CoreError,
  createEnvelope,
  createTypeRegistry,
  defaultEnvelopeSource,
  defineRecordType,
  envelopeSchema,
  nameSchema,
  longTextSchema,
  recordTypes,
  registry as productionRegistry,
  z,
  type EnvelopeSource,
} from '../src/index.js';
import { syntheticNoteType } from '../../../tests/fixtures/synthetic/index.js';

const CAMPAIGN = '00000000-0000-4000-8000-0000000000c1';

function fakeSource(): EnvelopeSource {
  let n = 0;
  let ms = Date.UTC(2026, 0, 1);
  return {
    now: () => new Date((ms += 1000)),
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  };
}

const settingType = defineRecordType({
  name: 'testSetting',
  schema: 1,
  scope: 'global',
  fields: z.strictObject({ name: nameSchema, notes: longTextSchema }),
  migrations: [],
});

const registry = createTypeRegistry([settingType, syntheticNoteType]);

describe('envelope', () => {
  it('creates an envelope with the injected clock and id source', () => {
    const source = fakeSource();
    const a = createEnvelope({ type: 'testSetting', schema: 1, campaignId: null }, source);
    const b = createEnvelope({ type: 'testSetting', schema: 1, campaignId: null }, source);
    expect(a).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      type: 'testSetting',
      schema: 1,
      campaignId: null,
      createdAt: '2026-01-01T00:00:01.000Z',
      updatedAt: '2026-01-01T00:00:01.000Z',
      deletedAt: null,
      versions: {},
    });
    expect(b.id).not.toBe(a.id);
    expect(envelopeSchema.safeParse(a).success).toBe(true);
  });

  it('uses the system clock and crypto.randomUUID by default', () => {
    const e = createEnvelope({ type: 'x', schema: 1, campaignId: null });
    expect(envelopeSchema.safeParse(e).success).toBe(true);
    expect(defaultEnvelopeSource.newId()).not.toBe(defaultEnvelopeSource.newId());
  });

  it('is strict: unknown fields and bad values are rejected', () => {
    const good = createEnvelope({ type: 'x', schema: 1, campaignId: null }, fakeSource());
    expect(envelopeSchema.safeParse({ ...good, extra: 1 }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, id: 'not-a-uuid' }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, schema: 0 }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, schema: 1.5 }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, campaignId: 'nope' }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, createdAt: '2026-01-01' }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, deletedAt: undefined }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, versions: { name: -1 } }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...good, versions: { name: 2 } }).success).toBe(true);
  });
});

describe('registry', () => {
  it('starts with no production types and a list that later work adds to', () => {
    expect(Array.isArray(recordTypes)).toBe(true);
    expect(productionRegistry.names).toEqual(recordTypes.map((t) => t.name));
  });

  it('creates and validates a global record', () => {
    const record = registry.create('testSetting', { name: '  Wolf  ', notes: '' }, { source: fakeSource() });
    expect(record.name).toBe('Wolf');
    expect(record.schema).toBe(1);
    expect(record.campaignId).toBeNull();
    expect(registry.validate(record).ok).toBe(true);
  });

  it('creates a campaign record with its campaign', () => {
    const record = registry.create('syntheticNote', { name: 'Hi', pinned: true }, { campaignId: CAMPAIGN, source: fakeSource() });
    expect(record.campaignId).toBe(CAMPAIGN);
    expect(record.schema).toBe(2);
  });

  it('enforces scope', () => {
    expect(() => registry.create('syntheticNote', { name: 'Hi', pinned: true })).toThrow(CoreError);
    const result = registry.validate({
      ...createEnvelope({ type: 'testSetting', schema: 1, campaignId: CAMPAIGN }, fakeSource()),
      name: 'x',
      notes: '',
    });
    expect(!result.ok && result.error.code).toBe('scope-mismatch');
    const campaignless = registry.validate({
      ...createEnvelope({ type: 'syntheticNote', schema: 2, campaignId: null }, fakeSource()),
      name: 'x',
      pinned: false,
    });
    expect(!campaignless.ok && campaignless.error.code).toBe('scope-mismatch');
  });

  const valid = () => ({
    ...createEnvelope({ type: 'testSetting', schema: 1, campaignId: null }, fakeSource()),
    name: 'x',
    notes: '',
  });

  it('rejects an unknown field, with a plain message naming it', () => {
    const result = registry.validate({ ...valid(), surprise: 1 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('invalid-record');
    expect(result.error.message).toMatch(/surprise/);
    expect(result.error.message).toMatch(/Correct it/);
  });

  it('rejects bad envelope values, missing fields and non-objects', () => {
    const codes = [
      registry.validate({ ...valid(), id: 'x' }),
      registry.validate({ ...valid(), name: '   ' }),
      registry.validate({ ...valid(), notes: 'a'.repeat(20_001) }),
      registry.validate({ ...valid(), notes: undefined }),
      registry.validate(null),
      registry.validate([]),
      registry.validate('text'),
    ].map((r) => (r.ok ? 'ok' : r.error.code));
    expect(codes).toEqual(Array(7).fill('invalid-record'));
  });

  it('reports unknown, newer and older-schema records distinctly', () => {
    const unknown = registry.validate({ ...valid(), type: 'dragonfruit' });
    expect(!unknown.ok && unknown.error.code).toBe('unknown-type');
    const newer = registry.validate({ ...valid(), schema: 2 });
    expect(!newer.ok && newer.error.code).toBe('newer-record');
    const older = registry.validate({ ...valid(), type: 'syntheticNote', campaignId: CAMPAIGN, schema: 1, label: 'x' });
    expect(!older.ok && older.error.code).toBe('record-needs-migration');
  });

  it('keeps the original when validating (returns a new object)', () => {
    const input = Object.freeze(valid());
    const result = registry.parse(input);
    expect(result).not.toBe(input);
    expect(result).toEqual(input);
  });

  it('parse throws the typed error', () => {
    expect(() => registry.parse({})).toThrow(CoreError);
  });

  it('migrates a record through the ordered per-type steps', () => {
    const old = Object.freeze({
      ...createEnvelope({ type: 'syntheticNote', schema: 1, campaignId: CAMPAIGN }, fakeSource()),
      name: 'Old',
    });
    const result = registry.migrateRecord(old);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ name: 'Old', pinned: false, schema: 2, id: old.id, createdAt: old.createdAt });
    expect(old.schema).toBe(1);
    expect('pinned' in old).toBe(false);
  });

  it('migrateRecord refuses newer and unknown records and reports failing steps', () => {
    const base = { ...createEnvelope({ type: 'syntheticNote', schema: 2, campaignId: CAMPAIGN }, fakeSource()), name: 'x', pinned: false };
    const newer = registry.migrateRecord({ ...base, schema: 3 });
    expect(!newer.ok && newer.error.code).toBe('newer-record');
    const unknown = registry.migrateRecord({ ...base, type: 'nope' });
    expect(!unknown.ok && unknown.error.code).toBe('unknown-type');
    const noSchema = registry.migrateRecord({ ...base, schema: 'two' });
    expect(!noSchema.ok && noSchema.error.code).toBe('invalid-record');

    const brokenType = defineRecordType({
      name: 'brokenNote',
      schema: 2,
      scope: 'global',
      fields: z.strictObject({ name: nameSchema }),
      migrations: [
        {
          from: 1,
          migrate: () => {
            throw new Error('boom');
          },
        },
      ],
    });
    const broken = createTypeRegistry([brokenType]);
    const failed = broken.migrateRecord({ ...createEnvelope({ type: 'brokenNote', schema: 1, campaignId: null }, fakeSource()), name: 'x' });
    expect(!failed.ok && failed.error.code).toBe('migration-failed');
  });

  it('a migration result that is invalid is reported, not stored', () => {
    const sloppy = defineRecordType({
      name: 'sloppyNote',
      schema: 2,
      scope: 'global',
      fields: z.strictObject({ name: nameSchema }),
      migrations: [{ from: 1, migrate: (f) => ({ ...f, leftover: true }) }],
    });
    const r = createTypeRegistry([sloppy]).migrateRecord({
      ...createEnvelope({ type: 'sloppyNote', schema: 1, campaignId: null }, fakeSource()),
      name: 'x',
    });
    expect(!r.ok && r.error.code).toBe('invalid-record');
  });

  it('refuses badly defined types and duplicates', () => {
    const base = { name: 'okType', schema: 1, scope: 'global' as const, fields: z.strictObject({}), migrations: [] };
    expect(() => defineRecordType({ ...base, name: 'Bad Name' })).toThrow(CoreError);
    expect(() => defineRecordType({ ...base, schema: 0 })).toThrow(CoreError);
    expect(() => defineRecordType({ ...base, fields: z.object({}) })).toThrow(/strict/);
    expect(() => defineRecordType({ ...base, fields: z.strictObject({ id: z.string() }) })).toThrow(/envelope/);
    expect(() => defineRecordType({ ...base, schema: 3, migrations: [{ from: 1, migrate: (f) => f }] })).toThrow(/migration/);
    expect(() => defineRecordType({ ...base, schema: 2, migrations: [{ from: 2, migrate: (f) => f }] })).toThrow(/start at schema 1/);
    expect(() => createTypeRegistry([defineRecordType(base), defineRecordType(base)])).toThrow(/twice/);
    try {
      defineRecordType({ ...base, schema: 0 });
    } catch (e) {
      expect((e as CoreError).code).toBe('invalid-definition');
    }
  });

  it('property: created records always validate and round-trip through JSON unchanged', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 150 }), fc.string({ maxLength: 300 }), (rawName, notes) => {
        const name = rawName.trim();
        fc.pre(name.length > 0 && !/[\ud800-\udfff]/.test(name + notes));
        const record = registry.create('testSetting', { name: rawName, notes }, { source: fakeSource() });
        const again = registry.parse(JSON.parse(JSON.stringify(record)));
        expect(again).toEqual(record);
        expect(record.name).toBe(name);
      }),
    );
  });

  it('property: validate never mutates its input', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const copy = JSON.stringify(value);
        registry.validate(value);
        registry.migrateRecord(value);
        expect(JSON.stringify(value)).toBe(copy);
      }),
    );
  });

  it('property: any extra top-level field makes a valid record invalid', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 10 }), fc.jsonValue(), (key, value) => {
        const record = registry.create('testSetting', { name: 'a', notes: '' }, { source: fakeSource() });
        fc.pre(!(key in record));
        expect(registry.validate({ ...record, [key]: value }).ok).toBe(false);
      }),
    );
  });
});
