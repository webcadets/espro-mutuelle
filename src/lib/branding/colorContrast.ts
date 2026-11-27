// Shared WCAG contrast helpers used across the platform (mutualist portal, admin previews).
// Moved from MutualistLogin.tsx without changing behavior.

export const hexColorPattern = /^#([0-9a-f]{6})$/i;
const MIN_WHITE_TEXT_CONTRAST_RATIO = 4.5;

/** WCAG relative luminance of an sRGB channel (0-255). */
function srgbChannelLuminance(channel: number) {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(r: number, g: number, b: number) {
  return 0.2126 * srgbChannelLuminance(r) + 0.7152 * srgbChannelLuminance(g) + 0.0722 * srgbChannelLuminance(b);
}

export function contrastRatioWithWhite(luminance: number) {
  return 1.05 / (luminance + 0.05);
}

export function hexToRgb(hex: string) {
  const value = parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

export function rgbToHsl(r: number, g: number, b: number) {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === rNorm) h = ((gNorm - bNorm) / delta + (gNorm < bNorm ? 6 : 0)) * 60;
  else if (max === gNorm) h = ((bNorm - rNorm) / delta + 2) * 60;
  else h = ((rNorm - gNorm) / delta + 4) * 60;
  return { h, s, l };
}

export function hslToRgb(h: number, s: number, l: number) {
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hueToRgb = (t: number) => {
    let tNorm = t;
    if (tNorm < 0) tNorm += 1;
    if (tNorm > 1) tNorm -= 1;
    if (tNorm < 1 / 6) return p + (q - p) * 6 * tNorm;
    if (tNorm < 1 / 2) return q;
    if (tNorm < 2 / 3) return p + (q - p) * (2 / 3 - tNorm) * 6;
    return p;
  };
  const hNorm = h / 360;
  return {
    r: hueToRgb(hNorm + 1 / 3) * 255,
    g: hueToRgb(hNorm) * 255,
    b: hueToRgb(hNorm - 1 / 3) * 255,
  };
}

/**
 * Returns a background color guaranteed to keep white text readable (WCAG AA, ratio >= 4.5).
 * Keeps the brand hue/saturation intact and only reduces lightness when the source color is too pale.
 */
export function getAccessibleButtonBackground(color: string | undefined) {
  if (!color || !hexColorPattern.test(color)) return color;
  const { r, g, b } = hexToRgb(color);
  if (contrastRatioWithWhite(relativeLuminance(r, g, b)) >= MIN_WHITE_TEXT_CONTRAST_RATIO) return color;

  const { h, s } = rgbToHsl(r, g, b);
  for (let lightness = 0.4; lightness >= 0; lightness -= 0.05) {
    const darker = hslToRgb(h, s, lightness);
    if (contrastRatioWithWhite(relativeLuminance(darker.r, darker.g, darker.b)) >= MIN_WHITE_TEXT_CONTRAST_RATIO) {
      return rgbToHex(darker.r, darker.g, darker.b);
    }
  }
  return rgbToHex(0, 0, 0);
}

/** Picks white or dark ink text depending on which one is readable (WCAG AA) on the given background. */
export function getReadableTextColor(background: string | undefined, darkText = '#0f172a') {
  if (!background || !hexColorPattern.test(background)) return darkText;
  const { r, g, b } = hexToRgb(background);
  return contrastRatioWithWhite(relativeLuminance(r, g, b)) >= MIN_WHITE_TEXT_CONTRAST_RATIO ? '#ffffff' : darkText;
}
