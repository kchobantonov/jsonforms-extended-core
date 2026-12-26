import type { LayoutElement } from './context.js';
import type {
  Dimension,
  LayoutDirection,
  LayoutItemOptions,
  LayoutStyle,
} from './sizingTypes.js';
import {
  isDimension,
  isPositiveInteger,
  isUsableWeight,
  toCss,
} from './dimensions.js';

/**
 * The span width formula, with the gap accounted for.
 *
 * For usable row width W, G grid columns and gap g the specification gives
 *
 *     c = (W - (G - 1) * g) / G
 *     spanWidth(n) = n * c + (n - 1) * g
 *
 * which rearranges to a form CSS can evaluate without knowing W:
 *
 *     spanWidth(n) = (n / G) * W - g * (G - n) / G
 */
export const spanBasis = (
  span: number,
  grid: number,
  gap: Dimension,
): string => {
  const percent = (span / grid) * 100;
  const gapShare = (grid - span) / grid;
  if (gapShare === 0) {
    return `${percent}%`;
  }
  return `calc(${percent}% - ${gapShare} * ${toCss(gap)})`;
};

export const itemOptionsOf = (
  element: LayoutElement | undefined,
): LayoutItemOptions | undefined => {
  const layout = (element as { options?: Record<string, unknown> })?.options?.[
    'layout'
  ];
  return layout && typeof layout === 'object'
    ? (layout as LayoutItemOptions)
    : undefined;
};

export interface ItemSizing {
  style: LayoutStyle;
  diagnostics: string[];
  diagnosticEntries: LayoutItemDiagnostic[];
}

export interface LayoutItemDiagnostic {
  code:
    | 'layout.invalidOption'
    | 'layout.unsupportedOption'
    | 'layout.spanUnsupported'
    | 'layout.spanClamped'
    | 'layout.multipleSizingModes';
  message: string;
}

type Diagnose = (code: LayoutItemDiagnostic['code'], message: string) => void;
type DimensionKey =
  | 'width'
  | 'height'
  | 'minWidth'
  | 'maxWidth'
  | 'minHeight'
  | 'maxHeight';

function dimension(
  value: unknown,
  key: DimensionKey,
  diagnose: Diagnose,
): Dimension | undefined {
  if (value === undefined) return undefined;
  if (isDimension(value)) return value;
  diagnose(
    'layout.invalidOption',
    `\`${key}\` must be a non-negative dimension; ignored.`,
  );
  return undefined;
}

function resolveSpan(
  value: unknown,
  horizontal: boolean,
  grid: number,
  diagnose: Diagnose,
): number | undefined {
  if (value === undefined) return undefined;
  if (!isPositiveInteger(value)) {
    diagnose(
      'layout.invalidOption',
      '`span` must be a positive integer; ignored.',
    );
    return undefined;
  }
  if (!horizontal) {
    diagnose(
      'layout.spanUnsupported',
      '`span` has no effect in a vertical layout; ignored.',
    );
    return undefined;
  }
  if (value > grid) {
    diagnose(
      'layout.spanClamped',
      `\`span\` ${value} exceeds gridColumns ${grid}; clamped to ${grid}.`,
    );
    return grid;
  }
  return value;
}

function resolveWeight(value: unknown, diagnose: Diagnose): number | undefined {
  if (value === undefined || isUsableWeight(value)) return value;
  diagnose(
    'layout.invalidOption',
    '`weight` must be a finite number greater than 0; ignored.',
  );
  return undefined;
}

function mainFlex(
  main: Dimension | undefined,
  span: number | undefined,
  weight: number | undefined,
  horizontal: boolean,
  grid: number,
  gap: Dimension,
): string {
  if (main !== undefined) return `0 0 ${toCss(main)}`;
  if (span !== undefined) return `0 0 ${spanBasis(span, grid, gap)}`;
  // A column with indefinite height starts at content height. Weight distributes
  // remaining space only when a definite parent height resolves.
  if (weight !== undefined)
    return horizontal ? `${weight} 1 0` : `${weight} 1 auto`;
  return horizontal ? '1 1 0' : '0 0 auto';
}

function applyConstraints(
  style: LayoutStyle,
  item: LayoutItemOptions | undefined,
  horizontal: boolean,
  minItemWidth: Dimension | undefined,
  diagnose: Diagnose,
) {
  const keys = ['minWidth', 'maxWidth', 'minHeight', 'maxHeight'] as const;
  for (const key of keys) {
    const value = dimension(item?.[key], key, diagnose);
    if (value !== undefined) style[key] = toCss(value);
  }
  // The authored minimum takes precedence over the parent default, even if invalid.
  if (horizontal && item?.minWidth === undefined && isDimension(minItemWidth))
    style.minWidth = toCss(minItemWidth);
}

/** Resolve fixed, span, weight and Auto in the specified conflict order. */
export const itemSizing = (
  element: LayoutElement | undefined,
  direction: LayoutDirection,
  grid: number,
  gap: Dimension,
  minItemWidth?: Dimension,
): ItemSizing => {
  const item = itemOptionsOf(element);
  const diagnosticEntries: LayoutItemDiagnostic[] = [];
  const diagnose: Diagnose = (code, message) =>
    diagnosticEntries.push({ code, message });
  const style: LayoutStyle = { minWidth: 0 };
  const horizontal = direction === 'row';
  const crossKey = horizontal ? 'height' : 'width';
  const cross = dimension(item?.[crossKey], crossKey, diagnose);
  if (cross !== undefined) style[crossKey] = toCss(cross);

  const span = resolveSpan(item?.span, horizontal, grid, diagnose);
  const weight = resolveWeight(item?.weight, diagnose);
  const mainKey = horizontal ? 'width' : 'height';
  let main = dimension(item?.[mainKey], mainKey, diagnose);
  if (
    element?.type === 'Spacer' &&
    main === undefined &&
    span === undefined &&
    weight === undefined
  )
    main = resolveSpacerSize(element);
  const modes = [
    main !== undefined ? 'fixed' : undefined,
    span !== undefined ? 'span' : undefined,
    weight !== undefined ? 'weight' : undefined,
  ].filter((mode): mode is string => mode !== undefined);
  if (modes.length > 1)
    diagnose(
      'layout.multipleSizingModes',
      `Multiple sizing modes (${modes.join(', ')}); using ${modes[0]}.`,
    );
  style.flex = mainFlex(main, span, weight, horizontal, grid, gap);
  applyConstraints(style, item, horizontal, minItemWidth, diagnose);
  return {
    style,
    diagnostics: diagnosticEntries.map(({ message }) => message),
    diagnosticEntries,
  };
};

/** Resolve the Spacer size from its declared field. */
export function resolveSpacerSize(
  element: LayoutElement & { size?: unknown },
): Dimension {
  return isDimension(element.size) ? element.size : 32;
}
