import { createTypeRegistry, type RecordTypeDefinition } from '../registry.js';

// THE list of production record types. To add a type: create `schema/types/<name>.ts` that exports a
// `defineRecordType({...})` constant, import it here, and add it to the array below. Nothing else needs to change.

export const recordTypes: readonly RecordTypeDefinition[] = [
  // campaign (T043), reference types (T051) and the rest are added here, one line each.
];

/** The registry of every production record type. */
export const registry = createTypeRegistry(recordTypes);
