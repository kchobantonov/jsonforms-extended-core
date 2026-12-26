import { hsbToRgb, hslToRgb } from './channels.js';
import type { Rgba } from './profile.js';

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNCTIONAL = /^(rgba?|hsla?|hsba?)\(([^()]*)\)$/i;

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)%?$/;

type ColorArgument = { value: number; percent: boolean };

const parseArgs = (text: string): ColorArgument[] | undefined => {
  // CSS Color 4 permits `rgb(0 255 0 / 50%)`; the specification's initial
  // profile is the comma-separated form only, so a space-separated argument
  // list is a parse failure rather than a second accepted syntax.
  const parts = text.split(',').map((part) => part.trim());
  const parsed = parts.map((part) => {
    if (!NUMBER.test(part)) {
      return undefined;
    }
    const percent = part.endsWith('%');
    return {
      value: Number(percent ? part.slice(0, -1) : part),
      percent,
    };
  });
  return parsed.every(
    (part) => part !== undefined && Number.isFinite(part.value),
  )
    ? (parsed as ColorArgument[])
    : undefined;
};

const parseAlpha = (arg: ColorArgument | undefined): number | undefined => {
  if (arg === undefined) {
    return 1;
  }
  const alpha = arg.percent ? arg.value / 100 : arg.value;
  return alpha >= 0 && alpha <= 1 ? alpha : undefined;
};

const expand3 = (hex: string): string =>
  [...hex].map((digit) => digit + digit).join('');

function parseHex(text: string): Rgba {
  const digits = text.slice(1);
  const full = digits.length === 3 ? expand3(digits) : digits;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
    a: full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1,
  };
}

function parseRgb(args: ColorArgument[], alpha: number): Rgba | undefined {
  const channels = args;
  if (
    channels.some(
      ({ value: channel, percent }) =>
        percent || !Number.isInteger(channel) || channel < 0 || channel > 255,
    )
  ) {
    return undefined;
  }
  return {
    r: channels[0].value,
    g: channels[1].value,
    b: channels[2].value,
    a: alpha,
  };
}

function parseFunctional(text: string): Rgba | undefined {
  const functional = FUNCTIONAL.exec(text);
  if (!functional) {
    return undefined;
  }
  const name = functional[1].toLowerCase();
  const args = parseArgs(functional[2]);
  if (!args || args.length < 3 || args.length > 4) {
    return undefined;
  }
  // `rgba(...)` with three arguments is opaque, and `rgb(...)` with four
  // carries alpha; CSS Color 4 made the two names synonyms, and rejecting the
  // combination would refuse text browsers accept.
  const alpha = parseAlpha(args[3]);
  if (alpha === undefined) {
    return undefined;
  }
  const channels = args.slice(0, 3);
  if (name.startsWith('rgb')) return parseRgb(channels, alpha);
  return parseHue(name, channels, alpha);
}

function parseHue(
  name: string,
  args: ColorArgument[],
  alpha: number,
): Rgba | undefined {
  // The `%` sign is optional on input for saturation, lightness and
  // brightness - a hand-typed `hsl(120, 100, 50)` means the obvious thing -
  // but serialization always writes it.
  const hue = args[0].percent ? undefined : args[0].value;
  if (hue === undefined) {
    return undefined;
  }
  const second = args[1].value;
  const third = args[2].value;
  if (second < 0 || second > 100 || third < 0 || third > 100) {
    return undefined;
  }
  const rgb = name.startsWith('hsl')
    ? hslToRgb(hue, second, third)
    : hsbToRgb(hue, second, third);
  return { ...rgb, a: alpha };
}

export function parseColor(value: unknown): Rgba | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return HEX.test(text) ? parseHex(text) : parseFunctional(text);
}

export const isColor = (value: unknown): value is string =>
  parseColor(value) !== undefined;
