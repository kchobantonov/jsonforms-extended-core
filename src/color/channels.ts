import type { Rgba } from './profile.js';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const normalizeHue = (hue: number): number => {
  const rounded = Math.round(hue);
  return ((rounded % 360) + 360) % 360;
};

const hueToRgbChannel = (p: number, q: number, t: number): number => {
  let shifted = t;
  if (shifted < 0) shifted += 1;
  if (shifted > 1) shifted -= 1;
  if (shifted < 1 / 6) return p + (q - p) * 6 * shifted;
  if (shifted < 1 / 2) return q;
  if (shifted < 2 / 3) return p + (q - p) * (2 / 3 - shifted) * 6;
  return p;
};

export const hslToRgb = (
  h: number,
  s: number,
  l: number,
): { r: number; g: number; b: number } => {
  const hue = normalizeHue(h) / 360;
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;
  if (saturation === 0) {
    const gray = Math.round(lightness * 255);
    return { r: gray, g: gray, b: gray };
  }
  const q =
    lightness < 0.5
      ? lightness * (1 + saturation)
      : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  return {
    r: Math.round(hueToRgbChannel(p, q, hue + 1 / 3) * 255),
    g: Math.round(hueToRgbChannel(p, q, hue) * 255),
    b: Math.round(hueToRgbChannel(p, q, hue - 1 / 3) * 255),
  };
};

export const hsbToRgb = (
  h: number,
  s: number,
  b: number,
): { r: number; g: number; b: number } => {
  const hue = normalizeHue(h) / 60;
  const saturation = clamp(s, 0, 100) / 100;
  const brightness = clamp(b, 0, 100) / 100;
  const sector = Math.floor(hue) % 6;
  const offset = hue - Math.floor(hue);
  const p = brightness * (1 - saturation);
  const q = brightness * (1 - saturation * offset);
  const t = brightness * (1 - saturation * (1 - offset));
  const [r, g, blue] = [
    [brightness, t, p],
    [q, brightness, p],
    [p, brightness, t],
    [p, q, brightness],
    [t, p, brightness],
    [brightness, p, q],
  ][sector];
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(blue * 255),
  };
};

export const rgbToHsb = (color: Rgba): { h: number; s: number; b: number } => {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  return {
    h: delta === 0 ? 0 : normalizeHue(hueOf(r, g, b, max, delta)),
    s: max === 0 ? 0 : Math.round((delta / max) * 100),
    b: Math.round(max * 100),
  };
};

const hueOf = (
  r: number,
  g: number,
  b: number,
  max: number,
  delta: number,
): number => {
  const sixth =
    max === r
      ? ((g - b) / delta + (g < b ? 6 : 0)) / 6
      : max === g
        ? ((b - r) / delta + 2) / 6
        : ((r - g) / delta + 4) / 6;
  return sixth * 360;
};
