import { rgbToHex } from './colorContrast';

export interface DetectedLogoColors {
  primary: string;
  secondary: string;
}

// Pixels lighter than this (per channel, 0-255) are treated as background/whitespace and ignored.
const NEAR_WHITE_THRESHOLD = 240;
// Alpha below this (0-255) is treated as transparent and ignored.
const MIN_OPAQUE_ALPHA = 128;
// Channel values are bucketed to this step so visually-similar shades are grouped together.
const QUANTIZE_STEP = 16;
// Minimum size (in the reduced RGB channel distance) for a second cluster to count as a distinct "secondary" color.
const MIN_SECONDARY_DISTANCE = 40;
// Logos are downscaled to this max dimension before sampling — extraction only needs to be approximate.
const SAMPLE_SIZE = 64;

function quantizeChannel(value: number) {
  return Math.min(255, Math.round(value / QUANTIZE_STEP) * QUANTIZE_STEP);
}

function colorDistance(a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

/**
 * Analyzes a logo image entirely in the browser (Canvas API) and proposes a primary/secondary
 * color pair based on the most frequent non-background, non-transparent pixel clusters.
 * Returns null if the image can't be analyzed or no meaningful color is found — callers must
 * treat this as "extraction failed" and keep whatever colors are already set, never block on it.
 */
export async function extractDominantColors(file: File): Promise<DetectedLogoColors | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, SAMPLE_SIZE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const { data } = ctx.getImageData(0, 0, width, height);
    const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < MIN_OPAQUE_ALPHA) continue;
      if (r >= NEAR_WHITE_THRESHOLD && g >= NEAR_WHITE_THRESHOLD && b >= NEAR_WHITE_THRESHOLD) continue;

      const key = `${quantizeChannel(r)},${quantizeChannel(g)},${quantizeChannel(b)}`;
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.r += r;
        bucket.g += g;
        bucket.b += b;
        bucket.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
    }

    if (buckets.size === 0) return null;

    const clusters = [...buckets.values()]
      .map((bucket) => ({ r: bucket.r / bucket.count, g: bucket.g / bucket.count, b: bucket.b / bucket.count, count: bucket.count }))
      .sort((clusterA, clusterB) => clusterB.count - clusterA.count);

    const primary = clusters[0];
    const secondary = clusters.find((cluster) => colorDistance(cluster, primary) >= MIN_SECONDARY_DISTANCE);

    const primaryHex = rgbToHex(primary.r, primary.g, primary.b);
    if (secondary) {
      return { primary: primaryHex, secondary: rgbToHex(secondary.r, secondary.g, secondary.b) };
    }

    // Monochrome logo: derive a darker variant of the same hue as the secondary accent.
    return { primary: primaryHex, secondary: rgbToHex(primary.r * 0.6, primary.g * 0.6, primary.b * 0.6) };
  } catch (error) {
    console.error('logo color extraction failed', error);
    return null;
  }
}
