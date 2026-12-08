/**
 * A text is read as sent, and a fetched status list as served (Part 3 OBT-RCP-8.3-02, 9.3-01): the checker trims
 * nothing. Over the EXAMPLE fixtures and vectors: the valid receipt, the valid Business Key and a valid Agent Permit,
 * each with seven kinds of white space before and after the text, and before and after its status list token.
 * Nothing is mocked. The work is in asSentRunners.mjs, which a node tool calls too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import * as index from '../src/index.mjs';
import * as permit from '../src/permit.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';
import { readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf, FIXTURES } from './vectorOptions.mjs';
import { runAsSent, WHITE_SPACE, type AsSentFixture } from './asSentRunners.mjs';

interface PermitVector { name: string; permit: string; options: { now: string; key: unknown; act: string; type_metadata_b64url: string; status_lists: Record<string, string> }; expect: { verdict: string } }

function fixtures(): { receipt: AsSentFixture; key: AsSentFixture; permit: AsSentFixture } {
  const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; receipt: string }> };
  const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
  const permits = (JSON.parse(fs.readFileSync(path.join(FIXTURES, 'permit-vectors.json'), 'utf8')) as { vectors: PermitVector[] }).vectors;
  // A permit of the maker's defaults with no KB-JWT, and the inputs of a vector that gives it its list in force.
  const plain = permits.find((v) => v.name === 'a status list that is no token')!;
  const good = permits.find((v) => v.name === 'no tilde')!.options;
  const [uri] = Object.keys(good.status_lists) as [string];
  return {
    receipt: { text: receiptOf(receipts.vectors[0]), statusUri: '', options: optionsOf(receipts.vectors[0], receipts.defaults, checkReceiptClaims) },
    key: { text: keyOf(keys.vectors[0]), statusUri: '', options: keyOptionsOf(keys.vectors[0], keys.defaults, checkKeyClaims) },
    permit: {
      text: plain.permit, statusUri: uri,
      options: { now: new Date(good.now), key: good.key, act: good.act, checkClaims: checkPermitClaims, typeMetadata: Uint8Array.from(Buffer.from(good.type_metadata_b64url, 'base64url')), fetchStatusList: async (u: string) => good.status_lists[u] as string },
    },
  };
}

describe('🔒 a text is read as sent: the checker trims nothing (Part 3 OBT-RCP-8.3-02, 9.3-01)', () => {
  it('seven kinds of white space, before and after: a receipt, a key and a permit are refused at parsing, and a status list served so is not read', async () => {
    expect(WHITE_SPACE.length).toBe(7);
    expect(WHITE_SPACE.every((w) => w.trim() === '')).toBe(true);
    expect(await runAsSent({ index, permit }, fixtures())).toEqual([]);
  });

  it('no fixture that is a text as sent ends with a line end, but the ones that say so by their name', () => {
    const withWhiteSpace = fs.readdirSync(FIXTURES).filter((n) => /\.(sd-jwt|jwt)$/.test(n)).filter((n) => { const t = fs.readFileSync(path.join(FIXTURES, n), 'utf8'); return t !== t.trim(); });
    expect(withWhiteSpace.sort()).toEqual([
      'key-line-end-after.sd-jwt', 'key-shown-line-end-after.sd-jwt', 'key-status-valid-line-end-after.jwt', 'key-tab-before.sd-jwt',
      'receipt-line-end-after.sd-jwt', 'receipt-space-before.sd-jwt', 'status-valid-line-end-after.jwt',
    ]);
  });
});
