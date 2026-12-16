/**
 * A real UTC time (Part 3 OBT-RCP-5.1-07; the one test that the receipt, the permit and the mandate ask): a day that
 * the calendar holds, an hour from 00 to 23, a minute and a second from 00 to 59; a leap second is not taken. And the
 * receipt's rule: every time of a report and of a check, and the day of a consolidation; what 5.1-07 refuses is out
 * of its form for the rules after it (5.1-12).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims } from '../receiptCheck.js';
import { utcSecondsOf } from '../utcTime.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
function vectorsFile(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) { const f = path.join(dir, 'spec', 'receipt-v0', 'vectors.json'); if (fs.existsSync(f)) return f; }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/receipt-v0/vectors.json under the repository');
}
interface Entry { time: string; regime?: string; by?: string }
interface Law { act: string; article: string; consolidation?: string }
interface Receipt { obt: { report: Entry[]; checks: Entry[]; decisions: Array<{ law: Law[] }> } }
const VALID = (JSON.parse(fs.readFileSync(vectorsFile(), 'utf8')) as { valid: Array<{ name: string; claims: Receipt }> }).valid;
const example = (): Receipt => structuredClone(VALID[0].claims);
const said = (claims: Receipt): string[] => checkReceiptClaims(claims).failures;
const ruleOf = (failure: string): string => failure.slice(0, failure.indexOf(':'));
const two = (n: number): string => String(n).padStart(2, '0');

/** The days of a month, from the calendar's own rule (not from the code under test). */
function daysIn(year: number, month: number): number {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

describe('a real UTC time: one test for the receipt, the permit and the mandate', () => {
  it('holds the calendar: each month of a common year, of leap years, and of the years 1900, 2000 and 2100', () => {
    for (const year of [1900, 2000, 2027, 2028, 2100, 2400]) {
      for (let month = 1; month <= 12; month += 1) {
        const last = daysIn(year, month);
        for (let day = 0; day <= 32; day += 1) {
          const time = `${year}-${two(month)}-${two(day)}T12:00:00Z`;
          expect(utcSecondsOf(time) !== null, time).toBe(day >= 1 && day <= last);
        }
      }
      for (const month of [0, 13, 14, 99]) expect(utcSecondsOf(`${year}-${two(month)}-10T12:00:00Z`), `month ${month}`).toBeNull();
    }
  });

  it('holds the clock: an hour to 23, a minute and a second to 59; a leap second is not taken', () => {
    for (let hour = 0; hour <= 99; hour += 1) {
      for (const [minute, second] of [[0, 0], [30, 0], [0, 1], [59, 59]]) {
        const time = `2027-01-14T${two(hour)}:${two(minute)}:${two(second)}Z`;
        expect(utcSecondsOf(time) !== null, time).toBe(hour <= 23);
      }
    }
    for (let part = 0; part <= 99; part += 1) {
      for (const other of [0, 30, 59]) {
        expect(utcSecondsOf(`2027-01-14T10:${two(part)}:${two(other)}Z`) !== null, `minute ${part}, second ${other}`).toBe(part <= 59);
        expect(utcSecondsOf(`2027-01-14T10:${two(other)}:${two(part)}Z`) !== null, `minute ${other}, second ${part}`).toBe(part <= 59);
      }
    }
    // A leap second of UTC (the last was at the end of 2016): not taken.
    expect(utcSecondsOf('2016-12-31T23:59:60Z')).toBeNull();
  });

  it('gives the seconds since the epoch, from the year 0000 to the year 9999, and takes one form only', () => {
    expect(utcSecondsOf('1970-01-01T00:00:00Z')).toBe(0);
    expect(utcSecondsOf('1970-01-02T00:00:01Z')).toBe(86_401);
    expect(utcSecondsOf('2027-01-14T10:01:58Z')).toBe(Date.UTC(2027, 0, 14, 10, 1, 58) / 1000);
    expect(utcSecondsOf('9999-12-31T23:59:59Z')).toBe(253_402_300_799);
    expect(utcSecondsOf('0000-01-01T00:00:00Z')).not.toBeNull();
    expect(utcSecondsOf('0001-01-01T00:00:00Z')).not.toBeNull();
    for (const other of ['2027-01-14T10:01:58', '2027-01-14T10:01:58z', '2027-01-14 10:01:58Z', '2027-01-14T10:01:58.000Z', '2027-01-14T10:01:58+00:00', '2027-01-14T10:01Z', '2027-1-14T10:01:58Z',
      '２０２７-01-14T10:01:58Z', '2027-01-14T10:01:58Z\n', ' 2027-01-14T10:01:58Z', '+002027-01-14T10:01:58Z', '', 'now']) {
      expect(utcSecondsOf(other), JSON.stringify(other)).toBeNull();
    }
  });
});

describe('OBT-RCP-5.1-07: the times and the consolidation days of a receipt', () => {
  it('refuses a time that no calendar or clock holds, in each report and each check of each valid vector, with that line alone', () => {
    const unreal = ['2027-13-14T10:00:00Z', '2027-01-45T10:00:00Z', '2027-02-30T10:00:00Z', '2100-02-29T10:00:00Z', '2027-06-31T10:00:00Z', '2027-01-14T24:00:00Z', '2027-01-14T24:30:00Z',
      '2027-01-14T10:60:00Z', '2027-01-14T10:75:30Z', '2027-01-14T10:00:60Z', '2027-13-45T99:99:99Z', '0000-00-00T00:00:00Z'];
    let entries = 0;
    for (const v of VALID) {
      for (const list of ['report', 'checks'] as const) {
        for (const index of (v.claims.obt[list] ?? []).keys()) {
          entries += 1;
          for (const time of unreal) {
            const claims = structuredClone(v.claims);
            claims.obt[list][index].time = time;
            expect(said(claims), `${v.name}: ${list}[${index}] = ${time}`).toEqual([`OBT-RCP-5.1-07: ${time} is not a UTC calendar time`]);
          }
          for (const time of ['2027-01-14T00:00:00Z', '2027-01-14T23:59:59Z', '2028-02-29T12:00:00Z', '0000-01-01T00:00:00Z', '9999-12-31T23:59:59Z']) {
            const claims = structuredClone(v.claims);
            claims.obt[list][index].time = time;
            expect(said(claims), `${v.name}: ${list}[${index}] = ${time}`).toEqual([]);
          }
        }
      }
    }
    // More than one entry of each list was changed (the second check of the example among them).
    expect(entries).toBeGreaterThan(VALID.length * 2);
  });

  it('an entry whose time no calendar holds is passed over by the rules after it; the other entries are still read', () => {
    // Two reports under regimes that the annex does not have: OBT-RCP-5.8-06 names both. With a time that no calendar
    // holds in the first, the first is refused for its time alone, and the second still gets its line.
    const reports = example();
    reports.obt.report.push(structuredClone(reports.obt.report[0]));
    reports.obt.report[0].regime = 'PT-NOPE';
    reports.obt.report[1].regime = 'PT-NOPE2';
    expect(said(reports).map((f) => f.slice(0, 25))).toEqual(['OBT-RCP-5.8-06: report 0:', 'OBT-RCP-5.8-06: report 1:']);
    reports.obt.report[0].time = '2027-13-14T10:00:00Z';
    expect(said(reports).map((f) => f.slice(0, 25))).toEqual(['OBT-RCP-5.1-07: 2027-13-1', 'OBT-RCP-5.8-06: report 1:']);
    // The unreal time in the SECOND report: it is the second that is passed over.
    const second = example();
    second.obt.report.push(structuredClone(second.obt.report[0]));
    second.obt.report[0].regime = 'PT-NOPE';
    second.obt.report[1].regime = 'PT-NOPE2';
    second.obt.report[1].time = '2027-01-14T24:00:00Z';
    expect(said(second).map((f) => f.slice(0, 25))).toEqual(['OBT-RCP-5.1-07: 2027-01-1', 'OBT-RCP-5.8-06: report 0:']);
    // The same for two checks made by another party (OBT-RCP-5.7-05), the second with the unreal time.
    const checks = example();
    for (const check of checks.obt.checks) check.by = 'VATDE-123456789';
    expect(said(checks).map(ruleOf)).toEqual(['OBT-RCP-5.7-05', 'OBT-RCP-5.7-05']);
    checks.obt.checks[1].time = '2027-01-14T10:00:60Z';
    const after = said(checks);
    expect(after.map(ruleOf)).toEqual(['OBT-RCP-5.1-07', 'OBT-RCP-5.7-05']);
    expect(after[1]).toContain(String((checks.obt.checks[0] as unknown as { what: string }).what));
    // A time that is not in the schema's form is the schema's to refuse: the rule says nothing of it.
    const other = example();
    other.obt.checks[0].time = '2027-01-14 10:00';
    expect(said(other).filter((f) => !f.startsWith('schema:'))).toEqual([]);
    expect(said(other).some((f) => f.startsWith('schema: /obt/checks/0/time '))).toBe(true);
  });

  it('holds the day of a consolidation to the calendar, in each law entry', () => {
    // A decision that the schema refuses is not read for its consolidation's day.
    const refused = example();
    (refused.obt.decisions[0] as unknown as { treatment: string }).treatment = 'no such treatment';
    refused.obt.decisions[0].law[0].consolidation = '02006L0112-20251345';
    expect(said(refused).filter((f) => !f.startsWith('schema:'))).toEqual([]);
    for (const index of example().obt.decisions[0].law.keys()) {
      for (const [day, real] of [['20250101', true], ['20240229', true], ['20251231', true], ['20251345', false], ['20250230', false], ['20250431', false], ['20250100', false], ['20250001', false], ['21000229', false]] as Array<[string, boolean]>) {
        const claims = example();
        claims.obt.decisions[0].law[index].consolidation = `02006L0112-${day}`;
        const lines = said(claims).filter((f) => f.startsWith('OBT-RCP-5.1-07'));
        expect(lines, `law ${index}: ${day}`).toEqual(real ? [] : [`OBT-RCP-5.1-07: ${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)} is not a calendar date`]);
        // A day that no calendar holds is refused for that alone: no other rule reads the decision.
        if (!real) expect(said(claims), `law ${index}: ${day}`).toEqual(lines);
      }
    }
  });
});
