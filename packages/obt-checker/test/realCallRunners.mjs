// The calls with a real Business Key (fixtures/call-real-key.json, and fixtures/call-real-permit.json with an Agent
// Permit of that key; OBT Part 4 clause 4): the package's test (present.test.ts) and a node tool both call these two
// functions. Each gives the list of what differs from what is wanted: an empty list is a pass.
//   real      the file
//   m         the module under test (src/present.mjs)
//   digests   key_digests of fixtures/key-vectors.json
//   checkKey  the receiver's real key check (index.mjs checkKey with the key vectors' options, no audience, no nonce)
const textOf = (v) => JSON.stringify(v, (_k, x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
/** A credential with one character of its KB-JWT's signature changed: what a caller that does not hold the key can send. */
const otherSignature = (v) => { const at = v.lastIndexOf('.') + 11; return `${v.slice(0, at)}${v[at] === 'A' ? 'B' : 'A'}${v.slice(at + 1)}`; };
/** The codes of row (3): a call that gets one did not reach the key check or the permit check (OBT-PRS-6-01). */
const ROW_3 = ['bad_binding', 'wrong_audience', 'bad_nonce'];

export async function runRealCall(real, m, digests, checkKey) {
  const problems = [];
  const p = (t) => problems.push(t);
  if (real.format !== 'obt-call-real-key/v0') p(`the format is ${real.format}`);
  const receiverOf = (taken, asked) => ({
    receiver: real.receiver, now: new Date(real.now * 1000),
    checkKey: async (key) => { const r = await checkKey(key); asked.push(`${r.verdict} ${r.complete} ${r.steps.filter((s) => s.code !== 'ok').map((s) => `${s.id}:${s.code}`).join(',')}`); return r; },
    // Sealed: the header step and the signature step of the receiver's own key check hold (keySealOf makes those two steps).
    keySealed: async (key) => { const r = await checkKey(key); return ['header', 'signature'].every((id) => r.steps.find((s) => s.id === id)?.ok === true); },
    takeNonce: (n) => { taken.push(n); return n === real.nonce ? real.now - 10 : undefined; },
  });
  const run = async (name, call) => {
    const taken = []; const asked = [];
    try { return { got: await m.checkCall(call, receiverOf(taken, asked)), taken, asked }; } catch (e) { p(`${name}: it threw ${String(e).slice(0, 160)}`); return null; }
  };
  // The call as it is: ok, by the real key check (valid; not complete, for the key binding is this check's own row:
  // the key check gets the key with no KB-JWT, so its holder step is not run).
  const whole = await run('the call', real.call);
  if (whole !== null) {
    const want = { ...real.expect, keyDigest: digests[real.key], permitDigest: null };
    if (textOf(whole.got) !== textOf(want)) p(`the call: ${textOf(whole.got)}, wanted ${textOf(want)}`);
    if (textOf(whole.taken) !== textOf([real.nonce])) p(`the call: the nonces taken are ${textOf(whole.taken)}`);
    if (textOf(whole.asked) !== textOf(['valid false holder:not_run'])) p(`the call: the key check answered ${textOf(whole.asked)}`);
  }
  // The base in the file is written by hand in the maker: the code makes the same lines, and their digest.
  try {
    const base = await m.callBaseOf(real.call);
    if (base.ok !== true || textOf(base.lines) !== textOf(real.base)) p(`the call base is ${textOf(base.lines ?? base)}, wanted ${textOf(real.base)}`);
    else if (base.obtCall !== real.expect.obtCall) p(`the call digest is ${base.obtCall}, wanted ${real.expect.obtCall}`);
  } catch (e) { p(`the call base: it threw ${String(e).slice(0, 160)}`); }
  // One changed part of the call at a time: the digest row refuses it. A call with a content, and one more field of OBT.
  const changes = [
    ['one more character in the request target', { ...real.call, target: `${real.call.target}0` }, 'call_changed'],
    ['another method', { ...real.call, method: 'POST' }, 'call_changed'],
    ['a content', { ...real.call, content: new Uint8Array([123, 125]) }, 'call_changed'],
    ['a field that is no field of OBT', { ...real.call, fields: [['Accept', 'application/json'], ...real.call.fields] }, 'ok'],
    ['another receiver', real.call, 'wrong_audience', { receiver: 'https://other-checker.example' }],
    ['five minutes and one second after the nonce was given', real.call, 'bad_nonce', { takeNonce: () => real.now - 301 }],
    ['a nonce that this receiver did not give', real.call, 'bad_nonce', { takeNonce: () => undefined }],
    // The key is no secret: whoever got it can send it again, with a KB-JWT that the holder key did not sign.
    ['the key sent again with a KB-JWT that its holder key did not sign', { ...real.call, fields: real.call.fields.map(([n, v]) => [n, n === 'OBT-Key' ? otherSignature(v) : v]) }, 'bad_binding'],
  ];
  for (const [name, call, code, over] of changes) {
    const taken = []; const asked = [];
    try {
      const got = await m.checkCall(call, { ...receiverOf(taken, asked), ...(over ?? {}) });
      if (got.code !== code) p(`${name}: ${got.code}${got.detail ? ` (${got.detail})` : ''}, wanted ${code}`);
      // Row (3) is read before row (2): the real key check, which reads the network, is not asked for such a call.
      if (asked.length !== (ROW_3.includes(code) ? 0 : 1)) p(`${name}: the key check was asked ${asked.length} time(s) for a call that is ${code}`);
    } catch (e) { p(`${name}: it threw ${String(e).slice(0, 160)}`); }
  }
  return problems;
}

/**
 * The call of an agent with the real Business Key and a real Agent Permit of it.
 *   real      the file (fixtures/call-real-permit.json)
 *   m         the module under test (src/present.mjs)
 *   digests   key_digests of fixtures/key-vectors.json
 *   checks    the receiver's real checks: checkKey (no place named), checkKeyBeside (the key `beside` a permit),
 *             checkKeyNotWhole (a key check with no type metadata), checkPermit (with the business's status list),
 *             checkPermitNoList (the list cannot be read), checkPermitCancelled (the receiver took a cancel note for the
 *             permit), checkPermitOtherKey (the permit check is given another key than the one sub_id names). Each
 *             permit check gets the key result as checkCall hands it.
 */
export async function runRealPermitCall(real, m, digests, checks) {
  const problems = [];
  const p = (t) => problems.push(t);
  if (real.format !== 'obt-call-real-permit/v0') p(`the format is ${real.format}`);
  const want = { ...real.expect, keyDigest: digests[real.key] };
  const notOk = (r) => r.steps.filter((s) => s.code !== 'ok').map((s) => `${s.id}:${s.code}`).join(',');
  const receiverOf = (keyCheck, permitCheck, log) => ({
    receiver: real.receiver, now: new Date(real.now * 1000),
    checkKey: async (key) => { const r = await keyCheck(key); log.push(`key ${r.verdict} ${r.complete} ${notOk(r)}`); return r; },
    ...(permitCheck === null ? {} : { checkPermit: async (permit, key) => { const r = await permitCheck(permit, key); log.push(`permit ${r.verdict} ${notOk(r)}`); return r; } }),
    keySealed: async (key) => { const r = await keyCheck(key); return ['header', 'signature'].every((id) => r.steps.find((s) => s.id === id)?.ok === true); },
    takeNonce: (n) => { log.push(`nonce ${n === real.nonce}`); return n === real.nonce ? real.now - 10 : undefined; },
  });
  const run = async (name, call, keyCheck, permitCheck, over = {}) => {
    const log = [];
    try { return { got: await m.checkCall(call, { ...receiverOf(keyCheck, permitCheck, log), ...over }), log }; } catch (e) { p(`${name}: it threw ${String(e).slice(0, 160)}`); return null; }
  };
  // The permit check of a receiver gets the permit with no KB-JWT and is asked no act: those two steps are not run.
  const PERMIT_OK = 'permit valid act:not_run,holder:not_run';

  // The call as it is: ok. With the place named, the key check is complete; with no place it lacks the key binding
  // alone. Both are a whole check of the key for the permit and for the call.
  for (const [name, keyCheck, keyLine] of [['the key check names the place', checks.checkKeyBeside, 'key valid true holder:not_run'], ['the key check names no place', checks.checkKey, 'key valid false holder:not_run']]) {
    const r = await run(name, real.call, keyCheck, checks.checkPermit);
    if (r === null) continue;
    if (textOf(r.got) !== textOf(want)) p(`${name}: ${textOf(r.got)}, wanted ${textOf(want)}`);
    if (textOf(r.log) !== textOf(['nonce true', keyLine, PERMIT_OK])) p(`${name}: the receiver was asked ${textOf(r.log)}`);
  }
  // The base in the file is written by hand in the maker: the code makes the same lines, and their digest.
  try {
    const base = await m.callBaseOf(real.call);
    if (base.ok !== true || textOf(base.lines) !== textOf(real.base)) p(`the call base is ${textOf(base.lines ?? base)}, wanted ${textOf(real.base)}`);
    else if (base.obtCall !== real.expect.obtCall) p(`the call digest is ${base.obtCall}, wanted ${real.expect.obtCall}`);
  } catch (e) { p(`the call base: it threw ${String(e).slice(0, 160)}`); }

  // One thing changed at a time. [name, call, key check, permit check, code, word, what the receiver was asked]
  const fields = (change) => real.call.fields.map(([n, v]) => [n, change[n] === undefined ? v : change[n](v)]);
  const KEY_OK = 'key valid true holder:not_run';
  const rows = [
    ['one more character in the request target', { ...real.call, target: `${real.call.target}0` }, checks.checkKeyBeside, checks.checkPermit, 'call_changed', 'final', ['nonce true', KEY_OK, PERMIT_OK]],
    ['another deal in OBT-Deal', { ...real.call, fields: fields({ 'OBT-Deal': () => 'YW5vdGhlci1kZWFsLWlkLQ' }) }, checks.checkKeyBeside, checks.checkPermit, 'call_changed', 'final', ['nonce true', KEY_OK, PERMIT_OK]],
    ['no OBT-Deal', { ...real.call, fields: real.call.fields.filter(([n]) => n !== 'OBT-Deal') }, checks.checkKeyBeside, checks.checkPermit, 'call_changed', 'final', ['nonce true', KEY_OK, PERMIT_OK]],
    // Row (3) is read before row (2): for a call whose KB-JWT fails, neither the key check nor the permit check is asked.
    // 6-03: and its nonce is not taken: a nonce is spent only by a call that passes the signature and the audience.
    ['another receiver', real.call, checks.checkKeyBeside, checks.checkPermit, 'wrong_audience', 'final', [], { receiver: 'https://other-checker.example' }],
    ['the key and the permit sent again with a KB-JWT that the agent\'s key did not sign', { ...real.call, fields: fields({ 'OBT-Permit': otherSignature }) }, checks.checkKeyBeside, checks.checkPermit, 'bad_binding', 'final', []],
    ['a nonce that this receiver did not give', real.call, checks.checkKeyBeside, checks.checkPermit, 'bad_nonce', 'again', [], { takeNonce: () => undefined }],
    // A receiver that takes no permit: the key is checked, the permit is not.
    ['a receiver that takes no permit', real.call, checks.checkKeyBeside, null, 'bad_permit', 'final', ['nonce true', KEY_OK]],
    // The business's status list cannot be read: the permit is not relied on, and the caller may try again.
    ['the status list of the permits cannot be read', real.call, checks.checkKeyBeside, checks.checkPermitNoList, 'bad_permit', 'again', ['nonce true', KEY_OK, 'permit do_not_rely status:unreachable,act:not_run,holder:not_run']],
    // 6-02: a permit the business cancelled is never valid again (Part 2 OBT-PMT-9-01), and a permit of another key
    // never becomes one of this key: the word is `final`, though the permit check answers `do_not_rely`.
    ['a permit the business cancelled, by a cancel note the receiver took', real.call, checks.checkKeyBeside, checks.checkPermitCancelled, 'bad_permit', 'final', ['nonce true', KEY_OK, 'permit do_not_rely status:permit_cancelled,act:not_run,holder:not_run']],
    ['a permit whose check is given another key than the one it names', real.call, checks.checkKeyBeside, checks.checkPermitOtherKey, 'bad_permit', 'final', ['nonce true', KEY_OK, 'permit do_not_rely anchor:wrong_key']],
    // A key check that left out a step (no type metadata): the call does not rest on it, and the permit is not asked.
    ['a key check with no type metadata', real.call, checks.checkKeyNotWhole, checks.checkPermit, 'bad_key', 'again', ['nonce true', 'key do_not_rely false type:not_run,holder:not_run']],
  ];
  for (const [name, call, keyCheck, permitCheck, code, word, asked, over] of rows) {
    const r = await run(name, call, keyCheck, permitCheck, over);
    if (r === null) continue;
    if (r.got.code !== code || r.got.word !== word) p(`${name}: ${r.got.code} ${r.got.word}${r.got.detail ? ` (${r.got.detail})` : ''}, wanted ${code} ${word}`);
    if (textOf(r.log) !== textOf(asked)) p(`${name}: the receiver was asked ${textOf(r.log)}, wanted ${textOf(asked)}`);
  }
  // The same key check that is not whole, handed to the permit check with no call: the permit is not relied on.
  const keyText = real.call.fields.find(([n]) => n === 'OBT-Key')[1];
  const permitText = real.call.fields.find(([n]) => n === 'OBT-Permit')[1];
  const permitShown = permitText.slice(0, permitText.lastIndexOf('~') + 1);
  // That key check says do_not_rely (OBT-CHK-5.1-04): the permit fails with its key.
  try {
    const r = await checks.checkPermit(permitShown, await checks.checkKeyNotWhole(keyText));
    if (r.verdict !== 'do_not_rely' || notOk(r) !== 'anchor:key_not_valid') p(`the permit on a key check with no type metadata: ${r.verdict} ${notOk(r)}, wanted do_not_rely anchor:key_not_valid`);
  } catch (e) { p(`the permit on a key check with no type metadata: it threw ${String(e).slice(0, 160)}`); }
  // A checker of before that rule said `valid` for the same check, with `complete` false: the permit reads its steps.
  const older = async (key) => {
    const r = await checks.checkKeyNotWhole(key);
    return { verdict: 'valid', keyDigest: r.keyDigest, claims: r.claims, steps: r.steps, complete: r.complete };
  };
  try {
    const r = await checks.checkPermit(permitShown, await older(keyText));
    if (r.verdict !== 'do_not_rely' || notOk(r) !== 'anchor:key_not_complete') p(`the permit on a key check of before, with no type metadata: ${r.verdict} ${notOk(r)}, wanted do_not_rely anchor:key_not_complete`);
  } catch (e) { p(`the permit on a key check of before, with no type metadata: it threw ${String(e).slice(0, 160)}`); }
  // That answer with a `complete` that is false at its first read and true after (a getter): each check reads it once,
  // so the first answer counts. The receiver here does not read `complete` itself.
  const turning = async (key) => {
    const r = await older(key);
    let reads = 0;
    return { verdict: r.verdict, keyDigest: r.keyDigest, claims: r.claims, steps: r.steps, get complete() { reads += 1; return reads > 1; } };
  };
  try {
    const r = await checks.checkPermit(permitShown, await turning(keyText));
    if (r.verdict !== 'do_not_rely' || notOk(r) !== 'anchor:key_not_complete') p(`the permit on a key result whose complete turns true at the second read: ${r.verdict} ${notOk(r)}, wanted do_not_rely anchor:key_not_complete`);
  } catch (e) { p(`the permit on a key result whose complete turns true: it threw ${String(e).slice(0, 160)}`); }
  try {
    const got = await m.checkCall(real.call, { ...receiverOf(checks.checkKeyBeside, checks.checkPermit, []), checkKey: turning });
    if (got.code !== 'bad_key' || got.word !== 'again') p(`the call on a key result whose complete turns true at the second read: ${got.code} ${got.word}, wanted bad_key again`);
  } catch (e) { p(`the call on a key result whose complete turns true: it threw ${String(e).slice(0, 160)}`); }
  return problems;
}
