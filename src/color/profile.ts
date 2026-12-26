/**
 * Portable color profile derived from the React and Svelte renderer codecs.
 * Copyright (c) 2024 Krasimir Chobantonov; see repository LICENSE.
 * Specification §§18.18.3 and 18.27.
 */
export type ColorSaveFormat = 'hex' | 'hex3' | 'rgb' | 'hsb';

export const COLOR_SAVE_FORMATS: ColorSaveFormat[] = [
  'hex',
  'hex3',
  'rgb',
  'hsb',
];

export const DEFAULT_COLOR_SAVE_FORMAT: ColorSaveFormat = 'hex';

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export const asColorSaveFormat = (value: unknown): ColorSaveFormat =>
  COLOR_SAVE_FORMATS.includes(value as ColorSaveFormat)
    ? (value as ColorSaveFormat)
    : DEFAULT_COLOR_SAVE_FORMAT;

export const isTransparent = (color: Rgba): boolean => color.a < 1;
