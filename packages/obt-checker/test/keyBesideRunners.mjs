// The checks of the `beside` option of checkKey that the key vectors cannot say (fixtures/key-vectors.json holds the
// rest): the table of places, the caller's own errors, and that the option forgives the holder step ONLY. The
// package's test (keyBeside.test.ts) and a node tool both call this one function. It gives the list of what differs
// from what is wanted: an empty list is a pass.
//   m          the module under test (src/index.mjs)
//   optionsOf  the options of a key vector (test/vectorOptions.mjs keyOptionsOf, with the file's defaults and the rules)
//   keyText    the text of a key file of the fixtures
const PLACES = { step: 'beside a deal step', permit: 'beside an Agent Permit', part: 'in a parts file', standing_step: 'beside a standing deal step', copy: 'in a copy of a note', issued: 'as issued, in the issuer test' };
/** The places where a key that carries a KB-JWT is refused. Beside a deal step OBT-KEY-8-04 is not applied to it. */
const NO_KB = ['permit', 'part', 'standing_step', 'copy', 'issued'];
const NONE = { audience: null, nonce: null };
const notOk = (r) => Object.fromEntries(r.steps.filter((s) => s.ok !== true).map((s) => [s.id, s.code]));
const text = (v) => JSON.stringify(v);

export async function runKeyBeside(m, optionsOf, keyText) {
  const problems = [];
  const p = (t) => problems.push(t);
  if (text(m.KEY_BESIDE) !== text(PLACES)) p(`KEY_BESIDE is ${text(m.KEY_BESIDE)}`);
  if (!Object.isFrozen(m.KEY_BESIDE)) p('KEY_BESIDE is not frozen');
  if (text(m.KEY_BESIDE_NO_KB) !== text(NO_KB)) p(`KEY_BESIDE_NO_KB is ${text(m.KEY_BESIDE_NO_KB)}`);
  if (!Object.isFrozen(m.KEY_BESIDE_NO_KB)) p('KEY_BESIDE_NO_KB is not frozen');

  // The caller's own errors: a place that is no place, and a place with what asks for OBT-KEY-8-04.
  const key = keyText('key-valid.sd-jwt');
  const wrong = [
    ['a place this version does not name', { ...optionsOf(NONE), beside: 'call' }],
    ['an empty place', { ...optionsOf(NONE), beside: '' }],
    ['a place that is a number', { ...optionsOf(NONE), beside: 1 }],
    ['a place that is null', { ...optionsOf(NONE), beside: null }],
    ['a place that is a list', { ...optionsOf(NONE), beside: ['step'] }],
    ['a name every object has', { ...optionsOf(NONE), beside: 'toString' }],
    ['a place in capitals', { ...optionsOf(NONE), beside: 'Step' }],
    ['a place with an audience', { ...optionsOf({ nonce: null }), beside: 'step' }],
    ['a place with a nonce', { ...optionsOf({ audience: null }), beside: 'permit' }],
    ['a place with requireHolderBinding', { ...optionsOf({ ...NONE, require_holder_binding: true }), beside: 'part' }],
    ['a place with requireHolderBinding false', { ...optionsOf(NONE), requireHolderBinding: false, beside: 'part' }],
    ['a place with an empty audience', { ...optionsOf(NONE), audience: '', beside: 'standing_step' }],
    ['a place with an audience that is null', { ...optionsOf(NONE), audience: null, beside: 'step' }],
    ['a place with a nonce that is null', { ...optionsOf(NONE), nonce: null, beside: 'permit' }],
    ['a place with requireHolderBinding null', { ...optionsOf(NONE), requireHolderBinding: null, beside: 'part' }],
  ];
  for (const [name, options] of wrong) {
    try { const r = await m.checkKey(key, options); p(`${name}: no TypeError, the verdict is ${r.verdict}`); } catch (e) {
      if (!(e instanceof TypeError)) p(`${name}: it threw ${String(e).slice(0, 120)}, wanted a TypeError`);
    }
  }

  // The three members given as undefined are members left out: no TypeError, and the answer of the place.
  try {
    const r = await m.checkKey(key, { ...optionsOf(NONE), audience: undefined, nonce: undefined, requireHolderBinding: undefined, beside: 'permit' });
    if (r.verdict !== 'valid' || r.complete !== true) p(`a place with the three members undefined: ${r.verdict}, complete ${r.complete}`);
  } catch (e) { p(`a place with the three members undefined: it threw ${String(e).slice(0, 120)}`); }

  // The option forgives the holder step only: a check with no claim rules, or with no type metadata, is not complete
  // and not relied on (Part 6 OBT-CHK-5.1-04).
  for (const [name, leftOut, step] of [['no claim rules', 'checkClaims', 'claims'], ['no type metadata', 'typeMetadata', 'type']]) {
    for (const place of Object.keys(PLACES)) {
      const options = { ...optionsOf(NONE), beside: place };
      delete options[leftOut];
      let r;
      try { r = await m.checkKey(key, options); } catch (e) { p(`${name}, ${place}: it threw ${String(e).slice(0, 120)}`); continue; }
      const got = { verdict: r.verdict, complete: r.complete, steps: notOk(r) };
      const want = { verdict: 'do_not_rely', complete: false, steps: { [step]: 'not_run', holder: 'not_run' } };
      if (text(got) !== text(want)) p(`${name}, ${place}: ${text(got)}, wanted ${text(want)}`);
    }
  }

  // A key with a last part that is not empty, in a place where it carries no KB-JWT: refused at `parse`, and the check
  // stops there. The last part is a real KB-JWT, the KB-JWT of another key, or a text that is no JWS.
  for (const place of NO_KB) {
    for (const [name, shown] of [['a KB-JWT', keyText('key-shown.sd-jwt')], ['a KB-JWT of another key', keyText('key-shown-by-another-key.sd-jwt')], ['a last part that is no JWS', `${key.trim()}x`]]) {
      let r;
      try { r = await m.checkKey(shown, { ...optionsOf(NONE), beside: place }); } catch (e) { p(`${name}, ${place}: it threw ${String(e).slice(0, 120)}`); continue; }
      const got = { verdict: r.verdict, complete: r.complete, steps: r.steps.map((s) => [s.id, s.ok, s.code]), keyDigest: r.keyDigest, holderBound: r.holderBound, claims: r.claims };
      const want = { verdict: 'not_valid', complete: false, steps: [['parse', false, 'key_binding']], keyDigest: null, holderBound: null, claims: null };
      if (text(got) !== text(want)) p(`${name}, ${place}: ${text(got)}, wanted ${text(want)}`);
      else if (!r.steps[0].detail.includes(PLACES[place])) p(`${name}, ${place}: the detail of the parse step does not name the place`);
    }
    // A text that is no key comes first: `malformed`, as with no place.
    try {
      const r = await m.checkKey('a~b', { ...optionsOf(NONE), beside: place });
      if (text(r.steps.map((s) => [s.id, s.ok, s.code])) !== text([['parse', false, 'malformed']])) p(`a text that is no key, ${place}: ${text(r.steps.map((s) => [s.id, s.code]))}`);
    } catch (e) { p(`a text that is no key, ${place}: it threw ${String(e).slice(0, 120)}`); }
  }
  // The same last part that is no JWS, beside a deal step: 8-04 is not applied there, and the form of the key is
  // still read: `malformed`, as with no place.
  for (const place of Object.keys(PLACES).filter((x) => !NO_KB.includes(x))) {
    try {
      const r = await m.checkKey(`${key.trim()}x`, { ...optionsOf(NONE), beside: place });
      if (text(r.steps.filter((s) => s.id === 'parse').map((s) => [s.ok, s.code])) !== text([[false, 'malformed']])) p(`a last part that is no JWS, ${place}: ${r.verdict} ${text(notOk(r))}, wanted malformed at parse`);
    } catch (e) { p(`a last part that is no JWS, ${place}: it threw ${String(e).slice(0, 120)}`); }
  }

  // What the result says of the holder: no KB-JWT is `false`; one that 8-04 was not applied to is `null`. Never `true`.
  for (const [file, place, bound] of [['key-valid.sd-jwt', 'step', false], ['key-valid.sd-jwt', 'permit', false], ['key-valid.sd-jwt', 'part', false], ['key-valid.sd-jwt', 'standing_step', false], ['key-valid.sd-jwt', 'copy', false], ['key-valid.sd-jwt', 'issued', false],
    ['key-shown.sd-jwt', 'step', null], ['key-shown-by-another-key.sd-jwt', 'step', null]]) {
    let r;
    try { r = await m.checkKey(keyText(file), { ...optionsOf(NONE), beside: place }); } catch (e) { p(`${file}, ${place}: it threw ${String(e).slice(0, 120)}`); continue; }
    if (r.holderBound !== bound) p(`${file}, ${place}: holderBound is ${r.holderBound}, wanted ${bound}`);
    const holder = r.steps.find((s) => s.id === 'holder');
    if (holder === undefined || holder.ok !== null || holder.code !== 'not_run') p(`${file}, ${place}: the holder step is ${text(holder)}`);
    else if (!holder.detail.includes(PLACES[place])) p(`${file}, ${place}: the detail of the holder step does not name the place`);
  }

  // With no place the answer is the one of before: the holder step counts.
  try {
    const r = await m.checkKey(key, optionsOf(NONE));
    if (r.verdict !== 'valid' || r.complete !== false || r.holderBound !== false) p(`with no place: ${r.verdict}, complete ${r.complete}, holderBound ${r.holderBound}`);
  } catch (e) { p(`with no place: it threw ${String(e).slice(0, 120)}`); }
  return problems;
}
