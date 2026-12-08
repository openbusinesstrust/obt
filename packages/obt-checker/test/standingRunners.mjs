// The status entry of a standing step on its seller's list (Part 11 OBT-TRM-10-02 to 10-06; src/standing.mjs). The
// lists are made here, with keys of this run that are thrown away: a Token Status List token of 4 bits per entry,
// signed with the seller's holder key. The package's test (standing.test.ts) and a node tool both call this one
// function. It gives the list of what differs: an empty list is a pass.
//
// `m`: the module (standing.mjs). `deflate`: bytes => zlib bytes (node:zlib deflateSync). `receiptLists`: status lists
// of the example fixtures that ANOTHER program made (the issuer's own), each { token, idx, value }: they hold this
// file's own writer of 4-bit entries to the layout of a list that it did not write.
const enc = new TextEncoder();
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
const part = (v) => b64u(enc.encode(JSON.stringify(v)));
const text = (v) => JSON.stringify(v);

/** `values` (each 0 to 15) as a list of 4 bits per entry: entry i in the byte i / 2, the low half first. */
export function fourBitList(values) {
  const bytes = new Uint8Array(Math.ceil(values.length / 2));
  values.forEach((v, i) => { bytes[i >> 1] |= (v & 0x0f) << ((i & 1) * 4); });
  return bytes;
}

export async function runStanding(m, { deflate, inflate, receiptLists, subtle = globalThis.crypto.subtle }) {
  const problems = [];
  const p = (t) => problems.push(t);
  const { standingStatusAt, STANDING_STATUS_BITS, STANDING_IN_FORCE } = m;
  if (STANDING_STATUS_BITS !== 4 || STANDING_IN_FORCE !== 0) p('the two constants are not 4 and 0');

  // ---- this file's writer of entries against lists that the issuer's own program made ----
  for (const f of receiptLists) {
    const list = JSON.parse(Buffer.from(f.token.split('.')[1], 'base64url').toString('utf8')).status_list;
    const raw = inflate(Buffer.from(list.lst, 'base64url'));
    const mine = fourBitList(Array.from({ length: raw.length * 2 }, (_, i) => (i === f.idx ? f.value : 0)));
    if (list.bits !== 4 || Buffer.compare(Buffer.from(raw), Buffer.from(mine)) !== 0) p(`the example list with ${f.value} at ${f.idx} is not what this file's writer makes`);
  }

  const seller = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const other = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwkOf = async (k) => { const j = await subtle.exportKey('jwk', k.publicKey); return { kty: j.kty, crv: j.crv, x: j.x, y: j.y }; };
  const KEY = await jwkOf(seller);
  const URI = 'https://seller.example/obt/standing/1';
  const T = 1801000000;
  const VALUES = [0, 1, 12, 3, 0, 15, 2, 0];
  /** A list token. `o`: what differs from a good list of VALUES, issued 60 seconds before T, for one hour. */
  const listOf = async (o = {}) => {
    const iat = o.iat ?? T - 60;
    const header = o.header ?? { alg: 'ES256', typ: 'statuslist+jwt' };
    const payload = { sub: o.sub ?? URI, iat, exp: o.exp ?? iat + 3600, ttl: o.ttl ?? 3600, status_list: { bits: o.bits ?? 4, lst: o.lst ?? b64u(deflate(o.raw ?? fourBitList(o.values ?? VALUES))) } };
    if (o.payload) o.payload(payload);
    const input = `${part(header)}.${part(payload)}`;
    const sig = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, (o.by ?? seller).privateKey, enc.encode(input)));
    return `${input}.${b64u(sig)}`;
  };
  const statusOf = (idx, uri = URI) => ({ status_list: { idx, uri } });
  const ask = (token, o = {}) => standingStatusAt(token, { status: 'status' in o ? o.status : statusOf(o.idx ?? 0), publicKey: 'publicKey' in o ? o.publicKey : KEY, at: o.at ?? T, subtle });
  const want = async (name, got, inForce, value, times, ttl = 3600) => {
    let r;
    try { r = await got; } catch (e) { p(`${name}: it threw ${String(e).slice(0, 140)}`); return; }
    const shape = Object.keys(r).sort().join(',');
    if (shape !== 'detail,exp,iat,inForce,ttl,value') p(`${name}: the answer has the members ${shape}`);
    // The list's own `ttl` (every list of this file states 3600) exactly when the list was read as the seller's.
    if (r.ttl !== (r.iat === null ? null : ttl)) p(`${name}: ttl ${r.ttl} beside iat ${r.iat}, wanted ${ttl}`);
    if (r.inForce !== inForce || r.value !== value) p(`${name}: inForce ${text(r.inForce)}, value ${text(r.value)}; wanted ${text(inForce)}, ${text(value)}`);
    if (typeof r.detail !== 'string' || r.detail === '') p(`${name}: no detail`);
    if (times !== undefined && (r.iat !== times[0] || r.exp !== times[1])) p(`${name}: iat ${r.iat}, exp ${r.exp}; wanted ${times[0]}, ${times[1]}`);
    return r;
  };

  // ---- 10-03, 10-05: each entry of a list in force ----
  const good = await listOf();
  for (const [idx, v] of VALUES.entries()) await want(`entry ${idx} (0x${v.toString(16)}) of a list in force`, ask(good, { idx }), v === 0, v, [T - 60, T + 3540]);
  // ---- 10-05: "its iat passed, its exp not" ----
  await want('at the second of its iat', ask(good, { at: T - 60 }), true, 0, [T - 60, T + 3540]);
  await want('one second before its iat: a list issued later does not count, though it shows 0x00', ask(good, { at: T - 61 }), null, null, [T - 60, T + 3540]);
  await want('a list issued after the time asked that shows 0x01', ask(good, { at: T - 61, idx: 1 }), null, null, [T - 60, T + 3540]);
  await want('one second before its exp', ask(good, { at: T + 3539 }), true, 0, [T - 60, T + 3540]);
  await want('at the second of its exp: expired', ask(good, { at: T + 3540 }), null, null, [T - 60, T + 3540]);
  await want('long after its exp', ask(good, { at: T + 86400, idx: 1 }), null, null, [T - 60, T + 3540]);
  // ---- 10-02: the list itself ----
  await want('signed with another key', ask(await listOf({ by: other })), null, null, [null, null]);
  await want('read with another key', ask(good, { publicKey: await jwkOf(other) }), null, null, [null, null]);
  await want('read with no key', ask(good, { publicKey: null }), null, null, [null, null]);
  await want('read with a key that is no key', ask(good, { publicKey: { kty: 'EC', crv: 'P-256', x: 'AA', y: 'AA' } }), null, null, [null, null]);
  for (const bits of [1, 2, 8]) await want(`a list of ${bits} bit(s) per entry`, ask(await listOf({ bits })), null, null, [null, null]);
  await want('a header with x5c', ask(await listOf({ header: { alg: 'ES256', typ: 'statuslist+jwt', x5c: ['MIIB'] } })), null, null, [null, null]);
  await want('a header with a kid', ask(await listOf({ header: { alg: 'ES256', typ: 'statuslist+jwt', kid: '1' } })), null, null, [null, null]);
  await want('another typ', ask(await listOf({ header: { alg: 'ES256', typ: 'JWT' } })), null, null, [null, null]);
  await want('another alg in the header', ask(await listOf({ header: { alg: 'ES384', typ: 'statuslist+jwt' } })), null, null, [null, null]);
  await want('a list of another address (sub)', ask(await listOf({ sub: 'https://seller.example/obt/standing/2' })), null, null, [null, null]);
  await want('the step names another address', ask(good, { status: statusOf(0, 'https://seller.example/obt/standing/2') }), null, null, [null, null]);
  // A list with no `sub`, and a step whose entry names no address: "the list of no address" is no list of the step.
  await want('a list with no sub, for a step with no address', ask(await listOf({ payload: (x) => { delete x.sub; } }), { status: { status_list: { idx: 0 } } }), null, null, [null, null]);
  await want('a life of two hours', ask(await listOf({ exp: T - 60 + 7200 })), true, 0, [T - 60, T + 7140]);
  await want('a life of two hours and one second', ask(await listOf({ exp: T - 60 + 7201 })), null, null, [null, null]);
  // A short list, for a fast end of an offer: five minutes, kept for at most 60 seconds. The ttl is never more than the life.
  await want('a list of five minutes with a ttl of 60 seconds', ask(await listOf({ exp: T - 60 + 300, ttl: 60 })), true, 0, [T - 60, T + 240], 60);
  await want('a list whose ttl is its whole life', ask(await listOf({ exp: T - 60 + 300, ttl: 300 })), true, 0, [T - 60, T + 240], 300);
  await want('a list whose ttl is one second more than its life', ask(await listOf({ exp: T - 60 + 300, ttl: 301 })), null, null, [null, null]);
  await want('a list of ten minutes with a ttl of one hour', ask(await listOf({ exp: T - 60 + 600 })), null, null, [null, null]);
  await want('an expired list whose ttl is more than its life', ask(await listOf({ exp: T - 60 + 300 }), { at: T + 1000 }), null, null, [null, null]);
  await want('an exp that is its iat', ask(await listOf({ iat: T, exp: T })), null, null, [null, null]);
  await want('no ttl', ask(await listOf({ payload: (x) => { delete x.ttl; } })), null, null, [null, null]);
  await want('a ttl of 0', ask(await listOf({ payload: (x) => { x.ttl = 0; } })), null, null, [null, null]);
  await want('an iat with a fraction', ask(await listOf({ payload: (x) => { x.iat = T - 60.5; } })), null, null, [null, null]);
  await want('no status_list', ask(await listOf({ payload: (x) => { delete x.status_list; } })), null, null, [null, null]);
  await want('a list that is not compressed', ask(await listOf({ lst: b64u(enc.encode('not zlib')) })), null, null, [null, null]);
  // ---- the index ----
  await want('the last entry of the list', ask(good, { idx: 7 }), true, 0, [T - 60, T + 3540]);
  await want('an index one past the list', ask(good, { idx: 8 }), null, null, [null, null]);
  await want('an index far past the list', ask(good, { idx: 4294967295 }), null, null, [null, null]);
  await want('a list of an odd number of entries is a whole number of bytes: entry 8 of nine', ask(await listOf({ values: [...VALUES, 1] }), { idx: 8 }), false, 1);
  // ---- what the standing step names ----
  for (const [name, status] of [['no status', undefined], ['a status that is a text', 'x'], ['no status_list', {}], ['an index that is a text', { status_list: { idx: '0', uri: URI } }], ['an index below 0', statusOf(-1)], ['an index with a fraction', statusOf(0.5)], ['no address', { status_list: { idx: 0 } }]]) {
    await want(`the standing step: ${name}`, ask(good, { status }), null, null, [null, null]);
  }
  // ---- the token as served (Part 3 OBT-RCP-9.3-01) ----
  await want('a line end after the token', ask(`${good}\n`), null, null, [null, null]);
  await want('a space before the token', ask(` ${good}`), null, null, [null, null]);
  for (const [name, token] of [['no token', undefined], ['null', null], ['a number', 5], ['a text that is no token', 'not a token'], ['an empty text', ''], ['an object that turns into a good token', { toString: () => good }], ['a list of one good token', [good]]]) await want(`in the place of the token: ${name}`, ask(token), null, null, [null, null]);
  // ---- the caller's own part: the time ----
  for (const at of [undefined, null, '1801000000', 1801000000.5, -1, 253402300800, new Date(T * 1000), Number.NaN]) {
    let threw = null;
    try { await standingStatusAt(good, { status: statusOf(0), publicKey: KEY, at, subtle }); } catch (e) { threw = e; }
    if (!(threw instanceof TypeError)) p(`at = ${String(at)}: no TypeError`);
  }
  // ---- 10-05: "whatever later list the seller publishes". Two lists: the one in force shows 0x00, a later one 0x01.
  //      Each is read for itself: the first stands for the time of the order, the later one says nothing of it. ----
  const later = await listOf({ iat: T + 10, values: [1, 1, 1, 1, 1, 1, 1, 1] });
  await want('the list in force at the time of the order', ask(good, { at: T }), true, 0);
  await want('the later list, asked for the time of the order', ask(later, { at: T }), null, null);
  await want('the later list, asked for a time after it was issued', ask(later, { at: T + 20 }), false, 1);
  return problems;
}
