/**
 * THE LIGHT BEHIND THE LOCK in the header of the OBT landing page: one small shader (WebGL) on a canvas behind the rings.
 * It is dim while the checks run. When the money is in, a wave of green goes out from the middle and a green light stays.
 * When a check says no, the light is torn into bands for a moment and turns to the colour of "no". Its colours are the
 * page's own (design.ts), read from the style. It asks for nothing from outside, and it draws only while it is seen.
 *
 * A browser with no WebGL, and a visitor who asked for less motion, see the page's plain light instead (a gradient in
 * the style): `startLight` then gives null and leaves the page as it is.
 */
/**
 * THE GLITCH, one rule for the picture of the lock (lockFlow.ts) and for this light: when a check says no they show two
 * torn looks, each HELD STILL, and then they are whole again. So no spot of the screen changes more than three times: a
 * glitch stays under the three flashes a second that can harm a person (WCAG 2.2, 2.3.1). A tear that slides is worse,
 * not better: a thin line that moves over a spot makes it flicker (measured, 28 December 2026). `seed` says which look.
 */
const TEARS = [{ until: 240, by: 1 }, { until: 460, by: 0.45 }] as const;
export const GLITCH_MS = 460;
/** The look `ms` after the "no": which one, and how torn it is (0 to 1). */
export function tearAt(ms: number): { seed: number; by: number } {
  const i = TEARS.findIndex((t) => ms < t.until);
  return i < 0 ? { seed: 0, by: 0 } : { seed: i + 1, by: TEARS[i].by };
}

export interface LockLight { set(is: 'busy' | 'in' | 'no'): void }

const VERTEX = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
/** `at`: seconds since the last answer. `yes`, `no`: how far each light is on (0 to 1). `tear`: how torn it is; `seed`: which tear. */
const FRAGMENT = `precision mediump float;varying vec2 v;uniform float time,at,yes,no,tear,seed;uniform vec3 dim,good,bad;
float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 q=v;
float band=floor(q.y*14.+h(vec2(seed,3.))*6.);q.x+=tear*(h(vec2(band,seed))-.5)*.9*step(.55,h(vec2(seed,band)));
float r=length(q),a=atan(q.y,q.x);
float fall=pow(max(0.,1.-r),1.7);
float lines=.5+.5*sin(r*88.-time*.9+3.*sin(a*3.+time*.21))*smoothstep(.1,.4,r);
float glow=fall*(.62+.38*lines);
float wave=yes*exp(-pow((r-at*1.15)*8.,2.))*max(0.,1.-r)*1.5;
float grain=(h(v*437.)-.5)*.05*fall;
float scan=1.-tear*.55*step(.5,fract(gl_FragCoord.y*.25));
vec3 c=dim*glow*.13*(1.-max(yes,no))+good*(glow*.42*yes+wave)+bad*(glow*.36*no+tear*fall*.5*step(.8,h(vec2(band+9.,seed))));
c=max(vec3(0.),(c+grain)*scan);gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`;

/** Three numbers from 0 to 1 of a colour of the design (`#rrggbb`). */
const rgbOf = (hex: string): [number, number, number] => {
  const n = parseInt(hex.trim().slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Starts the light on `canvas`, or gives null when this browser cannot draw it. */
export function startLight(canvas: HTMLCanvasElement): LockLight | null {
  const win = canvas.ownerDocument.defaultView;
  if (!win || typeof win.IntersectionObserver !== 'function') return null;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader || !program) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const place = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  const style = win.getComputedStyle(canvas);
  for (const [name, color] of [['dim', '--bone'], ['good', '--green'], ['bad', '--coral']]) gl.uniform3fv(place(name), rgbOf(style.getPropertyValue(color)));
  const [time, at, yes, no, tear, seed] = ['time', 'at', 'yes', 'no', 'tear', 'seed'].map(place);

  // Asked at each frame: a visitor can ask for less motion while the page is open. Then nothing in the light moves: its lines
  // stand still, no wave goes out and it is never torn. It only fades from one colour to the next.
  const less = win.matchMedia('(prefers-reduced-motion: reduce)');
  let is: 'busy' | 'in' | 'no' = 'busy';
  let since = 0;
  const on = { yes: 0, no: 0 };
  let seen = false;
  let frame = 0;
  const draw = (now: number): void => {
    frame = seen ? win.requestAnimationFrame(draw) : 0;
    const size = Math.min(900, Math.round(canvas.clientWidth * Math.min(1.5, win.devicePixelRatio || 1)));
    if (canvas.width !== size) { canvas.width = size; canvas.height = size; gl.viewport(0, 0, size, size); }
    const age = (now - since) / 1000;
    // The money needs a moment to get to the middle: the green comes with it.
    on.yes += ((is === 'in' && age > 0.75 ? 1 : 0) - on.yes) * 0.09;
    on.no += ((is === 'no' ? 1 : 0) - on.no) * 0.16;
    gl.uniform1f(time, less.matches ? 0 : now / 1000 % 1000);
    // 9 seconds on, the wave is far outside the picture.
    gl.uniform1f(at, less.matches ? 9 : Math.max(0, age - 0.75));
    gl.uniform1f(yes, on.yes);
    gl.uniform1f(no, on.no);
    const torn = tearAt(is === 'no' && !less.matches ? now - since : GLITCH_MS);
    gl.uniform1f(tear, torn.by);
    gl.uniform1f(seed, torn.seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  new win.IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    if (seen && frame === 0) frame = win.requestAnimationFrame(draw);
  }).observe(canvas);
  return { set(next) { if (next !== is) { is = next; since = win.performance.now(); } } };
}
