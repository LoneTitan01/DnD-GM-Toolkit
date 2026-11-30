import { z } from 'zod';

// The record envelope from data-model.md Conventions: envelope.id, envelope.type, envelope.schema, envelope.campaignId,
// envelope.createdAt, envelope.updatedAt, envelope.deletedAt and envelope.versions.
//
// A stored record is flat: these envelope fields sit beside the type's own fields (see registry.ts).

export const uuidSchema = z.uuid();

/** ISO 8601 UTC time as produced by `Date.prototype.toISOString`, such as `2026-11-29T10:15:00.000Z`. */
export const isoTimeSchema = z.iso.datetime();

export const envelopeSchema = z.strictObject({
  /** envelope.id: random UUID, assigned on the device. */
  id: uuidSchema,
  /** envelope.type: record type name, such as `campaign`. */
  type: z.string().min(1),
  /** envelope.schema: schema version of this type, a whole number from 1. */
  schema: z.int().min(1),
  /** envelope.campaignId: null for global types. */
  campaignId: uuidSchema.nullable(),
  // envelope.createdAt and envelope.updatedAt are for DISPLAY ONLY. Device clocks can be wrong or changed, so they MUST
  // NEVER be used to decide a conflict, an order of edits or which copy wins. Conflicts use `versions` (server-assigned).
  createdAt: isoTimeSchema,
  updatedAt: isoTimeSchema,
  /** envelope.deletedAt: in the trash when set; purged 30 days later. */
  deletedAt: isoTimeSchema.nullable(),
  /** envelope.versions: last server version of each field, when synced. Empty until the record is synced. */
  versions: z.record(z.string(), z.int().min(0)),
});

export type Envelope = z.infer<typeof envelopeSchema>;

/** Names of the envelope fields. Record types may not reuse them. */
export const ENVELOPE_KEYS: readonly string[] = Object.keys(envelopeSchema.shape);

/** Where time and ids come from. Injected so that tests and commands are deterministic. */
export interface EnvelopeSource {
  readonly now: () => Date;
  readonly newId: () => string;
}

/** Default source: the system clock and `crypto.randomUUID` (read lazily so this module has no load-time globals). */
export const defaultEnvelopeSource: EnvelopeSource = {
  now: () => new Date(),
  newId: () => globalThis.crypto.randomUUID(),
};

export interface NewEnvelopeInput {
  readonly type: string;
  readonly schema: number;
  readonly campaignId: string | null;
}

/** Creates a fresh, live (not deleted) envelope with `createdAt` equal to `updatedAt`. */
export function createEnvelope(input: NewEnvelopeInput, source: EnvelopeSource = defaultEnvelopeSource): Envelope {
  const at = source.now().toISOString();
  return {
    id: source.newId(),
    type: input.type,
    schema: input.schema,
    campaignId: input.campaignId,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    versions: {},
  };
}
