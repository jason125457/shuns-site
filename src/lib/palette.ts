/** Colours of the haze behind the page: 0–255 sRGB triples. */
export type Rgb = [number, number, number];

export interface Palette {
  /** Darkest, fills most of the screen. */
  deep: Rgb;
  mid: Rgb;
  /** Brightest. Kept dark enough for body text to stay readable on top of it. */
  glow: Rgb;
}

const LEVELS = {
  deep: { l: 0.17, c: 0.06 },
  mid: { l: 0.32, c: 0.13 },
  glow: { l: 0.45, c: 0.16 },
};

const toLinear = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const toByte = (v: number) =>
  Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

function rgbToOklab([r, g, b]: Rgb) {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Lowers the chroma until the colour fits in sRGB, so hue and lightness stay as asked. */
export function oklch(l: number, c: number, hue: number): Rgb {
  const h = (hue * Math.PI) / 180;
  for (let chroma = c; ; chroma = Math.max(0, chroma - 0.005)) {
    const a = chroma * Math.cos(h);
    const b = chroma * Math.sin(h);
    const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const linear = [
      4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
      -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
      -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
    ];
    if (chroma === 0 || linear.every((v) => v >= 0 && v <= 1)) {
      return linear.map((v) => toByte(Math.min(1, Math.max(0, v)))) as Rgb;
    }
  }
}

/** Same three lightness steps every time; only the hues differ from scene to scene. */
export function paletteFromHues(deep: number, mid: number, glow: number): Palette {
  return {
    deep: oklch(LEVELS.deep.l, LEVELS.deep.c, deep),
    mid: oklch(LEVELS.mid.l, LEVELS.mid.c, mid),
    glow: oklch(LEVELS.glow.l, LEVELS.glow.c, glow),
  };
}

const BINS = 24;
const BIN = 360 / BINS;
const hueDistance = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Reads the hues of a picture. `pixels` is packed RGB. Returns null for a picture without colour. */
export function paletteFromPixels(pixels: ArrayLike<number>): Palette | null {
  const all = new Array<number>(BINS).fill(0);
  const dark = new Array<number>(BINS).fill(0);
  const light = new Array<number>(BINS).fill(0);
  let total = 0;
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const { l, a, b } = rgbToOklab([pixels[i], pixels[i + 1], pixels[i + 2]]);
    const chroma = Math.hypot(a, b);
    if (chroma < 0.02) continue;
    const measured = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    // Yellow this dark turns to mud and olive, so it leans to orange, as it does at dusk.
    const hue = measured > 60 && measured < 130 ? 52 : measured;
    const bin = Math.floor(hue / BIN) % BINS;
    (l < 0.4 ? dark : light)[bin] += chroma;
    all[bin] += chroma;
    total += chroma;
  }
  if (total / (pixels.length / 3) < 0.005) return null;

  /** The strongest hue, averaged with its neighbours so similar pictures still differ a little. */
  const strongest = (bins: number[]) => {
    const top = bins.indexOf(Math.max(...bins));
    const [before, after] = [bins[(top + BINS - 1) % BINS], bins[(top + 1) % BINS]];
    const shift = (after - before) / (before + bins[top] + after);
    return ((top + 0.5 + shift) * BIN + 360) % 360;
  };
  // The lit parts set the mood; a dark picture has only its shadows to go by.
  const lit = Math.max(...light) > 0 ? light : all;
  const main = strongest(lit);
  // A second colour only counts if it is clearly another hue and more than a speck.
  const others = all.map((w, i) => (hueDistance((i + 0.5) * BIN, main) >= 45 ? w : 0));
  const second = Math.max(...others) > total * 0.03 ? strongest(others) : main;
  // Warm colours glow, cool colours recede: that is what makes it read as dusk.
  const warmth = (hue: number) => hueDistance(hue, 50);
  const [glow, mid] = warmth(main) <= warmth(second) ? [main, second] : [second, main];
  const deep = Math.max(...dark) > 0 ? strongest(dark) : mid;
  return paletteFromHues(second === main ? deep : mid, second === main ? main - 25 : mid, glow);
}
