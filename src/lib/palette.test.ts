import { describe, expect, it } from 'vitest';
import { oklch, paletteFromPixels, type Palette, type Rgb } from './palette';
import { scenes } from './scenes';

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** --fg-muted in tokens.css, the dimmest text on the page. */
const MUTED: Rgb = [216, 206, 224];
const fill = (rgb: Rgb, count: number) => Array.from({ length: count }, () => rgb).flat();
const readable = ({ deep, mid, glow }: Palette) =>
  [deep, mid, glow].every((colour) => contrast(MUTED, colour) >= 4.5);

describe('palettes', () => {
  it('keeps every scene readable', () => {
    for (const palette of Object.values(scenes)) expect(readable(palette)).toBe(true);
  });

  it('keeps any cover readable, whatever its hue', () => {
    for (let hue = 0; hue < 360; hue += 15) {
      const palette = paletteFromPixels(fill(oklch(0.7, 0.15, hue), 50));
      expect(palette && readable(palette), `hue ${hue}`).toBe(true);
    }
  });

  it('puts the warm colour in the glow and the cool one behind it', () => {
    const palette = paletteFromPixels([...fill([30, 90, 190], 60), ...fill([240, 130, 50], 40)])!;
    expect(palette.glow[0]).toBeGreaterThan(palette.glow[2]);
    expect(palette.mid[2]).toBeGreaterThan(palette.mid[0]);
  });

  it('gives different covers different colours', () => {
    const blue = paletteFromPixels(fill([30, 90, 190], 50));
    const red = paletteFromPixels(fill([190, 40, 40], 50));
    expect(blue).not.toEqual(red);
  });

  it('turns yellow light into orange, never olive', () => {
    const { deep, mid, glow } = paletteFromPixels(fill([225, 190, 90], 50))!;
    for (const [r, g] of [deep, mid, glow]) expect(r).toBeGreaterThan(g * 1.5);
  });

  it('returns null for a grey picture', () => {
    expect(paletteFromPixels(fill([120, 120, 120], 50))).toBeNull();
  });
});
