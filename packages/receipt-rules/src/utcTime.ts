/**
 * A real UTC time, one test for every document: a receipt's `report[].time` and `checks[].time` (Part 3
 * OBT-RCP-5.1-07), a permit's `approval.time` (Part 2 OBT-PMT-5.7-02), a mandate's times (Part 11 OBT-PMT-11.2-20).
 */

/**
 * The seconds since the epoch of a UTC time YYYY-MM-DDThh:mm:ssZ, or null when it is no real time: a day that the
 * calendar holds, an hour from 00 to 23, a minute and a second from 00 to 59. A leap second (second 60) is not taken:
 * OBT's times are NumericDates beside these texts, and a NumericDate has none.
 */
export function utcSecondsOf(s: string): number | null {
  // The time as the calendar counts it, written again in OBT's one form (UTC, to the second, with `Z`: Part 3
  // OBT-RCP-5.1-04): a real time in that form comes back as written; any other text does not.
  const ms = Date.parse(s);
  return Number.isNaN(ms) || `${new Date(ms).toISOString().slice(0, 19)}Z` !== s ? null : ms / 1000;
}
