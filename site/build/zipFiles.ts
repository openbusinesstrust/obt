/**
 * A ZIP file (PKWARE APPNOTE 6.3.10) of a few files, the same bytes for the same files: the entries sorted by name,
 * each with one fixed time, no extra field, no comment, no data descriptor. An entry is deflated when that makes it
 * smaller, else stored. Enough for a download of the spec's examples; it writes no ZIP64 (each file and the whole
 * under 4 GiB, fewer than 65,535 entries).
 */
import { deflateRawSync } from 'node:zlib';

/** The CRC-32 of ISO 3309 that ZIP uses (APPNOTE 4.4.7), by its table: node:zlib's own crc32 needs Node 20.15 or 22.2. */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntry { name: string; bytes: Buffer }

/**
 * The one time of every entry, in MS-DOS form: 1 January 2026, 00:00:00. A fixed time keeps the zip the same for the
 * same files; a time in the past keeps an unpacked file from being dated in the future (the examples' own day is 2027).
 */
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

export function zipOf(entries: readonly ZipEntry[]): Buffer {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const names = new Set<string>();
  for (const e of sorted) {
    if (!/^[\x21-\x7e]+(?:\/[\x21-\x7e]+)*$/.test(e.name) || e.name.split('/').some((p) => p === '..' || p === '.')) throw new Error(`a zip entry's name is plain ASCII, with no "." or ".." part: ${e.name}`);
    if (names.has(e.name)) throw new Error(`a zip entry twice: ${e.name}`);
    names.add(e.name);
  }
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of sorted) {
    const name = Buffer.from(e.name, 'ascii');
    const deflated = deflateRawSync(e.bytes, { level: 9 });
    const method = deflated.length < e.bytes.length ? 8 : 0;
    const data = method === 8 ? deflated : e.bytes;
    const crc = crc32(e.bytes);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed to extract: 2.0
    local.writeUInt16LE(0, 6); // flags: none
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(e.bytes.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28); // no extra field
    locals.push(local, name, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // made by: 2.0, MS-DOS attributes
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(e.bytes.length, 24);
    central.writeUInt16LE(name.length, 28);
    // extra field, comment, disk number, internal and external attributes: all 0 (Buffer.alloc)
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(sorted.length, 8);
  end.writeUInt16LE(sorted.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
