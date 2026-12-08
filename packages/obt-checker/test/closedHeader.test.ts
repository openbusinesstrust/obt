/**
 * The header of each object an issuer seals is closed (Part 3 OBT-RCP-6.1-02 and 6.1-04, 9.3-01 and 9.3-03; Part 1
 * OBT-KEY-6.1-02; Part 2 OBT-PMT-6.1-02): exactly typ, alg, x5c and iat; an issuer's status list exactly alg, typ and x5c. The sealed
 * fixtures with a member more are vectors (vectors.test.ts, keyVectors.test.ts) and uploads (host.test.ts). The rows
 * here read no signature; they are in closedHeaderRunners.mjs, and a node tool runs the same function.
 */
import { describe, it, expect } from 'vitest';
import * as index from '../src/index.mjs';
import { runClosedHeaders } from './closedHeaderRunners.mjs';

describe('🔴 the closed headers', () => {
  it('the two lists, hasExactly, and a header with one member more or less', () => { expect(runClosedHeaders(index)).toEqual([]); });
  it('the types: each list is exact', () => {
    const first: 'alg' = index.SEALED_HEADER[0];
    const last: 'x5c' = index.STATUS_LIST_HEADER[2];
    expect([first, last, index.SEALED_HEADER.length, index.STATUS_LIST_HEADER.length]).toEqual(['alg', 'x5c', 4, 3]);
  });
});
