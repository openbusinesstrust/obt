// The closed headers (src/index.mjs): the two lists of members, hasExactly, and headerProblemOf on a header with one
// member more or one less. No signature is read here: the sealed fixtures with a member more are vectors of
// fixtures/vectors.json and fixtures/key-vectors.json. The package's test (closedHeader.test.ts) and a node tool both
// call this one function. It gives the list of what differs: an empty list is a pass.
const text = (v) => JSON.stringify(v);

export function runClosedHeaders(m) {
  const problems = [];
  const p = (t) => problems.push(t);
  if (text(m.SEALED_HEADER) !== text(['alg', 'iat', 'typ', 'x5c'])) p(`SEALED_HEADER is ${text(m.SEALED_HEADER)}`);
  if (text(m.STATUS_LIST_HEADER) !== text(['alg', 'typ', 'x5c'])) p(`STATUS_LIST_HEADER is ${text(m.STATUS_LIST_HEADER)}`);
  if (!Object.isFrozen(m.SEALED_HEADER) || !Object.isFrozen(m.STATUS_LIST_HEADER)) p('a list of header members is not frozen');

  const rows = [
    ['the members in another order', { x5c: [], typ: 't', alg: 'a' }, ['alg', 'typ', 'x5c'], true],
    ['one member more', { alg: 'a', typ: 't', x5c: [], kid: 'k' }, ['alg', 'typ', 'x5c'], false],
    ['one member less', { alg: 'a', typ: 't' }, ['alg', 'typ', 'x5c'], false],
    ['another member of the same count', { alg: 'a', typ: 't', x5u: 'u' }, ['alg', 'typ', 'x5c'], false],
    ['a member whose name holds a comma', { alg: 'a', 'typ,x5c': 't' }, ['alg', 'typ', 'x5c'], false],
    ['an empty object and an empty list', {}, [], true],
    ['an empty object and a list', {}, ['alg'], false],
    ['the names in another order', { alg: 'a', typ: 't', x5c: [] }, ['x5c', 'alg', 'typ'], true],
    ['a name twice in the list', { alg: 'a', typ: 't' }, ['alg', 'alg'], false],
    ['a member with a symbol for its name', { alg: 'a', typ: 't', x5c: [], [Symbol('kid')]: 'k' }, ['alg', 'typ', 'x5c'], false],
    ['a member that is not enumerable', Object.defineProperty({ alg: 'a', typ: 't', x5c: [] }, 'kid', { value: 'k', enumerable: false }), ['alg', 'typ', 'x5c'], false],
    ['a member the object inherits', Object.assign(Object.create({ kid: 'k' }), { alg: 'a', typ: 't', x5c: [] }), ['alg', 'typ', 'x5c'], false],
    ['a member of the list that the object only inherits', Object.assign(Object.create({ x5c: [] }), { alg: 'a', typ: 't' }), ['alg', 'typ', 'x5c'], false],
    ['an object with no prototype', Object.assign(Object.create(null), { alg: 'a', typ: 't', x5c: [] }), ['alg', 'typ', 'x5c'], true],
    ['a list in the place of the object', ['a'], ['0'], false],
    ['a list in the place of the object, with every name it has', ['a'], ['0', 'length'], false],
    ['null in the place of the object', null, [], false],
    ['a text in the place of the object', 'alg', [], false],
    ['a text in the place of the list', { a: 1 }, 'a', false],
  ];
  for (const [name, object, names, want] of rows) {
    let got;
    try { got = m.hasExactly(object, names); } catch (e) { p(`hasExactly, ${name}: it threw ${String(e).slice(0, 120)}`); continue; }
    if (got !== want) p(`hasExactly, ${name}: ${got}, wanted ${want}`);
  }

  // The header of a receipt, a key or an issuer's permit: null when it holds, a text when it does not.
  const good = { typ: 'dc+sd-jwt', alg: 'ES256', x5c: ['MIIB'], iat: 1799920800 };
  const header = [
    ['the four members', good, true],
    ['a kid', { ...good, kid: 'k' }, false],
    ['a crit', { ...good, crit: ['x'], x: true }, false],
    ['an x5u', { ...good, x5u: 'https://issuer.example/chain' }, false],
    ['an x5t#S256', { ...good, 'x5t#S256': 'abc' }, false],
    ['a jwk', { ...good, jwk: { kty: 'EC' } }, false],
    ['a cty', { ...good, cty: 'json' }, false],
    ['no iat', { typ: 'dc+sd-jwt', alg: 'ES256', x5c: ['MIIB'] }, false],
  ];
  for (const [name, h, holds] of header) {
    let got;
    try { got = m.headerProblemOf({ header: h, payload: { iat: 1799920800 } }); } catch (e) { p(`headerProblemOf, ${name}: it threw ${String(e).slice(0, 120)}`); continue; }
    if (holds ? got !== null : typeof got !== 'string' || got === '') p(`headerProblemOf, ${name}: ${text(got)}`);
  }
  return problems;
}
