/**
 * The moving colour behind the whole page. One small WebGL canvas, drawn at a fraction of the
 * screen size and stretched, because the picture is only soft shapes. Without WebGL the CSS
 * gradient on the same element stays, coloured by the same three variables.
 */

const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float drift;
uniform vec3 deep;
uniform vec3 mid;
uniform vec3 glow;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float cloud(vec2 p) {
  return noise(p) * 0.75 + noise(p * 2.1 + 7.3) * 0.25;
}

void main() {
  vec2 uv = gl_FragCoord.xy / min(size.x, size.y);
  uv.y -= drift;
  float t = time * 0.05;
  vec2 bend = vec2(cloud(uv * 0.8 + t), cloud(uv * 0.8 + vec2(5.2, 1.3) - t));
  float a = cloud(uv * 0.6 + bend * 1.1 + vec2(t * 0.6, 0.0));
  float b = cloud(uv * 0.55 - bend * 1.0 + vec2(9.1, 3.7 + t * 0.7));
  vec3 colour = mix(deep, mid, smoothstep(0.12, 0.78, a));
  colour = mix(colour, glow, smoothstep(0.34, 0.86, b));
  gl_FragColor = vec4(colour, 1.0);
}`;

/** Longest side of the canvas in pixels; the shapes are far bigger than one of these. */
const MAX_SIDE = 220;
const FRAME_MS = 1000 / 30;
/** Time for a colour change to be about two thirds done. */
const FADE_MS = 600;

const parse = (value: string) => value.split(',').map(Number);

export function startHaze(): void {
  const root = document.documentElement;
  const canvas = document.querySelector<HTMLCanvasElement>('[data-haze]');
  const sceneEls = [...document.querySelectorAll<HTMLElement>('[data-palette]')];
  if (!canvas || sceneEls.length === 0) return;

  let target = parse(sceneEls[0].dataset.palette!);
  let current = [...target];
  const draw = createRenderer(canvas);
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function paintFallback() {
    ['--haze-deep', '--haze-mid', '--haze-glow'].forEach((name, i) => {
      root.style.setProperty(name, `rgb(${target.slice(i * 3, i * 3 + 3).join(' ')})`);
    });
  }

  let last = 0;
  let clock = 0;
  let frame = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (elapsed < FRAME_MS) return;
    last = now;
    // A tab that was in the background must not jump ahead.
    const step = Math.min(elapsed, 100);
    clock += step / 1000;
    const amount = 1 - Math.exp(-step / FADE_MS);
    current = current.map((value, i) => value + (target[i] - value) * amount);
    draw?.(current, clock, scrollY / innerHeight);
  }

  function drawOnce() {
    current = [...target];
    draw?.(current, 0, 0);
  }

  function restart() {
    cancelAnimationFrame(frame);
    if (still.matches || !draw) drawOnce();
    else frame = requestAnimationFrame(tick);
  }

  function setPalette(value: string) {
    target = parse(value);
    paintFallback();
    if (still.matches) drawOnce();
  }

  // The scene crossing the middle of the screen owns the colour.
  let active: HTMLElement | undefined;
  const watcher = new IntersectionObserver(
    (entries) => {
      const entry = entries.find((e) => e.isIntersecting);
      if (!entry) return;
      active = entry.target as HTMLElement;
      setPalette(active.dataset.palette!);
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  for (const el of sceneEls) watcher.observe(el);

  // Picking a song changes its scene's palette.
  const changes = new MutationObserver(() => {
    if (active) setPalette(active.dataset.palette!);
  });
  for (const el of sceneEls) {
    changes.observe(el, { attributes: true, attributeFilter: ['data-palette'] });
  }

  still.addEventListener('change', restart);
  addEventListener('resize', () => still.matches && drawOnce());
  paintFallback();
  restart();
}

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const [size, time, drift] = ['size', 'time', 'drift'].map(uniform);
  const colours = ['deep', 'mid', 'glow'].map(uniform);

  // Losing the GPU context hides the canvas, which uncovers the CSS gradient.
  canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('is-live'));
  canvas.classList.add('is-live');

  return (palette: number[], seconds: number, scroll: number) => {
    const scale = MAX_SIDE / Math.max(innerWidth, innerHeight);
    const width = Math.max(1, Math.round(innerWidth * scale));
    const height = Math.max(1, Math.round(innerHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform2f(size, width, height);
    gl.uniform1f(time, seconds);
    gl.uniform1f(drift, scroll * 0.18);
    colours.forEach((location, i) => {
      const [r, g, b] = palette.slice(i * 3, i * 3 + 3);
      gl.uniform3f(location, r / 255, g / 255, b / 255);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
