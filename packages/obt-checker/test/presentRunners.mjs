// DRAFT. The one runner of the Present vectors (fixtures/present-vectors.json, OBT Part 4): the package's test
// (present.test.ts) and the node tool of the draft folder both call these functions, so both run the same check.
// Each function gives the list of what differs from the vector's expectation: an empty list is a pass.
// `m` is the module under test (src/present.mjs).

const bytesOf = (b64u) => new Uint8Array(Buffer.from(b64u, 'base64url'));
/** A value with the members of each object in one order, as a text: two values are the same when their texts are. */
const textOf = (v) => JSON.stringify(v, (_k, x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const same = (a, b) => textOf(a) === textOf(b);
const show = (v) => { const t = textOf(v) ?? String(v); return t.length > 160 ? `${t.slice(0, 160)}...` : t; };
/** The detail of a refusal: one line of visible ASCII, at most 200 characters. */
const DETAIL = /^[\x20-\x7E]{1,200}$/u;

/** The call of a vector as checkCall takes it: bytes in base64url become bytes. */
export function callOf(c) {
  if (c === null || typeof c !== 'object') return c;
  const { content_b64u, request_b64u, ...rest } = c;
  return { ...rest, ...(content_b64u === undefined ? {} : { content: bytesOf(content_b64u) }), ...(request_b64u === undefined ? {} : { request: bytesOf(request_b64u) }) };
}

/** The options of a vector, with what the check asked of the receiver's own parts written down in `asked`. */
function optionsOf(v, store, asked, keyResult = v.keyResult) {
  return {
    receiver: v.receiver,
    now: new Date(v.now * 1000),
    checkKey: async (shown) => { asked.key.push(shown); return keyResult; },
    // `needs`: the receiver's ask (version 1, draft): the members of a Business Key that a call must show.
    ...(v.needs === undefined ? {} : { needs: v.needs }),
    ...(v.takesPermit === false ? {} : { checkPermit: async (shown, result) => { asked.permit.push(shown); asked.permitKey.push(result === keyResult); return v.permitResult; } }),
    // The stand-in key is sealed by a listed issuer unless the vector says no (`keySealed: false`): 6-03.
    keySealed: async () => v.keySealed !== false,
    takeNonce: (nonce) => { asked.nonces.push(nonce); const at = store.get(nonce); store.delete(nonce); return at; },
    // A read of the store that takes nothing (6-02: is the caller's clock behind?). It is not a take: not in `asked`.
    // `peek: "throws"`: that read fails (6-02: the word stays `again`).
    peekNonce: v.peek === 'throws' ? async () => { throw new Error('the store cannot be read'); } : (nonce) => store.get(nonce),
  };
}

/** What differs between one answer of checkCall and its expectation. */
function compare(got, expect, asked, taint, problems, label) {
  const p = (text) => problems.push(`${label}${text}`);
  if (got === null || typeof got !== 'object') { p(`the answer is ${show(got)}`); return; }
  if (got.code !== expect.code) p(`code ${got.code}, wanted ${expect.code}${got.detail ? ` (${got.detail})` : ''}`);
  if (expect.code === 'ok') {
    if (!same(got, expect.answer)) p(`the answer is ${show(got)}, wanted ${show(expect.answer)}`);
  } else {
    if (got.ok !== false) p(`ok is ${show(got.ok)}, wanted false`);
    if (got.rule !== expect.rule) p(`rule ${got.rule}, wanted ${expect.rule}`);
    if (got.word !== expect.word) p(`word ${got.word}, wanted ${expect.word}`);
    if (typeof got.detail !== 'string' || !DETAIL.test(got.detail)) p(`the detail is not one line of at most 200 visible ASCII characters: ${show(got.detail)}`);
    else if (taint !== undefined && got.detail.includes(taint)) p('the detail holds a text of the caller\'s choosing');
    // `member_not_shown` also names the members of the ask that the key does not show (`missing`); no other refusal has more.
    const members = expect.code === 'member_not_shown' ? ['code', 'detail', 'missing', 'ok', 'rule', 'word'] : ['code', 'detail', 'ok', 'rule', 'word'];
    if (!same(Object.keys(got).sort(), members)) p(`a refusal has the members ${Object.keys(got).sort().join(', ')}`);
    if (expect.code === 'member_not_shown' && !same(got.missing, expect.missing)) p(`missing ${show(got.missing)}, wanted ${show(expect.missing)}`);
  }
  if (!same(asked.key, expect.keyAsked === null ? [] : [expect.keyAsked])) p(`the key check was asked ${asked.key.length} time(s)${asked.key.length ? `, with ${show(asked.key[0])}` : ''}; wanted ${expect.keyAsked === null ? 'none' : show(expect.keyAsked)}`);
  if (!same(asked.permit, expect.permitAsked === null ? [] : [expect.permitAsked])) p(`the permit check was asked ${asked.permit.length} time(s); wanted ${expect.permitAsked === null ? 'none' : 'one, with the permit and no KB-JWT'}`);
  if (asked.permitKey.some((x) => x !== true)) p('the permit check did not get the result of the key check');
  if (!same(asked.nonces, expect.noncesAsked)) p(`the store was asked for ${show(asked.nonces)}, wanted ${show(expect.noncesAsked)}`);
}

/** One vector of `vectors`: checkCall, then the same call again when the vector has `again`, then callBaseOf. */
export async function runPresentVector(v, m) {
  const problems = [];
  const store = new Map(Object.entries(v.nonces));
  const call = callOf(v.call);
  let asked = { key: [], permit: [], permitKey: [], nonces: [] };
  let got;
  try { got = await m.checkCall(call, optionsOf(v, store, asked)); } catch (e) { return [`checkCall threw: ${String(e).slice(0, 200)}`]; }
  compare(got, v.expect, asked, v.taint, problems, '');
  if (v.again !== undefined) {
    asked = { key: [], permit: [], permitKey: [], nonces: [] };
    try { got = await m.checkCall(call, optionsOf(v, store, asked, v.again.keyResult ?? v.keyResult)); } catch (e) { return [...problems, `the second checkCall threw: ${String(e).slice(0, 200)}`]; }
    compare(got, v.again.expect, asked, v.taint, problems, 'the second time: ');
  }
  // The call base: a caller makes it before it signs, so it does not read the KB-JWT.
  let base;
  try { base = await m.callBaseOf(call); } catch (e) { return [...problems, `callBaseOf threw: ${String(e).slice(0, 200)}`]; }
  if (base.code !== undefined ? base.code !== v.expect.base : v.expect.base !== 'ok') problems.push(`callBaseOf gives ${base.ok === true ? 'a call base' : base.code}, wanted ${v.expect.base}`);
  if (v.expect.lines !== undefined) {
    if (!same(base.lines, v.expect.lines)) problems.push(`the call base is ${show(base.lines)}, wanted ${show(v.expect.lines)}`);
    if (v.expect.obtCall !== undefined && base.obtCall !== v.expect.obtCall) problems.push(`the call digest is ${base.obtCall}, wanted ${v.expect.obtCall}`);
    let digest;
    try { digest = await m.callDigestOf(v.expect.lines); } catch (e) { digest = `a throw: ${String(e).slice(0, 120)}`; }
    if (v.expect.obtCall !== undefined && digest !== v.expect.obtCall) problems.push(`callDigestOf gives ${digest}, wanted ${v.expect.obtCall}`);
  }
  return problems;
}

/** One row of `throws`: the receiver's own error is a TypeError, never an answer. */
export async function runPresentThrow(v, m) {
  const asked = { key: [], permit: [], permitKey: [], nonces: [] };
  const options = optionsOf(v, new Map(Object.entries(v.nonces)), asked);
  for (const name of v.omit ?? []) delete options[name];
  Object.assign(options, v.raw ?? {});
  if (v.raw?.now !== undefined && typeof v.raw.now === 'object') options.now = new Date(v.raw.now.date);
  const call = v.call_raw !== undefined ? v.call_raw : callOf(v.call);
  try {
    const got = await m.checkCall(call, options);
    return [`checkCall gave ${show(got)}, wanted a TypeError`];
  } catch (e) {
    return e instanceof TypeError ? [] : [`checkCall threw ${String(e).slice(0, 200)}, wanted a TypeError`];
  }
}

/** One row of `receiver_ids`. */
export function runReceiverId(row, m) {
  let problem;
  try { problem = m.receiverIdProblem(row.binding, row.id); } catch (e) { return [`receiverIdProblem threw: ${String(e).slice(0, 200)}`]; }
  if (problem !== null && (typeof problem !== 'string' || !DETAIL.test(problem))) return [`the problem is not one line of visible ASCII: ${show(problem)}`];
  return (problem === null) === row.ok ? [] : [`${show(row.id)} for ${row.binding}: ${problem === null ? 'in its form' : problem}, wanted ${row.ok ? 'in its form' : 'a problem'}`];
}

/** One row of `deal_ids`: the form of a `deal`. */
export function runDealId(row, m) {
  let got;
  try { got = m.isDeal(row.value); } catch (e) { return [`isDeal threw: ${String(e).slice(0, 200)}`]; }
  return got === row.ok ? [] : [`isDeal(${show(row.value)}) is ${show(got)}, wanted ${row.ok}`];
}

/** One row of `kb_claims`: what a caller signs. */
export async function runKbClaims(row, m) {
  let got;
  try { got = await m.kbClaimsFor(callOf(row.call), { aud: row.aud, nonce: row.nonce, iat: row.iat }); } catch (e) {
    if (row.expect.throws) return e instanceof TypeError ? [] : [`kbClaimsFor threw ${String(e).slice(0, 200)}, wanted a TypeError`];
    return [`kbClaimsFor threw: ${String(e).slice(0, 200)}`];
  }
  if (row.expect.throws) return [`kbClaimsFor gave ${show(got)}, wanted a TypeError`];
  return same(got, row.expect.claims) ? [] : [`the claims are ${show(got)}, wanted ${show(row.expect.claims)}`];
}

/**
 * One row of `nonce_store`: the ops in their order, each with what it gives. The store's random source gives the bytes
 * that the row names, in their order: 32 for the first key (`key`), 16 for each give, 32 for each replaceKey. A take
 * and a size may name the time of their own.
 */
export async function runNonceStore(row, m) {
  let t = 0;
  const source = [bytesOf(row.key)];
  const store = m.makeNonceStore({ now: () => t, random: (n) => { const b = source.shift(); if (b === undefined || b.length !== n) throw new Error(`the store asked for ${n} random bytes`); return b; }, ...(row.max === undefined ? {} : { max: row.max }) });
  const got = [];
  for (const [op, a, b] of row.ops) {
    if (op === 'give') { t = a; source.push(bytesOf(b)); got.push(await store.give()); }
    else if (op === 'take') { if (b !== undefined) t = b; got.push((await store.take(a)) ?? null); }
    else if (op === 'peek') { if (b !== undefined) t = b; got.push((await store.peek(a)) ?? null); }
    else if (op === 'size') { if (a !== undefined) t = a; got.push(store.size); }
    else if (op === 'replaceKey') { t = a; source.push(bytesOf(b)); got.push(store.replaceKey() ?? null); }
    else return [`no such op: ${op}`];
  }
  const problems = same(got, row.expect) ? [] : [`the store gave ${show(got)}, wanted ${show(row.expect)}`];
  if (source.length !== 0) problems.push(`the store did not ask for ${source.length} of the random values of the row`);
  return problems;
}

/** The codes with their rows, and the constants, against the file's own tables (written by hand in the maker). */
export function runPresentTables(file, m) {
  const problems = [];
  if (!same(m.CALL_CODES, file.codes)) problems.push(`CALL_CODES is ${show(m.CALL_CODES)}, wanted ${show(file.codes)}`);
  for (const [name, value] of Object.entries(file.constants)) if (m[name] !== value) problems.push(`${name} is ${show(m[name])}, wanted ${show(value)}`);
  const seen = new Set(file.vectors.flatMap((v) => [v.expect.code, ...(v.again ? [v.again.expect.code] : [])]));
  // Each refusal names ONE row, and it is a row that the table names for its code (a code may come from two rows).
  for (const v of file.vectors) {
    for (const e of [v.expect, ...(v.again ? [v.again.expect] : [])]) {
      if (e.code === 'ok') continue;
      const rows = typeof file.codes[e.code] === 'string' ? file.codes[e.code].split(' or ') : [];
      if (!rows.includes(e.rule)) problems.push(`${v.name}: the row ${e.rule} is no row of ${e.code} (${rows.join(', ')})`);
    }
  }
  for (const code of Object.keys(file.codes)) if (!seen.has(code)) problems.push(`no vector has the code ${code}`);
  const names = [...file.vectors, ...file.throws, ...file.kb_claims, ...file.nonce_store].map((v) => v.name);
  if (new Set(names).size !== names.length) problems.push('a name is twice in the file');
  return problems;
}
