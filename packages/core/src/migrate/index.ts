import { CoreError, fail, ok, type Result } from '../errors.js';
import { registry as productionRegistry } from '../schema/types/index.js';
import type { TypeRegistry, ValidRecord } from '../schema/registry.js';

// Store-level and record-level migrations (data-model.md "Versions and migration", FR-038).
//
// A store, or an export file's `dataVersion` and `records` (contracts/export-format.md), carries a `dataVersion`.
// Migration runs entirely in memory on a deep copy: store-level steps in order, then each record's per-type schema
// migrations, then strict validation of every record. The input is never mutated, and any failure returns an error with
// no partial result, so the caller still holds the untouched original. Data from a newer version is refused.

/** The data version this build writes. */
export const CURRENT_DATA_VERSION = 1;

/** One ordered, pure store-level step from `from` to `from + 1`. It takes and returns the full list of records. */
export interface StoreMigration {
  readonly from: number;
  /** Must not mutate its argument (it receives a private copy anyway) and must be deterministic. */
  readonly migrate: (records: unknown[]) => unknown[];
}

/**
 * Production store migrations. Empty: data version 1 is the first. When version 2 ships, append the step from 1 and keep
 * a fixture of version 1 data in tests/fixtures/ (every release keeps one).
 */
export const storeMigrations: readonly StoreMigration[] = [];

export interface VersionedData {
  readonly dataVersion: number;
  readonly records: readonly unknown[];
}

export interface MigrationOptions {
  readonly registry?: TypeRegistry;
  readonly storeMigrations?: readonly StoreMigration[];
  /** Defaults to CURRENT_DATA_VERSION. Tests may use another. */
  readonly currentVersion?: number;
}

export interface MigratedData {
  readonly dataVersion: number;
  readonly records: readonly ValidRecord[];
  readonly fromVersion: number;
  /** True when the data version changed or any record's schema was upgraded. */
  readonly changed: boolean;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Migrates `data` (a store or export body, parsed JSON) to the current version and validates every record.
 * Pure: `data` is never changed, and a failure returns an error and no data.
 */
export function migrateData(data: unknown, options: MigrationOptions = {}): Result<MigratedData> {
  const registry = options.registry ?? productionRegistry;
  const steps = options.storeMigrations ?? storeMigrations;
  const target = options.currentVersion ?? CURRENT_DATA_VERSION;

  if (!isObject(data) || !Array.isArray(data.records)) {
    return fail(new CoreError('invalid-data', 'This data is not a GM Toolkit store or export (it has no records list). Choose a different file.'));
  }
  const from = data.dataVersion;
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 0) {
    return fail(new CoreError('invalid-data-version', 'This data has no valid version number. Choose a different file.'));
  }
  if (from > target) {
    return fail(
      new CoreError(
        'newer-data',
        `This data was saved by a newer version of GM Toolkit (data version ${from}; this app understands up to ${target}). Nothing was changed. Update GM Toolkit, then try again.`,
      ),
    );
  }

  let records: unknown[];
  try {
    records = structuredClone(data.records as unknown[]);
  } catch {
    return fail(new CoreError('invalid-data', 'This data holds values that cannot be stored. Choose a different file.'));
  }

  for (let version = from; version < target; version += 1) {
    const step = steps.find((s) => s.from === version);
    if (step === undefined) {
      return fail(
        new CoreError('migration-missing', `There is no way to upgrade data from version ${version} to ${version + 1}. Nothing was changed. Update GM Toolkit, or restore a newer backup.`),
      );
    }
    try {
      const next = step.migrate(structuredClone(records));
      if (!Array.isArray(next)) throw new Error('the step did not return a list of records');
      records = next;
    } catch (cause) {
      return fail(
        new CoreError(
          'migration-failed',
          `Upgrading data from version ${version} to ${version + 1} failed (${cause instanceof Error ? cause.message : 'unknown reason'}). Nothing was changed. Report this, and do not edit the data.`,
        ),
      );
    }
  }

  const migrated: ValidRecord[] = [];
  let changed = from !== target;
  for (const record of records) {
    const before = isObject(record) ? record.schema : undefined;
    const result = registry.migrateRecord(record);
    if (!result.ok) return fail(result.error);
    if (result.value.schema !== before) changed = true;
    migrated.push(result.value);
  }
  return ok({ dataVersion: target, records: migrated, fromVersion: from, changed });
}

/**
 * Checks that store migrations form an unbroken chain: no duplicates, none at or beyond `target`, and no gaps from the
 * oldest step up to `target - 1`. Throws `invalid-definition`.
 */
export function assertMigrationChain(steps: readonly StoreMigration[], target: number = CURRENT_DATA_VERSION): void {
  const froms = new Set<number>();
  for (const step of steps) {
    if (froms.has(step.from)) throw new CoreError('invalid-definition', `Two store migrations start at version ${step.from}.`);
    if (step.from >= target) throw new CoreError('invalid-definition', `A store migration starts at version ${step.from}, at or beyond ${target}.`);
    froms.add(step.from);
  }
  if (froms.size === 0) return;
  for (let version = Math.min(...froms); version < target; version += 1) {
    if (!froms.has(version)) throw new CoreError('invalid-definition', `No store migration starts at version ${version}.`);
  }
}
