import { rgbToHsb } from './channels.js';
import { parseColor } from './parse.js';
import { isTransparent, type ColorSaveFormat, type Rgba } from './profile.js';

const pad = (channel: number): string => channel.toString(16).padStart(2, '0');

const formatAlpha = (a: number): string => String(Math.round(a * 100) / 100);

const toHex3Digit = (channel: number): string =>
  Math.round(channel / 17).toString(16);

export const serializeColor = (
  color: Rgba,
  format: ColorSaveFormat,
): string | undefined => {
  const opaque = !isTransparent(color);
  switch (format) {
    case 'hex3':
      if (!opaque) {
        return undefined;
      }
      return `#${toHex3Digit(color.r)}${toHex3Digit(color.g)}${toHex3Digit(color.b)}`;
    case 'rgb':
      return opaque
        ? `rgb(${color.r}, ${color.g}, ${color.b})`
        : `rgba(${color.r}, ${color.g}, ${color.b}, ${formatAlpha(color.a)})`;
    case 'hsb': {
      const { h, s, b } = rgbToHsb(color);
      return opaque
        ? `hsb(${h}, ${s}%, ${b}%)`
        : `hsba(${h}, ${s}%, ${b}%, ${formatAlpha(color.a)})`;
    }
    case 'hex':
    default: {
      const base = `#${pad(color.r)}${pad(color.g)}${pad(color.b)}`;
      // Eight-digit hex quantizes alpha to 1/255, so `rgba(..., 0.5)` stores as
      // `#...80` and reads back as 0.502. That is the precision limit section
      // 18 asks to be documented, not a rounding bug.
      return opaque ? base : `${base}${pad(Math.round(color.a * 255))}`;
    }
  }
};

export const toCssColor = (value: unknown): string | undefined => {
  const parsed = parseColor(value);
  return parsed ? serializeColor(parsed, 'hex') : undefined;
};
