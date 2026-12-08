// A text is read as sent, and a fetched list as served (Part 3 OBT-RCP-8.3-02, 9.3-01): the seven places where the
// checker reads a compact text refuse white space before or after it, and trim nothing. The package's test
// (asSent.test.ts) and a node tool both call this one function over the example fixtures. It gives the list of what
// differs: an empty list is a pass.
//
// `m`: the modules { index, permit }. `fx`: { receipt: { text, options }, key: { text, options }, permit: { text,
// options, check } }: a text that its check finds valid with those options; each options object holds a
// fetchStatusList that gives one token.

/** White space that a trim takes away: a space, a tab, the line ends, and three that are no ASCII. */
export const WHITE_SPACE = Object.freeze([' ', '\t', '\n', '\r\n', ' ', '﻿', ' ']);
const shown = (w) => JSON.stringify(w);
const codesOf = (r) => Object.fromEntries(r.steps.filter((s) => s.ok !== true).map((s) => [s.id, s.code]));

export async function runAsSent(m, fx) {
  const problems = [];
  const p = (t) => problems.push(t);
  const { asSent, checkReceipt, checkKey, keyDigestOf } = m.index;
  const { checkPermit, permitDigestOf } = m.permit;

  // ---- the helper itself ----
  for (const good of ['a.b.c', 'a.b.c~', 'a b', '']) { try { if (asSent(good) !== good) p(`asSent(${shown(good)}) is not the text itself`); } catch (e) { p(`asSent(${shown(good)}) threw ${e.message}`); } }
  for (const w of WHITE_SPACE) {
    for (const bad of [`${w}a.b.c`, `a.b.c${w}`, `${w}a.b.c${w}`, w]) {
      let threw = null;
      try { asSent(bad); } catch (e) { threw = e; }
      if (!(threw instanceof RangeError)) p(`asSent(${shown(bad)}) did not throw a RangeError`);
    }
  }

  // ---- each kind: the text as it is passes; with white space before or after it, it is refused at parsing ----
  const kinds = [
    ['receipt', (t, o) => checkReceipt(t, o), fx.receipt],
    ['key', (t, o) => checkKey(t, o), fx.key],
    ['permit', (t, o) => checkPermit(t, o), fx.permit],
  ];
  for (const [noun, check, f] of kinds) {
    const first = await check(f.text, f.options);
    if (first.verdict !== 'valid') { p(`${noun}: the fixture is not valid as it is (${first.verdict}, ${shown(codesOf(first))})`); continue; }
    for (const w of WHITE_SPACE) {
      for (const [where, text] of [['before', `${w}${f.text}`], ['after', `${f.text}${w}`]]) {
        let r;
        try { r = await check(text, f.options); } catch (e) { p(`${noun}, ${shown(w)} ${where}: it threw ${String(e).slice(0, 140)}`); continue; }
        const parse = r.steps.find((s) => s.id === 'parse');
        if (r.verdict !== 'not_valid' || !parse || parse.ok !== false || parse.code !== 'malformed' || r.steps.length !== 1) p(`${noun}, ${shown(w)} ${where}: ${r.verdict}, ${shown(codesOf(r))}; wanted not_valid at parse (malformed), and no step after it`);
      }
      // ---- its status list, as served: anything before or after the token, and the list is not read ----
      const token = await f.options.fetchStatusList(f.statusUri);
      for (const [where, served] of [['before', `${w}${token}`], ['after', `${token}${w}`]]) {
        let r;
        try { r = await check(f.text, { ...f.options, fetchStatusList: async () => served }); } catch (e) { p(`${noun}'s list, ${shown(w)} ${where}: it threw ${String(e).slice(0, 140)}`); continue; }
        const status = r.steps.find((s) => s.id === 'status');
        if (r.verdict !== 'not_valid' || !status || status.ok !== false || status.code !== 'bad_status_list') p(`${noun}'s list, ${shown(w)} ${where}: ${r.verdict}, status ${status ? status.code : 'not there'}; wanted not_valid with bad_status_list`);
        if (r.status !== null && r.status !== undefined) p(`${noun}'s list, ${shown(w)} ${where}: a status was read (${shown(r.status)})`);
      }
    }
  }

  // ---- the two names: over the text as sent. White space before the text gives another name; the name reads
  //      nothing after the first "~", so white space after the text keeps the name, and the check itself refuses ----
  for (const [noun, digestOf, f] of [['key', keyDigestOf, fx.key], ['permit', permitDigestOf, fx.permit]]) {
    const name = await digestOf(f.text);
    for (const w of WHITE_SPACE) {
      if (await digestOf(`${w}${f.text}`) === name) p(`${noun}: the name of the text with ${shown(w)} before it is the name of the text itself (it was trimmed)`);
      if (await digestOf(`${f.text}${w}`) !== name) p(`${noun}: the name of the text with ${shown(w)} after it changed`);
    }
  }
  return problems;
}
