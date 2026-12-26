import {
  DEFAULT_GRID_COLUMNS,
  DEFAULT_GAPS,
  type Dimension,
  type LayoutContainerOptions,
  type LayoutDirection,
  type LayoutGapDefaults,
  type LayoutStyle,
} from './sizingTypes.js';
import { isDimension, isPositiveInteger, toCss } from './dimensions.js';

/**
 * `gridColumns`: explicit -> `jsonformsExtended.layoutDefaults.gridColumns` ->
 * 16.
 */
export const resolveGridColumns = (
  options: LayoutContainerOptions | undefined,
  config: unknown,
): number => {
  if (isPositiveInteger(options?.gridColumns)) {
    return options.gridColumns;
  }
  const fromDefaults = layoutDefaultsOf(config)?.gridColumns;
  return isPositiveInteger(fromDefaults) ? fromDefaults : DEFAULT_GRID_COLUMNS;
};

/** `wrap`: explicit -> `jsonformsExtended.layoutDefaults.wrap` -> false. */
export const resolveWrap = (
  options: LayoutContainerOptions | undefined,
  config: unknown,
): boolean => {
  if (typeof options?.wrap === 'boolean') {
    return options.wrap;
  }
  const fromDefaults = layoutDefaultsOf(config)?.wrap;
  return typeof fromDefaults === 'boolean' ? fromDefaults : false;
};

/**
 * `gap`: explicit -> `jsonformsExtended.layoutDefaults.gap` -> the renderer
 * default for this direction.
 *
 * `direction` is required rather than defaulted: renderer families may supply
 * different defaults for the two directions, and a caller that forgot to pass it would silently give
 * a column the row's gutter.
 */
export const resolveGap = (
  options: LayoutContainerOptions | undefined,
  config: unknown,
  direction: LayoutDirection,
  defaults: LayoutGapDefaults = DEFAULT_GAPS,
): Dimension => {
  if (isDimension(options?.gap)) {
    return options.gap;
  }
  const fromDefaults = layoutDefaultsOf(config)?.gap;
  if (isDimension(fromDefaults)) {
    return fromDefaults;
  }
  return defaults[direction];
};

/** Vendor defaults are supplied by the calling adapter. */
export function resolveMinItemWidth(
  options: LayoutContainerOptions | undefined,
  fallback?: Dimension,
): Dimension | undefined {
  return isDimension(options?.minItemWidth)
    ? options.minItemWidth
    : isDimension(fallback)
      ? fallback
      : undefined;
}
const layoutDefaultsOf = (
  config: unknown,
): (LayoutContainerOptions & { gridColumns?: number }) | undefined => {
  const extended = (config as Record<string, unknown> | undefined)?.[
    'jsonformsExtended'
  ] as Record<string, unknown> | undefined;
  const defaults = extended?.['layoutDefaults'];
  return defaults && typeof defaults === 'object'
    ? (defaults as LayoutContainerOptions)
    : undefined;
};

const ALIGN: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
};

const JUSTIFY: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  'space-between': 'space-between',
  'space-around': 'space-around',
  'space-evenly': 'space-evenly',
};

export interface ContainerOptionDiagnostic {
  code: 'layout.invalidOption' | 'layout.unsupportedOption';
  message: string;
}

/** Invalid local and global layout defaults still fall back, but must not fail silently. */
export function containerOptionDiagnostics(
  options: LayoutContainerOptions | undefined,
  config: unknown,
  direction: LayoutDirection,
  splitter = false,
): ContainerOptionDiagnostic[] {
  const diagnostics: ContainerOptionDiagnostic[] = [];
  const sources = [
    ['options', options],
    ['config.jsonformsExtended.layoutDefaults', layoutDefaultsOf(config)],
  ] as const;
  for (const [source, values] of sources) {
    if (!values) continue;
    const check = (
      key: keyof LayoutContainerOptions,
      valid: boolean,
      requirement: string,
    ) => {
      if (values[key] !== undefined && !valid)
        diagnostics.push({
          code: 'layout.invalidOption',
          message: `${source}.${key} must be ${requirement}; ignored.`,
        });
    };
    check('gap', isDimension(values.gap), 'a non-negative dimension');
    if (source === 'options')
      check(
        'minItemWidth',
        isDimension(values.minItemWidth),
        'a non-negative dimension',
      );
    check('wrap', typeof values.wrap === 'boolean', 'a boolean');
    check(
      'align',
      typeof values.align === 'string' && Object.hasOwn(ALIGN, values.align),
      'a supported alignment',
    );
    check(
      'justify',
      typeof values.justify === 'string' &&
        Object.hasOwn(JUSTIFY, values.justify),
      'a supported justification',
    );
    if (direction === 'row')
      check(
        'gridColumns',
        isPositiveInteger(values.gridColumns),
        'a positive integer',
      );
    else if (source === 'options' && values.gridColumns !== undefined)
      diagnostics.push({
        code: 'layout.unsupportedOption',
        message:
          'options.gridColumns has no effect in a vertical layout; ignored.',
      });
    if (source === 'options' && !splitter && values.resizable !== undefined)
      diagnostics.push({
        code: 'layout.unsupportedOption',
        message:
          'options.resizable has no effect outside a split layout; ignored.',
      });
  }
  return diagnostics;
}

/** "justify = main axis; align = cross axis." */
export const containerStyle = (
  options: LayoutContainerOptions | undefined,
  config: unknown,
  direction: LayoutDirection,
  defaults: LayoutGapDefaults = DEFAULT_GAPS,
): LayoutStyle => {
  const wrap = resolveWrap(options, config);
  return {
    display: 'flex',
    flexDirection: direction,
    // "Structural layouts have no implicit outer padding."
    padding: 0,
    // "Gap applies only between effective visible immediate children", which
    // is exactly what CSS `gap` does.
    gap: toCss(resolveGap(options, config, direction, defaults)),
    flexWrap: wrap ? 'wrap' : 'nowrap',
    alignItems:
      typeof options?.align === 'string' && Object.hasOwn(ALIGN, options.align)
        ? ALIGN[options.align]
        : undefined,
    justifyContent:
      typeof options?.justify === 'string' &&
      Object.hasOwn(JUSTIFY, options.justify)
        ? JUSTIFY[options.justify]
        : undefined,
    minWidth: 0,
  };
};
