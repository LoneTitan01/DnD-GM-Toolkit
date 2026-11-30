// Typed errors for the core package. Every error has a stable `code` that code and tests can rely on, and a plain-language
// `message` that tells the person what happened and what to do next. Codes never change meaning once released.

export const CORE_ERROR_CODES = [
  'invalid-record', // a record failed validation (unknown field, wrong type, too long, ...)
  'unknown-type', // a record names a type this version does not know
  'scope-mismatch', // a global type has a campaign id, or a campaign type has none
  'record-needs-migration', // a record is older than the current schema and was validated without migrating
  'newer-record', // a record was saved by a newer schema of its type
  'invalid-data', // the data is not shaped like a store or export (no dataVersion or records)
  'invalid-data-version', // dataVersion is not a whole number from 0 up
  'newer-data', // the data comes from a newer version of the app; refused, nothing changed
  'migration-missing', // there is no migration step for one version
  'migration-failed', // a migration step threw; the original is untouched
  'invalid-definition', // a developer error: a record type or migration list is badly defined
] as const;

export type CoreErrorCode = (typeof CORE_ERROR_CODES)[number];

export interface CoreIssue {
  /** Dotted path to the offending field; empty for the record as a whole. */
  readonly path: string;
  readonly message: string;
}

export class CoreError extends Error {
  readonly code: CoreErrorCode;
  readonly issues: readonly CoreIssue[];

  constructor(code: CoreErrorCode, message: string, issues: readonly CoreIssue[] = []) {
    super(message);
    this.name = 'CoreError';
    this.code = code;
    this.issues = issues;
  }
}

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: CoreError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(error: CoreError): Result<T> {
  return { ok: false, error };
}

/** Unwraps a result, throwing the typed error when it failed. */
export function unwrap<T>(result: Result<T>): T {
  if (result.ok) return result.value;
  throw result.error;
}
