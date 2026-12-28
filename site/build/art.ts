/**
 * The drawings of openbusinesstrust.eu, made from their formulas: the logo (three closed lines, one inside the other)
 * and the three rings of the lock in the header. Each ring has a look of its own and one gate, a straight slot on its
 * left; the rings have teeth that fit into each other. A ring repeats itself k times on its way round, so the page
 * holds one k-th of its lines and turns that piece: the lock stays light. No imports, no random part: the same code
 * gives the same art.
 */
const TURN = 2 * Math.PI;

/** A curve in polar form, as a path of cubic pieces that follow its tangents. Whole numbers, relative to each point. */
function curve(r: (t: number) => number, from: number, to: number, pieces: number, centre: number): string {
  const at = (t: number): [number, number] => [centre + r(t) * Math.cos(t), centre + r(t) * Math.sin(t)];
  const h = (to - from) / pieces;
  const e = 1e-4;
  const slope = (t: number): [number, number] => {
    const [a, b] = [at(t - e), at(t + e)];
    return [(b[0] - a[0]) / (2 * e), (b[1] - a[1]) / (2 * e)];
  };
  const round = (p: [number, number]): [number, number] => [Math.round(p[0]), Math.round(p[1])];
  let here = round(at(from));
  let d = `M${here[0]} ${here[1]}c`;
  const numbers: number[] = [];
  for (let i = 0; i < pieces; i += 1) {
    const [t0, t1] = [from + i * h, from + (i + 1) * h];
    const [p0, p1, s0, s1] = [at(t0), at(t1), slope(t0), slope(t1)];
    const next = round(p1);
    for (const p of [[p0[0] + (s0[0] * h) / 3, p0[1] + (s0[1] * h) / 3], [p1[0] - (s1[0] * h) / 3, p1[1] - (s1[1] * h) / 3], next]) {
      numbers.push(Math.round(p[0]) - here[0], Math.round(p[1]) - here[1]);
    }
    here = next;
  }
  d += numbers.map((n, i) => (i === 0 || n < 0 ? String(n) : ` ${n}`)).join('');
  return d;
}

/** The logo's three lines, from the outside in: how far out, how deep its waves, how many waves. */
const LOGO_LINES = [[430, 0.05, 8], [305, 0.075, 5], [180, 0.11, 3]] as const;
const LOGO_PATH = LOGO_LINES.map(([r, deep, waves]) => `${curve((t) => r * (1 + deep * Math.cos(waves * t)), 0, TURN, waves * 4, 500)}z`).join('');

/** The logo, in the colour of the text around it. */
export const logoSvg = (size: number): string => `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 1000 1000" fill="none" stroke="currentColor" stroke-width="62" stroke-linejoin="round" aria-hidden="true"><path d="${LOGO_PATH}"/></svg>`;

/** The logo as a page's icon: near-white on a black tile. Its lines are thicker, so they hold at 16 pixels. */
export const iconSvg = (tile: string, line: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" rx="220" fill="${tile}"/><g transform="translate(90 90) scale(.82)"><path d="${LOGO_PATH}" fill="none" stroke="${line}" stroke-width="78" stroke-linejoin="round"/></g></svg>`;

/** The size of the lock's drawing, and half of it: every ring turns round its middle. */
export const LOCK_SIZE = 6000;
const MIDDLE = LOCK_SIZE / 2;
/** Half of the height of the slot that the three gates share. */
const GATE = 270;

/** A gear: `teeth` flat teeth with soft flanks, from -1 (a valley) to 1 (the top of a tooth). */
const gear = (teeth: number) => (t: number): number => Math.tanh(2.2 * Math.cos(teeth * t)) / Math.tanh(2.2);
type Edge = (t: number) => number;
/**
 * The edges of the rings, from the outside in. Two rings that touch share ONE edge: the teeth of the inner ring are the
 * valleys of the outer one, so the rings fit together only when their gates are in line. The last edge is a plain
 * circle: the room of the money.
 */
const EDGES: readonly [Edge, Edge, Edge, Edge] = [
  (t) => 2790 + 40 * gear(12)(t),
  (t) => 1960 + 150 * gear(6)(t),
  (t) => 1250 + 140 * gear(3)(t),
  () => 690,
];
/** Half of the room between two rings. */
const PLAY = 38;

/** What a ring looks like: each is drawn after the answer it stands for. */
type Look = 'fingerprint' | 'seal' | 'barcode';
interface Ring { outer: Edge; inner: Edge; repeats: number; look: Look }
/** The three rings, from the outside in: who (a fingerprint), may (the woven lines of a seal), right (a barcode). */
export const RINGS: readonly Ring[] = [
  { outer: EDGES[0], inner: (t) => EDGES[1](t) + PLAY, repeats: 6, look: 'fingerprint' },
  { outer: (t) => EDGES[1](t) - PLAY, inner: (t) => EDGES[2](t) + PLAY, repeats: 3, look: 'seal' },
  { outer: (t) => EDGES[2](t) - PLAY, inner: EDGES[3], repeats: 3, look: 'barcode' },
];

/** The bars of the barcode in one piece of its ring: how far each is from the one before (1: they touch). */
const BARS = [1, 1, 3, 1, 2, 1, 1, 1, 4, 1, 2, 2, 1, 1, 3, 1, 1, 2, 1, 4, 1, 1, 1, 2, 3, 1, 1, 2, 1, 1, 3, 2, 1, 1] as const;

/** One k-th of a ring's lines, by its look. */
function pieceOf(o: Ring): string {
  const step = TURN / o.repeats;
  const between = (part: number): Edge => (t) => o.inner(t) + (o.outer(t) - o.inner(t)) * part;
  if (o.look === 'fingerprint') {
    // Ridges: lines side by side, from the teeth inside to the round outside, each a little out of step with the next.
    return Array.from({ length: 13 }, (_, i) => {
      const part = i / 12;
      const ridge = between(part);
      return curve((t) => ridge(t) + 26 * Math.sin(Math.PI * part) * Math.sin(12 * t + i * 0.9), 0, step, 12, MIDDLE);
    }).join('');
  }
  if (o.look === 'seal') {
    // Two edges, and between them the lines that weave.
    const edges = [0, 1].map((part) => curve(between(part), 0, step, 12, MIDDLE)).join('');
    return edges + Array.from({ length: 8 }, (_, i) => curve((t) => between(0.5 + 0.46 * Math.sin(15 * t + (i * TURN) / 8))(t), 0, step, 20, MIDDLE)).join('');
  }
  // Bars from edge to edge, in groups, as a barcode has them.
  const all = BARS.reduce((n, b) => n + b, 0);
  let at = 0;
  const bars = BARS.map((b) => {
    at += b;
    const t = (at / all) * step;
    const p = (r: number): string => `${Math.round(MIDDLE + r * Math.cos(t))} ${Math.round(MIDDLE + r * Math.sin(t))}`;
    return `M${p(o.inner(t))}L${p(o.outer(t))}`;
  }).join('');
  return bars + curve(o.outer, 0, step, 12, MIDDLE) + curve(o.inner, 0, step, 4, MIDDLE);
}

/** The two posts of a ring's gate. */
function gateOf(o: Ring): string {
  const [from, to] = [o.outer(Math.PI) + 20, o.inner(Math.PI) - 20];
  return [-1, 1].map((s) => `M${Math.round(MIDDLE - from)} ${MIDDLE + s * GATE}h${Math.round(from - to)}`).join('');
}

/** The rings, to use by name (`#ring-0` to `#ring-2`) in any drawing of the page. */
export function ringDefs(): string {
  const slot = `<clipPath id="slot"><path clip-rule="evenodd" d="M0 0h${LOCK_SIZE}v${LOCK_SIZE}H0zM0 ${MIDDLE - GATE}h${MIDDLE}v${2 * GATE}H0z"/></clipPath>`;
  const rings = RINGS.map((o, i) => {
    const turns = Array.from({ length: o.repeats }, (_, n) => `<use href="#piece-${i}"${n ? ` transform="rotate(${(360 / o.repeats) * n} ${MIDDLE} ${MIDDLE})"` : ''}/>`).join('');
    return `<path id="piece-${i}" d="${pieceOf(o)}"/><g id="ring-${i}"><g clip-path="url(#slot)">${turns}</g><path class="post" d="${gateOf(o)}"/></g>`;
  });
  return `<defs>${slot}${rings.join('')}</defs>`;
}

/** One ring alone, for the part of the specification it stands for. */
export function ringSvg(i: number): string {
  const o = RINGS[i];
  const half = Math.round(Math.max(...Array.from({ length: 48 }, (_, n) => o.outer((n * TURN) / 48))) + 70);
  return `<svg class="ring-art" viewBox="${MIDDLE - half} ${MIDDLE - half} ${2 * half} ${2 * half}" aria-hidden="true"><use href="#ring-${i}"/></svg>`;
}

/**
 * The glitch of the lock when a check says no: the picture is torn into bands that slip sideways, with a ghost of it in
 * the colour of "no". The page's script (src/lockFlow.ts) turns it on for a moment and moves its numbers.
 */
const GLITCH = '<filter id="glitch" x="-10%" y="-5%" width="120%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0 .035" numOctaves="1" seed="1" result="noise"/>'
  + '<feComponentTransfer in="noise" result="bands"><feFuncR type="discrete" tableValues="0 .5 .5 .1 .5 .9 .5 .5 1"/></feComponentTransfer>'
  + '<feDisplacementMap in="SourceGraphic" in2="bands" scale="0" xChannelSelector="R" yChannelSelector="A" result="torn"/>'
  + '<feOffset in="torn" dx="0" result="moved"/><feFlood class="ghost"/><feComposite in2="moved" operator="in" result="ghost"/><feMerge><feMergeNode in="ghost"/><feMergeNode in="torn"/></feMerge></filter>';

/**
 * The lock of the header: the three rings, each turned away from the slot until its check says yes, and the money. The
 * page's script (src/lockFlow.ts) sets `data-at` (how many gates are open) and `data-is`; the style moves the rest.
 */
export function lockSvg(aria: string, sum: string, paid: string): string {
  const rings = RINGS.map((_, i) => `<g class="fly f${i}"><g class="ring r${i}" data-is="shut"><use href="#ring-${i}"/></g></g>`).join('');
  return `<svg id="lock" viewBox="0 0 ${LOCK_SIZE} ${LOCK_SIZE}" role="img" aria-label="${aria}" data-at="0" data-is="busy">${ringDefs()}${GLITCH}<g id="torn">${rings}<g class="money-in"><g class="money"><rect/><text class="sum" x="600" y="3080">${sum}</text><text class="paid" x="600" y="3225">${paid}</text></g></g></g></svg>`;
}

/**
 * Where the words of the intro come from and where they meet, in pixels from the middle of the lock. Each flies to a
 * point on one of three circles, on the line to where it came from.
 */
const TALK_FROM: ReadonlyArray<readonly [number, number]> = [
  [-820, -250], [800, -300], [-760, 330], [780, 170], [-820, 190], [-560, -430], [820, -60], [-840, 40], [560, 400],
  [760, 300], [-620, 410], [830, -180], [-820, -120], [620, -410], [-700, -330], [800, 60], [-780, 260], [700, -240],
];
export const TALK_COUNT = TALK_FROM.length;
export const TALK_STYLE = TALK_FROM.map(([x, y], i) => {
  const angle = Math.atan2(y, x);
  const far = [205, 120, 55][i % 3];
  return `.talk span:nth-child(${i + 1}){--x:${x}px;--y:${y}px;--at:${((i * 10) / 100).toFixed(1)}s;left:${Math.round(far * Math.cos(angle))}px;top:${Math.round(far * Math.sin(angle))}px}`;
}).join('\n');
