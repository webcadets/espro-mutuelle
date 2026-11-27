// Builds a full mutualist-portal color palette from a mutuelle's primary/secondary colors.
// Source of truth: `mutuelles.primary_color` / `secondary_color` (already populated from the
// logo via colorExtraction.ts when the admin uploads/accepts a detected palette in Settings).
// This file only derives design variants from those two colors — it must not re-implement
// color math already available in colorContrast.ts.
import { hexColorPattern, hexToRgb, rgbToHex, getAccessibleButtonBackground, getReadableTextColor } from './colorContrast';

export const ESPRO_FALLBACK_PRIMARY_COLOR = '#0d9488';
export const ESPRO_FALLBACK_SECONDARY_COLOR = '#0f172a';

export interface MutualistTheme {
  /** Raw brand color, as stored/extracted — for icons, active text, borders accents. */
  primary: string;
  /** Same hue, guaranteed readable with white text — for solid CTA/hero backgrounds. */
  primaryStrong: string;
  /** Mid-tone tint — for secondary accents, hover states. */
  primaryMedium: string;
  /** Very light tint — for active/highlighted backgrounds and pale badges. */
  primaryPale: string;
  /** Light tint — for subtle borders. */
  primaryBorder: string;
  secondary: string;
  secondaryPale: string;
  /** Text color readable on `primary`. */
  textOnPrimary: string;
  /** Text color readable on `primaryStrong`. */
  textOnPrimaryStrong: string;
}

function sanitizeColor(value: string | null | undefined, fallback: string) {
  return value && hexColorPattern.test(value) ? value : fallback;
}

/** Blends a hex color towards white by `ratio` (0 = unchanged, 1 = white). */
function mixWithWhite(hex: string, ratio: number) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * ratio, g + (255 - g) * ratio, b + (255 - b) * ratio);
}

export function buildMutualistTheme(primaryColor?: string | null, secondaryColor?: string | null): MutualistTheme {
  const primary = sanitizeColor(primaryColor, ESPRO_FALLBACK_PRIMARY_COLOR);
  const secondary = sanitizeColor(secondaryColor, ESPRO_FALLBACK_SECONDARY_COLOR);
  const primaryStrong = getAccessibleButtonBackground(primary) ?? primary;

  return {
    primary,
    primaryStrong,
    primaryMedium: mixWithWhite(primary, 0.35),
    primaryPale: mixWithWhite(primary, 0.9),
    primaryBorder: mixWithWhite(primary, 0.7),
    secondary,
    secondaryPale: mixWithWhite(secondary, 0.88),
    textOnPrimary: getReadableTextColor(primary),
    textOnPrimaryStrong: getReadableTextColor(primaryStrong),
  };
}
