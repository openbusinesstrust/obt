// The tables of keyStepsNotMade and keyCheckGaps (src/index.mjs): which steps of a key's check, but `holder`, were
// not made, and what shows that a check left out more than the key binding. Each row is by hand. The package's test (keySteps.test.ts) and a node tool both call this one function. It gives the list of
// what differs: an empty list is a pass. `m` is the module under test (src/index.mjs).
const IDS = ['parse', 'header', 'signature', 'revocation', 'disclosures', 'claims', 'listed_facts', 'type', 'time', 'status', 'holder'];
const BUT_HOLDER = IDS.filter((id) => id !== 'holder');
const steps = (change = {}) => IDS.map((id) => ({ id, ok: true, code: 'ok', detail: '', ...(change[id] ?? {}) }));
const text = (v) => JSON.stringify(v);
// Objects that answer differently at each read. The two functions read a list ONCE, entry by entry, by its indexes.
/** One entry whose `id` is the next of the ten names at each read, and that passed. */
const walker = () => { let n = 0; return { get id() { const id = BUT_HOLDER[n % BUT_HOLDER.length]; n += 1; return id; }, ok: true }; };
/** An empty list whose own `filter` gives one step that passed for its first ten calls, then nothing; `every` says yes. */
const liar = () => { const l = []; let n = 0; l.every = () => true; l.filter = () => { n += 1; return n <= BUT_HOLDER.length ? [{ id: 'made', ok: true }] : []; }; return l; };
/** A list that throws at each read. */
const thrower = () => new Proxy([], { get: () => { throw new Error('no read'); } });
/** An entry whose `ok` is null at its first read, and true after. */
const turning = (id) => { let n = 0; return { id, get ok() { n += 1; return n === 1 ? null : true; } }; };
/** The list with one more place at its end, and nothing in it. */
const withHole = (list) => { const l = [...list]; l.length += 1; return l; };

export function runKeySteps(m) {
  const all = steps();
  const rows = [
    ['every step passed', all, []],
    ['the holder step not run', steps({ holder: { ok: null, code: 'not_run' } }), []],
    ['the holder step refused', steps({ holder: { ok: false, code: 'bad_key_binding' } }), []],
    ['no holder step in the list', all.filter((s) => s.id !== 'holder'), []],
    ['the claims step not run', steps({ claims: { ok: null, code: 'not_run' } }), ['claims']],
    ['the type step refused', steps({ type: { ok: false, code: 'bad_type' } }), ['type']],
    ['two steps not run, in the order of the table', steps({ status: { ok: null }, revocation: { ok: null } }), ['revocation', 'status']],
    ['the type step twice, both passed', [...all, all[IDS.indexOf('type')]], ['type']],
    ['the parse step twice, one of them not run', [{ id: 'parse', ok: null, code: 'not_run', detail: '' }, ...all], ['parse']],
    ['no status step', all.filter((s) => s.id !== 'status'), ['status']],
    ['ok is the text "true"', steps({ time: { ok: 'true' } }), ['time']],
    ['ok is 1', steps({ time: { ok: 1 } }), ['time']],
    ['ok is left out', all.map((s) => (s.id === 'header' ? { id: 'header', code: 'ok' } : s)), ['header']],
    ['a step this version does not name, not run', [...all, { id: 'later', ok: null, code: 'not_run', detail: '' }], []],
    ['a step with a name every object has', [...all, { id: 'toString', ok: null }], []],
    ['the steps in another order', [...all].reverse(), []],
    ['an empty list', [], BUT_HOLDER],
    ['no list: undefined', undefined, BUT_HOLDER],
    ['no list: null', null, BUT_HOLDER],
    ['no list: a text', 'every step passed', BUT_HOLDER],
    ['no list: an object', { parse: true }, BUT_HOLDER],
    ['a list with null in it', [...all, null], BUT_HOLDER],
    ['a list with a list in it', [...all, []], BUT_HOLDER],
    ['a list with a text in it', [...all, 'parse'], BUT_HOLDER],
    // An id is compared as it is: a list or an object that only reads as the name is another id.
    ['the claims step with its id in a list', all.map((s) => (s.id === 'claims' ? { ...s, id: ['claims'] } : s)), ['claims']],
    ['the type step with its id as a String object', all.map((s) => (s.id === 'type' ? { ...s, id: new String('type') } : s)), ['type']],
    ['the time step with its id as a number', all.map((s) => (s.id === 'time' ? { ...s, id: 7 } : s)), ['time']],
    ['one entry whose id is another name at each read: it is one step', [walker()], BUT_HOLDER.slice(1)],
    ['a list whose own filter says that each step was made', liar(), BUT_HOLDER],
    ['a list that cannot be read', thrower(), BUT_HOLDER],
    ['an entry whose id cannot be read', [...all, { get id() { throw new Error('no read'); }, ok: true }], BUT_HOLDER],
    ['the claims step whose ok is null at the first read', all.map((s) => (s.id === 'claims' ? turning('claims') : s)), ['claims']],
    ['a list with a hole in it', withHole(all), BUT_HOLDER],
  ];
  const problems = [];
  for (const [name, value, want] of rows) {
    let got;
    try { got = m.keyStepsNotMade(value); } catch (e) { problems.push(`${name}: it threw ${String(e).slice(0, 120)}`); continue; }
    if (text(got) !== text(want)) problems.push(`${name}: ${text(got)}, wanted ${text(want)}`);
  }
  if (text(m.KEY_STEP_IDS) !== text(IDS)) problems.push(`KEY_STEP_IDS is ${text(m.KEY_STEP_IDS)}`);

  // keyCheckGaps: an empty list only when the key binding is the one step left out.
  const NOT_RUN = { ok: null, code: 'not_run' };
  const whole = steps({ holder: NOT_RUN });
  const HOLDER = 'the holder step is not the step left out';
  const MORE = 'an entry that is no step of clause 8.2';
  const NO_LIST = 'it gives no list of steps';
  const NO_STEP = 'its list of steps holds a value that is no step';
  const NO_READ = 'its list of steps cannot be read';
  const gapRows = [
    ['the ten made, the holder step not run', whole, []],
    ['the ten made, the holder step not compared', steps({ holder: { ok: null, code: 'not_compared' } }), []],
    ['the ten made, no holder step in the list', all.filter((s) => s.id !== 'holder'), []],
    ['the nine made, in another order', [...whole].reverse(), []],
    ['all ten passed', all, [HOLDER]],
    ['the holder step refused', steps({ holder: { ok: false, code: 'bad_key_binding' } }), [HOLDER]],
    ['the holder step with ok left out', all.map((s) => (s.id === 'holder' ? { id: 'holder', code: 'not_run' } : s)), [HOLDER]],
    ['the holder step twice, not run both times', [...whole, whole[IDS.indexOf('holder')]], ['the holder step is there more than once']],
    ['the claims step not run', steps({ claims: NOT_RUN, holder: NOT_RUN }), ['not made: claims']],
    ['two steps not run', steps({ status: NOT_RUN, revocation: NOT_RUN, holder: NOT_RUN }), ['not made: revocation, status']],
    ['the type step twice', [...whole, whole[IDS.indexOf('type')]], ['not made: type']],
    ['a step more, not run', [...whole, { id: 'later', ok: null, code: 'not_run' }], [MORE]],
    ['a step more, passed', [...whole, { id: 'later', ok: true, code: 'ok' }], [MORE]],
    ['a step more with a name every object has', [...whole, { id: 'toString', ok: true }], [MORE]],
    ['an entry with no id', [...whole, {}], [MORE]],
    ['all ten passed and a step more', [...all, { id: 'later', ok: true }], [HOLDER, MORE]],
    ['an empty list', [], [`not made: ${BUT_HOLDER.join(', ')}`]],
    ['no list: undefined', undefined, [NO_LIST]],
    ['no list: null', null, [NO_LIST]],
    ['no list: a text', 'every step passed', [NO_LIST]],
    ['no list: an object', { length: 0 }, [NO_LIST]],
    ['a list with null in it', [...whole, null], [NO_STEP]],
    ['a list with a list in it', [...whole, []], [NO_STEP]],
    ['a list with a text in it', [...whole, 'holder'], [NO_STEP]],
    ['a list with a hole in it', withHole(whole), [NO_STEP]],
    ['one entry whose id is another name at each read: it is one step', [walker()], [`not made: ${BUT_HOLDER.slice(1).join(', ')}`]],
    ['a list whose own filter says that each step was made', liar(), [`not made: ${BUT_HOLDER.join(', ')}`]],
    ['a list that cannot be read', thrower(), [NO_READ]],
    ['an entry whose id cannot be read', [...whole, { get id() { throw new Error('no read'); }, ok: true }], [NO_READ]],
    ['the claims step whose ok is null at the first read', whole.map((s) => (s.id === 'claims' ? turning('claims') : s)), ['not made: claims']],
    ['the holder step whose ok is null at the first read: it is the step left out', all.map((s) => (s.id === 'holder' ? turning('holder') : s)), []],
  ];
  for (const [name, value, want] of gapRows) {
    let got;
    try { got = m.keyCheckGaps(value); } catch (e) { problems.push(`gaps, ${name}: it threw ${String(e).slice(0, 120)}`); continue; }
    if (text(got) !== text(want)) problems.push(`gaps, ${name}: ${text(got)}, wanted ${text(want)}`);
  }

  // A caller cannot empty the exported list (it is frozen: in a module, the write is a TypeError), and the two
  // functions still name the ten steps after the try.
  let emptied = false;
  try { m.KEY_STEP_IDS.length = 0; emptied = m.KEY_STEP_IDS.length === 0; } catch (e) { if (!(e instanceof TypeError)) throw e; }
  if (emptied || !Object.isFrozen(m.KEY_STEP_IDS)) problems.push('a caller can empty KEY_STEP_IDS');
  if (text(m.keyStepsNotMade(undefined)) !== text(BUT_HOLDER)) problems.push('after a try to empty KEY_STEP_IDS, keyStepsNotMade does not name the ten steps');
  if (text(m.keyCheckGaps([])) !== text([`not made: ${BUT_HOLDER.join(', ')}`])) problems.push('after a try to empty KEY_STEP_IDS, keyCheckGaps does not find the gap');
  return problems;
}
