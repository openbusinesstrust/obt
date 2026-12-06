/** The Business Key's data rules (OBT Part 1: Annex A.1, clause 5, Annex A.3), bundled from the one module. */
export function checkKeyClaims(claims: unknown, options?: { issued?: boolean }): { ok: boolean; failures: string[] };
