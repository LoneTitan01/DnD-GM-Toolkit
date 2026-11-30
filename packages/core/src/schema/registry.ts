import type { z } from 'zod';
import { CoreError, fail, ok, type CoreIssue, type Result } from '../errors.js';
import {
  createEnvelope,
  defaultEnvelopeSource,
  ENVELOPE_KEYS,
  envelopeSchema,
  type Envelope,
  type EnvelopeSource,
} from './envelope.js';

// The type registry. Each record type lives in ONE file under `schema/types/` and is added with ONE line in
// `schema/types/index.ts`, so parallel work adding types does not conflict.
//
// A stored record is flat: the envelope fields (envelope.ts) and the type's own fields side by side. Validation parses
// the envelope strictly and the fields strictly; an unknown field is an error, never silently dropped.

export type RecordScope = 'global' | 'campaign';

/** One step of a per-type migration: takes the type's own fields (not the envelope) at `from` and returns them at `from + 1`. */
export interface RecordMigration {
  readonly from: number;
  /** Pure: must not mutate its argument. It is given a private copy, so a mistake cannot reach the original. */
  readonly migrate: (fields: Record<string, unknown>) => Record<string, unknown>;
}

export interface RecordTypeDefinition<TFields extends z.ZodObject = z.ZodObject> {
  /** Type name, as stored in envelope.type. */
  readonly name: string;
  /** Current schema number (envelope.schema), from 1. */
  readonly schema: number;
  readonly scope: RecordScope;
  /** Strict (`z.strictObject`) schema of the type's own fields, not including envelope fields. */
  readonly fields: TFields;
  /** Ordered migrations: entry i goes from schema i + 1 to i + 2, so there are exactly `schema - 1` of them. */
  readonly migrations: readonly RecordMigration[];
}

/** A validated record: envelope plus the type's fields. */
export type RecordOf<D extends RecordTypeDefinition> = Envelope & z.infer<D['fields']>;
export type ValidRecord = Envelope & Record<string, unknown>;

function definitionError(name: string, message: string): CoreError {
  return new CoreError('invalid-definition', `Record type "${name}" is defined incorrectly: ${message}`);
}

/** Checks a definition and returns it unchanged, with its types preserved. Throws `invalid-definition` for a developer mistake. */
export function defineRecordType<const D extends RecordTypeDefinition>(definition: D): D {
  const { name, schema, scope, fields, migrations } = definition;
  if (!/^[a-z][A-Za-z0-9]*$/.test(name)) throw definitionError(name, 'the name must be camelCase letters and digits.');
  if (!Number.isInteger(schema) || schema < 1) throw definitionError(name, 'the schema number must be a whole number from 1.');
  if (scope !== 'global' && scope !== 'campaign') throw definitionError(name, 'the scope must be "global" or "campaign".');
  if (fields.def.catchall?._zod.def.type !== 'never') {
    throw definitionError(name, 'the fields must be a strict object (z.strictObject) so unknown fields are errors.');
  }
  for (const key of Object.keys(fields.shape)) {
    if (ENVELOPE_KEYS.includes(key)) throw definitionError(name, `the field "${key}" is an envelope field.`);
  }
  if (migrations.length !== schema - 1) {
    throw definitionError(name, `schema ${schema} needs exactly ${schema - 1} migration(s), found ${migrations.length}.`);
  }
  migrations.forEach((m, index) => {
    if (m.from !== index + 1) throw definitionError(name, `migration ${index} must start at schema ${index + 1}, not ${m.from}.`);
  });
  return definition;
}

function issuesOf(error: z.ZodError): CoreIssue[] {
  return error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}

function describe(issues: readonly CoreIssue[]): string {
  return issues.map((i) => (i.path === '' ? i.message : `${i.path}: ${i.message}`)).join('; ');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function splitRecord(record: Record<string, unknown>): { envelope: Record<string, unknown>; fields: Record<string, unknown> } {
  const envelope: Record<string, unknown> = {};
  const fields: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    (ENVELOPE_KEYS.includes(key) ? envelope : fields)[key] = record[key];
  }
  return { envelope, fields };
}

export interface CreateRecordOptions {
  /** Required for campaign types, must be null or omitted for global types. */
  readonly campaignId?: string | null;
  readonly source?: EnvelopeSource;
}

export interface TypeRegistry {
  readonly names: readonly string[];
  has(type: string): boolean;
  get(type: string): RecordTypeDefinition | undefined;
  /** Strict validation of a record at the CURRENT schema of its type. Returns a new object; the input is not changed. */
  validate(input: unknown): Result<ValidRecord>;
  /** Like `validate` but throws the typed error. */
  parse(input: unknown): ValidRecord;
  /**
   * Upgrades a record from any older schema of its type through the ordered migrations, then validates it. Returns a
   * new object; the input is never changed, and on failure there is nothing to clean up.
   */
  migrateRecord(input: unknown): Result<ValidRecord>;
  /** Builds a new record (fresh envelope at the current schema) and validates it. Throws on invalid fields. */
  create(type: string, fields: Record<string, unknown>, options?: CreateRecordOptions): ValidRecord;
}

export function createTypeRegistry(definitions: readonly RecordTypeDefinition[]): TypeRegistry {
  const byName = new Map<string, RecordTypeDefinition>();
  for (const definition of definitions) {
    defineRecordType(definition);
    if (byName.has(definition.name)) throw definitionError(definition.name, 'it is registered twice.');
    byName.set(definition.name, definition);
  }

  const unknownType = (type: unknown): CoreError =>
    new CoreError(
      'unknown-type',
      `This record has the type "${String(type)}", which this version of GM Toolkit does not know. Update GM Toolkit, or remove the record from the file and try again.`,
    );

  const validate = (input: unknown): Result<ValidRecord> => {
    if (!isPlainObject(input)) {
      return fail(new CoreError('invalid-record', 'This record is not an object. Check the file or data it came from.'));
    }
    const { envelope, fields } = splitRecord(input);
    const envelopeResult = envelopeSchema.safeParse(envelope);
    if (!envelopeResult.success) {
      const issues = issuesOf(envelopeResult.error);
      return fail(new CoreError('invalid-record', `The record header is not valid (${describe(issues)}). Correct it and try again.`, issues));
    }
    const header = envelopeResult.data;
    const definition = byName.get(header.type);
    if (definition === undefined) return fail(unknownType(header.type));
    if (header.schema > definition.schema) {
      return fail(
        new CoreError(
          'newer-record',
          `This ${header.type} record uses schema ${header.schema}, but this version of GM Toolkit understands up to ${definition.schema}. Nothing was changed. Update GM Toolkit and try again.`,
        ),
      );
    }
    if (header.schema < definition.schema) {
      return fail(
        new CoreError(
          'record-needs-migration',
          `This ${header.type} record uses an older schema (${header.schema}, current ${definition.schema}). Upgrade it before use.`,
        ),
      );
    }
    if (definition.scope === 'global' && header.campaignId !== null) {
      return fail(new CoreError('scope-mismatch', `A ${header.type} record is shared by all campaigns and cannot belong to one. Remove its campaign.`));
    }
    if (definition.scope === 'campaign' && header.campaignId === null) {
      return fail(new CoreError('scope-mismatch', `A ${header.type} record must belong to a campaign. Choose a campaign for it.`));
    }
    const fieldsResult = definition.fields.safeParse(fields);
    if (!fieldsResult.success) {
      const issues = issuesOf(fieldsResult.error);
      return fail(new CoreError('invalid-record', `This ${header.type} record is not valid (${describe(issues)}). Correct it and try again.`, issues));
    }
    return ok({ ...header, ...(fieldsResult.data) });
  };

  const parse = (input: unknown): ValidRecord => {
    const result = validate(input);
    if (!result.ok) throw result.error;
    return result.value;
  };

  const migrateRecord = (input: unknown): Result<ValidRecord> => {
    if (!isPlainObject(input)) {
      return fail(new CoreError('invalid-record', 'This record is not an object. Check the file or data it came from.'));
    }
    const definition = byName.get(input.type as string);
    if (definition === undefined) return fail(unknownType(input.type));
    const from = input.schema;
    if (typeof from !== 'number' || !Number.isInteger(from) || from < 1) {
      return fail(new CoreError('invalid-record', `This ${definition.name} record has no valid schema number. Correct it and try again.`));
    }
    if (from > definition.schema) return validate(input); // reports newer-record
    // Work on a private deep copy so nothing, including a frozen input, is ever touched.
    let working: Record<string, unknown>;
    try {
      working = structuredClone(input);
    } catch {
      return fail(new CoreError('invalid-record', `This ${definition.name} record holds values that cannot be stored. Correct it and try again.`));
    }
    const { envelope, fields } = splitRecord(working);
    let current = fields;
    for (let step = from; step < definition.schema; step += 1) {
      const migration = definition.migrations[step - 1]!;
      try {
        current = migration.migrate(structuredClone(current));
      } catch (cause) {
        return fail(
          new CoreError(
            'migration-failed',
            `A ${definition.name} record could not be upgraded from schema ${step} to ${step + 1} (${cause instanceof Error ? cause.message : 'unknown reason'}). The original is unchanged. Report this, and do not edit the data.`,
          ),
        );
      }
    }
    return validate({ ...envelope, ...current, schema: definition.schema });
  };

  return {
    names: [...byName.keys()],
    has: (type) => byName.has(type),
    get: (type) => byName.get(type),
    validate,
    parse,
    migrateRecord,
    create(type, fields, options = {}) {
      const definition = byName.get(type);
      if (definition === undefined) throw unknownType(type);
      const envelope = createEnvelope(
        { type, schema: definition.schema, campaignId: options.campaignId ?? null },
        options.source ?? defaultEnvelopeSource,
      );
      return parse({ ...fields, ...envelope });
    },
  };
}
