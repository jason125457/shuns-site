import { paletteFromHues, type Palette } from './palette';

/** Hues (OKLCH degrees) for each scene, all between deep blue, violet and sunset orange. */
export const scenes = {
  hero: paletteFromHues(300, 335, 10),
  covers: paletteFromHues(280, 300, 40),
  projects: paletteFromHues(270, 285, 325),
  photos: paletteFromHues(262, 285, 42),
  about: paletteFromHues(300, 345, 48),
} satisfies Record<string, Palette>;

/** For a `data-palette` attribute; haze.ts reads it back. */
export const paletteAttr = ({ deep, mid, glow }: Palette) => [...deep, ...mid, ...glow].join(',');
