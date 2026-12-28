export type LayoutStyle = Record<string, string | number | undefined>;

/**
 * The portable layout sizing model, sections 6 and 7.
 *
 * Two kinds of option, on two different elements:
 *
 * - **`options.layout` on a child** says how that child participates in its
 *   parent - `span`, `weight`, `width`, `height` and the min/max constraints.
 * - **flat options on the layout** configure the container itself - `gap`,
 *   `wrap`, `align`, `justify`, `minItemWidth`, and `gridColumns` for a
 *   horizontal layout.
 *
 * "Flat layout options configure immediate children. `options.layout`
 * configures child participation."
 *
 * This module is pure: it turns those options into CSS and a list of
 * diagnostics, and knows nothing about a specific component library.
 */

/** "On web numeric Dimension means CSS px". */
export type Dimension = number | string;

export interface LayoutItemOptions {
  span?: number;
  weight?: number;
  width?: Dimension;
  minWidth?: Dimension;
  maxWidth?: Dimension;
  height?: Dimension;
  minHeight?: Dimension;
  maxHeight?: Dimension;
  /** Reserved by the specification; accepted and ignored. */
  start?: number;
  /** Overrides selected by the immediate horizontal parent. */
  responsive?: Record<string, Omit<LayoutItemOptions, 'responsive' | 'start'>>;
}

export interface LayoutContainerOptions {
  gap?: Dimension;
  wrap?: boolean;
  minItemWidth?: Dimension;
  align?: 'start' | 'center' | 'end' | 'stretch';
  justify?:
    | 'start'
    | 'center'
    | 'end'
    | 'space-between'
    | 'space-around'
    | 'space-evenly';
  resizable?: boolean;
  /** Horizontal layouts only. */
  gridColumns?: number;
  /** Minimum logical content-box sizes in CSS pixels. */
  breakpoints?: Record<string, number>;
}

export type LayoutDirection = 'row' | 'column';

/** The renderer default, the last step of the `gridColumns` chain. */
export const DEFAULT_GRID_COLUMNS = 16;

/** Portable fallbacks; an explicit adapter override remains available. */
export type LayoutGapDefaults = Record<LayoutDirection, Dimension>;
export const DEFAULT_GAPS: LayoutGapDefaults = { row: 16, column: 16 };

export interface LayoutDiagnostic {
  /** Index of the child it concerns, or -1 for the container. */
  index: number;
  message: string;
}
