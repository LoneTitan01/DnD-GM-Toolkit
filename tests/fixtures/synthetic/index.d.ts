import { z, type StoreMigration } from '../../../packages/core/src/index.js';
/** A synthetic record type at schema 2. Schema 1 had `label`; schema 2 adds `pinned` (default false). */
export declare const syntheticNoteType: {
    readonly name: "syntheticNote";
    readonly schema: 2;
    readonly scope: "campaign";
    readonly fields: z.ZodObject<{
        name: z.ZodString;
        pinned: z.ZodBoolean;
    }, z.core.$strict>;
    readonly migrations: readonly [{
        readonly from: 1;
        readonly migrate: (fields: Record<string, unknown>) => {
            pinned: boolean;
        };
    }];
};
/** Store step from dataVersion 0 to 1: the invented difference is that v0 called the title `label`; v1 calls it `name`. */
export declare const syntheticStoreMigration0to1: StoreMigration;
/** A dataVersion 0 store. Treat as read-only; the migrate functions never change it. */
export declare const syntheticOlderStore: {
    dataVersion: number;
    records: unknown[];
};
