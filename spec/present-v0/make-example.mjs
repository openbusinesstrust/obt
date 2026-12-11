// Writes example.json (OBT Part 4, Annex A, informative): one call for each binding of Present (HTTP, MCP, A2A), with
// its call base, its call digest (`call_digest`, which the KB-JWT carries as `obt.call`, Part 0 clause 9.1) and the payload of its KB-JWT, each computed by the rules of Part 4 clause 4
// from the call as written here. No key signs anything: the signature of each KB-JWT is a placeholder, and the Business
// Key and the Agent Permit are placeholders whose digests are over the stated text.
// Run: node make-example.mjs            (writes example.json)
//      node make-example.mjs --check    (exit 1 when example.json is not what this script writes)
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sha = (bytes) => createHash('sha256').update(bytes).digest();
const b64u = (bytes) => Buffer.from(bytes).toString('base64url'); // RFC 4648 clause 5, no padding
const utf8 = (s) => Buffer.from(s, 'utf8');

/** RFC 8785 (JCS) for the values this example holds: strings, whole numbers, booleans, null, arrays and objects. */
function jcs(v) {
  if (v === null || typeof v === 'boolean') return JSON.stringify(v);
  if (typeof v === 'number') { if (!Number.isSafeInteger(v)) throw new Error('only whole numbers here'); return String(v); }
  if (typeof v === 'string') return JSON.stringify(v); // RFC 8785 clause 3.2.2.2: the string form of ECMAScript JSON
  if (Array.isArray(v)) return `[${v.map(jcs).join(',')}]`;
  // RFC 8785 clause 3.2.3: members sorted by their names as UTF-16 code units, which is what sort() compares.
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${jcs(v[k])}`).join(',')}}`;
}

/** OBT-PRS-4.2-01: `sha256:` and the base64url, with no padding, of the SHA-256 of the lines, each ended by one LF. */
const obtCall = (lines) => `sha256:${b64u(sha(utf8(lines.map((l) => `${l}\n`).join(''))))}`;
/** OBT-PRS-4.2-05: the last line, the digest of `key` as sent when the KB-JWT is on `permit`; empty otherwise. */
const keyLine = (present) => (present.permit === undefined ? '' : b64u(sha(utf8(present.key))));

const placeholders = [];
function placeholder(name, value, how) { placeholders.push({ name, value, how }); return value; }
const KEY = placeholder('the Business Key of business-key-v0/example-claims.json, as the caller shows it',
  '<the issuer-signed JWT of the Business Key>~<the disclosures it shows>~',
  'the presentation before its KB-JWT (RFC 9901 clause 4.3): the issuer-signed JWT and the disclosures, each ended by ~');
const PERMIT = placeholder("the Agent Permit of the business's outside agent, as the agent shows it",
  '<the JWT of the Agent Permit, signed with the holder key>~<the disclosures it shows>~',
  'the presentation before its KB-JWT, as KEY');
const STEP = placeholder('a deal step the A2A message carries', '<the request R1 of Part 11 Annex A.2, signed with the outside agent\'s permit, in its compact form>',
  'a deal step in its compact form (Part 11 clause 6.1)');
const nonce = (n) => placeholder(`the receiver's nonce of the ${n} call`,
  b64u(sha(utf8(`OBT Part 4 example: the nonce of the ${n} call`)).subarray(0, 16)),
  `128 bits (OBT-PRS-4.3-01): the first 16 bytes of the SHA-256 of the UTF-8 bytes of "OBT Part 4 example: the nonce of the ${n} call", in base64url`);
const IAT = 1799920800; // 2027-01-14T10:00:00Z
const SIG = '<the ES256 signature of the cnf key over the two parts before it>';
const HEADER = { typ: 'kb+jwt', alg: 'ES256' };

/** The KB-JWT of a call: on `permit` when there is one, on `key` otherwise (OBT-PRS-4.1-02). */
function kbJwt(present, aud, n, lines) {
  const shown = present.permit ?? present.key;
  const payload = { iat: IAT, aud, nonce: n, sd_hash: b64u(sha(utf8(shown))), obt: { call: obtCall(lines) } };
  return { on: present.permit === undefined ? 'key' : 'permit', header: HEADER, payload,
    compact: `${b64u(utf8(JSON.stringify(HEADER)))}.${b64u(utf8(JSON.stringify(payload)))}.${SIG}` };
}
const withKb = (present, kb) => (kb.on === 'key' ? { ...present, key: `${present.key}${kb.compact}` } : { ...present, permit: `${present.permit}${kb.compact}` });

// ---- HTTP (OBT-PRS-4.2-02, 5.1) ----
const decide = { seller: { country: 'PT' }, buyer: { country: 'DE', is_business: true, tax_id: 'DE123456789' }, lines: [{ category: 'consulting', net: '1000.00' }] };
const httpBody = JSON.stringify(decide);
const httpPresent = { key: KEY };
// The lines of 4.2-02: ..., the content's digest, the OBT-Step field (none: empty), the OBT-Deal field (none: empty), the key line.
const httpLines = ['obt-call-1', 'http', 'POST', '/vat/v1/decide', b64u(sha(utf8(httpBody))), '', '', keyLine(httpPresent)];
const httpKb = kbJwt(httpPresent, 'https://api.receiver.example', nonce('HTTP'), httpLines);
const http = {
  receiver_id: 'https://api.receiver.example',
  request: {
    method: 'POST',
    target_uri: 'https://api.receiver.example/vat/v1/decide',
    fields: {
      'Content-Type': 'application/json',
      'Content-Digest': `sha-256=:${sha(utf8(httpBody)).toString('base64')}:`,
      'OBT-Key': withKb(httpPresent, httpKb).key,
    },
    content: httpBody,
  },
  call_base: httpLines,
  call_digest: obtCall(httpLines),
  kb_jwt: httpKb,
};

// ---- MCP over Streamable HTTP (OBT-PRS-4.2-03, 5.2) ----
const mcpPresent = { key: KEY };
const mcpParams = (present) => ({ name: 'decide_vat', arguments: decide, _meta: { 'eu.openbusinesstrust/present': present } });
// The digest's params: `key` and `permit` out of the present member; the member out when then empty; `_meta` too.
const mcpDigestParams = { name: 'decide_vat', arguments: decide };
const mcpLines = ['obt-call-1', 'mcp', 'tools/call', jcs(mcpDigestParams), keyLine(mcpPresent)];
const mcpKb = kbJwt(mcpPresent, 'https://mcp.receiver.example/mcp', nonce('MCP'), mcpLines);
const mcp = {
  receiver_id: 'https://mcp.receiver.example/mcp',
  request: { jsonrpc: '2.0', id: 7, method: 'tools/call', params: mcpParams(withKb(mcpPresent, mcpKb)) },
  call_base: mcpLines,
  call_digest: obtCall(mcpLines),
  kb_jwt: mcpKb,
};

// ---- A2A, JSON-RPC binding (OBT-PRS-4.2-04, 5.3): an outside agent, so the KB-JWT is on the permit ----
const EXT = 'https://openbusinesstrust.eu/a2a/present/v0';
const a2aPresent = { key: KEY, permit: PERMIT };
const a2aParams = (entry) => ({
  tenant: 'sales',
  message: { messageId: 'msg-0001', role: 'ROLE_USER', parts: [{ text: 'Our request for a quote: the deal step attached.' }],
    extensions: [EXT], metadata: { [EXT]: entry } },
});
const a2aLines = ['obt-call-1', 'a2a', 'message', jcs(a2aParams({ steps: [STEP] })), keyLine(a2aPresent)];
const a2aKb = kbJwt(a2aPresent, 'https://agents.receiver.example/a2a/v1', nonce('A2A'), a2aLines);
const a2a = {
  receiver_id: 'https://agents.receiver.example/a2a/v1',
  request: { jsonrpc: '2.0', id: 1, method: 'SendMessage', params: a2aParams({ present: withKb(a2aPresent, a2aKb), steps: [STEP] }) },
  call_base: a2aLines,
  call_digest: obtCall(a2aLines),
  kb_jwt: a2aKb,
};

const out = {
  description: 'OBT Part 4 Annex A (informative): one call for each binding, made by make-example.mjs, which computes each call base and call digest by the rules of Part 4 clause 4. The bytes digested are the lines of call_base, each ended by one LF. The signatures are placeholders: no key signs anything here. All names are examples, not real.',
  placeholders,
  http, mcp, a2a,
};
const text = `${JSON.stringify(out, null, 2)}\n`;
const file = join(here, 'example.json');
if (process.argv.includes('--check')) {
  let disk = '';
  try { disk = readFileSync(file, 'utf8'); } catch { /* none yet */ }
  if (disk !== text) { console.error('example.json is not what make-example.mjs makes: run it'); process.exit(1); }
  console.log('ok: example.json is current (HTTP, MCP and A2A calls)');
} else {
  writeFileSync(file, text);
  console.log('wrote example.json (HTTP, MCP and A2A calls)');
}
