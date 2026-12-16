// Damaged copies of bytes and of JSON texts, the same for the same seed. For the fuzz test of this package
// (fuzz.test.ts), and for anyone who runs damaged inputs through a checker of their own.

/** Numbers from 0 (included) to 1 (not included): the same sequence for the same seed (mulberry32). */
export function generatorOf(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from 0 (included) to `n` (not included). */
export const below = (next, n) => Math.floor(next() * n);

// Bytes that mean something in DER and in a text: tags, the forms of a length, the ends of the range.
const NOTABLE = [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x0c, 0x13, 0x17, 0x18, 0x22, 0x2c, 0x2e, 0x30, 0x31, 0x5b, 0x5c, 0x7b, 0x7e, 0x7f, 0x80, 0x81, 0x82, 0x83, 0x84, 0x85, 0xa0, 0xa1, 0xa3, 0xff];

/**
 * A copy of `bytes` with one to three changes: a bit turned, a byte set, the end cut off, a part taken out, a part
 * twice, a part of noise, more bytes at the end. It answers null when the copy holds the same bytes as `bytes`.
 */
export function damagedCopy(bytes, next) {
  let b = Uint8Array.from(bytes);
  for (let n = 1 + below(next, 3); n > 0 && b.length > 0; n -= 1) {
    const at = below(next, b.length);
    const len = 1 + below(next, Math.min(24, b.length - at));
    switch (below(next, 8)) {
      case 0: b[at] ^= 1 << below(next, 8); break;
      case 1: b[at] = NOTABLE[below(next, NOTABLE.length)]; break;
      case 2: b = b.slice(0, at); break;
      case 3: b = Uint8Array.from([...b.slice(0, at), ...b.slice(at + len)]); break;
      case 4: b = Uint8Array.from([...b.slice(0, at), ...b.slice(at, at + len), ...b.slice(at)]); break;
      case 5: for (let i = 0; i < len; i += 1) b[at + i] = below(next, 256); break;
      case 6: b = Uint8Array.from([...b, ...Array.from({ length: len }, () => below(next, 256))]); break;
      default: b[at] = below(next, 256);
    }
  }
  return b.length === bytes.length && b.every((x, i) => x === bytes[i]) ? null : b;
}

const nested = (n, open = '[', close = ']') => open.repeat(n) + close.repeat(n);
/**
 * Values that a JSON text can hold and that a reader must not trip on, each as its JSON TEXT (so 1e400, -0 and a
 * member with the name `__proto__` stay what they are): an object whose own `toString` is no function (a template
 * text or a compare of it throws), a list of two such objects, own members with the names of the things that every
 * object has, the names that an SD-JWT gives a meaning, the ends of the number range, long texts, deep and wide values.
 */
export const HOSTILE_TEXTS = [
  '{"toString":0}', '[{"toString":0},{"toString":0}]', '{"valueOf":0,"toString":0}', '{"toString":null,"valueOf":null}', '{"constructor":{"name":"x"}}', '{"constructor":0}',
  '{"__proto__":{"x":1}}', '{"__proto__":null}', '{"__proto__":[]}', '{"length":3}', '{"length":4294967296,"0":1}', '{"then":0}', '{"hasOwnProperty":0}', '{"toJSON":0}', '{"toISOString":0}',
  'null', 'true', 'false', '0', '-0', '-1', '1e308', '-1e308', '1e400', '-1e400', '5e-324', '9007199254740993', '1.5', '253402300800', '-62135596801',
  '""', '"0"', '"__proto__"', '" "', '"\\u0000"', '[]', '{}', '[null]', '[[]]', '{"":0}', '{"_sd":0}', '{"_sd":[]}', '{"_sd":[0]}', '{"_sd":["x","x"]}', '{"...":"x"}', '[{"...":"x"}]', '[{"...":0}]', '{"_sd_alg":"sha-256"}',
  nested(8), nested(63), nested(64), nested(65), nested(5000), nested(63, '{"a":', '}').replace('{"a":}', '{"a":1}'), nested(70, '{"a":', '}').replace('{"a":}', '{"a":1}'),
  JSON.stringify('x'.repeat(70000)), JSON.stringify('é'.repeat(30000)), JSON.stringify('\u{1F600}'.repeat(20000)), JSON.stringify(' '.repeat(50000)),
  `[${Array.from({ length: 3000 }, (_, i) => i).join(',')}]`, `[${Array.from({ length: 3000 }, (_, i) => `{"a":${i}}`).join(',')}]`, `{${Array.from({ length: 3000 }, (_, i) => `"k${i}":${i}`).join(',')}}`,
];

const NEW_NAMES = ['toString', '__proto__', 'constructor', 'valueOf', 'hasOwnProperty', 'length', 'x', '_sd', '_sd_alg', '...', 'obt', 'iss', 'then', ''];
/** Sets the member as an OWN member, also for the name `__proto__`. */
const setOwn = (object, name, value) => Object.defineProperty(object, name, { value, enumerable: true, configurable: true, writable: true });
// The place of a hostile value while the text is made: a text that no document holds.
const MARK = '\u0007a hostile value\u0007';
const MARK_TEXT = JSON.stringify(MARK);

/**
 * The JSON text `text` with one or two changes: a value at any depth is now a hostile value (HOSTILE_TEXTS), or an
 * object has one new member with such a value, or a list one new entry. The change is made in the TEXT, so the value
 * is in it as it is written. It answers null when `text` is no JSON object or list, and when nothing changed.
 */
export function hostileJson(text, next) {
  let root;
  try { root = JSON.parse(text); } catch { return null; }
  if (root === null || typeof root !== 'object') return null;
  const before = JSON.stringify(root);
  const places = [];
  const walk = (node) => {
    if (Array.isArray(node)) {
      places.push((value) => node.push(value));
      node.forEach((entry, i) => { places.push((value) => { node[i] = value; }); if (entry !== null && typeof entry === 'object') walk(entry); });
    } else {
      places.push((value) => setOwn(node, NEW_NAMES[below(next, NEW_NAMES.length)], value));
      for (const name of Object.keys(node)) { places.push((value) => setOwn(node, name, value)); if (node[name] !== null && typeof node[name] === 'object') walk(node[name]); }
    }
  };
  walk(root);
  const values = [];
  for (let n = 1 + below(next, 2); n > 0; n -= 1) {
    values.push(HOSTILE_TEXTS[below(next, HOSTILE_TEXTS.length)]);
    places[below(next, places.length)](MARK);
  }
  // A mark may have been written over by the next one, or be inside a value that was replaced: what is left of the
  // marks is filled in their order, and a mark with no value left is null.
  let out = JSON.stringify(root);
  for (const value of values) out = out.replace(MARK_TEXT, () => value);
  out = out.split(MARK_TEXT).join('null');
  return out === before ? null : out;
}
