import sharp from 'sharp';
import { paletteFromPixels, type Palette } from './palette';
import { scenes } from './scenes';

const cache = new Map<string, Promise<Palette>>();

/** Runs at build time only. A thumbnail that cannot be read never fails the build. */
export function getCoverPalette(videoId: string): Promise<Palette> {
  let palette = cache.get(videoId);
  if (!palette) {
    palette = read(videoId);
    cache.set(videoId, palette);
  }
  return palette;
}

async function read(videoId: string): Promise<Palette> {
  try {
    const response = await fetch(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const pixels = await sharp(Buffer.from(await response.arrayBuffer()))
      .resize(64, 36, { fit: 'fill' })
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer();
    return paletteFromPixels(pixels) ?? scenes.covers;
  } catch (error) {
    console.warn(`[翻唱] 讀不到 ${videoId} 的封面顏色，先用預設色：${String(error)}`);
    return scenes.covers;
  }
}
