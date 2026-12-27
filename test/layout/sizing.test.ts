import { describe, expect, it } from 'vite-plus/test';
import {
  containerStyle,
  containerOptionDiagnostics,
  resolveMinItemWidth,
  resolveGap,
  itemSizing,
  resolveGridColumns,
  resolveWrap,
  resolveSpacerSize,
} from '../../src/index.js';

describe('portable layout defaults', () => {
  it('uses the portable 16px gap without requiring inserted schema defaults', () => {
    expect(resolveGap(undefined, undefined, 'row')).toBe(16);
    expect(resolveGap(undefined, undefined, 'column')).toBe(16);
  });

  it('accepts the consuming library spacing in both directions', () => {
    const defaults = { row: 16, column: '1rem' };
    expect(resolveGap(undefined, undefined, 'row', defaults)).toBe(16);
    expect(containerStyle(undefined, undefined, 'column', defaults).gap).toBe(
      '1rem',
    );
  });

  it('keeps element and namespaced settings ahead of family defaults', () => {
    const config = { jsonformsExtended: { layoutDefaults: { gap: 8 } } };
    const defaults = { row: 16, column: 12 };
    expect(resolveGap({ gap: 0 }, config, 'row', defaults)).toBe(0);
    expect(resolveGap(undefined, config, 'row', defaults)).toBe(8);
  });
});

it('uses fixed, span, weight and automatic modes in that order', () => {
  const size = (layout: Record<string, unknown>) =>
    itemSizing({ type: 'Label', options: { layout } }, 'row', 16, 16);
  expect(size({ width: 120, span: 4, weight: 2 }).style.flex).toBe('0 0 120px');
  expect(size({ span: 4, weight: 2 }).style.flex).toBe(
    '0 0 calc(25% - 0.75 * 16px)',
  );
  expect(size({ weight: 2 }).style.flex).toBe('2 1 0');
  expect(size({}).style.flex).toBe('1 1 0');
});
it('preserves natural vertical content height when weights have no definite parent height', () => {
  const sized = itemSizing(
    { type: 'Label', options: { layout: { weight: 2 } } },
    'column',
    16,
    16,
  );
  expect(sized.style.flex).toBe('2 1 auto');
});
it('uses local false and zero ahead of namespaced defaults', () => {
  const config = {
    jsonformsExtended: {
      layoutDefaults: { wrap: true, gap: 12, gridColumns: 8 },
    },
  };
  expect(resolveWrap({ wrap: false }, config)).toBe(false);
  expect(resolveGap({ gap: 0 }, config, 'row')).toBe(0);
  expect(resolveGridColumns({}, config)).toBe(8);
});
it('clamps excessive spans, rejects invalid weights and keeps child minimum precedence', () => {
  const sized = itemSizing(
    {
      type: 'Label',
      options: { layout: { span: 30, weight: -1, minWidth: 0 } },
    },
    'row',
    16,
    16,
    120,
  );
  expect(sized.style.flex).toBe('0 0 100%');
  expect(sized.style.minWidth).toBe('0px');
  expect(sized.diagnostics).toHaveLength(2);
});
it('resolves Spacer size from the declared field', () => {
  expect(resolveSpacerSize({ type: 'Spacer' })).toBe(32);
  expect(
    resolveSpacerSize({ type: 'Spacer', size: 0 } as Parameters<
      typeof resolveSpacerSize
    >[0]),
  ).toBe(0);
  expect(
    resolveSpacerSize({ type: 'Spacer', size: '2rem' } as Parameters<
      typeof resolveSpacerSize
    >[0]),
  ).toBe('2rem');
});

it('allows a local zero to override an adapter minimum', () => {
  expect(resolveMinItemWidth({ minItemWidth: 0 }, 240)).toBe(0);
  expect(resolveMinItemWidth({ minItemWidth: -1 }, 240)).toBe(240);
});
it('applies cross-axis dimensions without changing primary sizing precedence', () => {
  const element = {
    type: 'Label',
    options: { layout: { width: 120, height: 80, weight: 3 } },
  };
  expect(itemSizing(element, 'row', 16, 16).style).toMatchObject({
    flex: '0 0 120px',
    height: '80px',
  });
  expect(itemSizing(element, 'column', 16, 16).style).toMatchObject({
    flex: '0 0 80px',
    width: '120px',
  });
  const invalid = itemSizing(
    { type: 'Label', options: { layout: { height: -1 } } },
    'row',
    16,
    16,
  );
  expect(invalid.style.height).toBeUndefined();
  expect(invalid.diagnostics).toEqual([
    '`height` must be a non-negative dimension; ignored.',
  ]);
});
it.each(['row', 'column'] as const)(
  'uses intrinsic Spacer size along the %s axis',
  (direction) => {
    const spacer = { type: 'Spacer' };
    expect(itemSizing(spacer, direction, 16, 0).style.flex).toBe('0 0 32px');
    const zero = { ...spacer, size: 0 };
    expect(itemSizing(zero, direction, 16, 0).style.flex).toBe('0 0 0px');
    const push = { ...zero, options: { layout: { weight: 1 } } };
    expect(itemSizing(push, direction, 16, 0).style.flex).toBe(
      direction === 'row' ? '1 1 0' : '1 1 auto',
    );
  },
);

it('falls back from invalid settings and emits specific diagnostics', () => {
  const invalid = {
    gap: -1,
    gridColumns: 0,
    wrap: 'false',
    align: 'constructor',
    justify: 'bad',
    minItemWidth: -1,
  } as unknown as Parameters<typeof containerStyle>[0];
  expect(containerStyle(invalid, undefined, 'row')).toMatchObject({
    gap: '16px',
    flexWrap: 'nowrap',
    alignItems: undefined,
    justifyContent: undefined,
  });
  expect(resolveGridColumns(invalid, undefined)).toBe(16);
  expect(containerOptionDiagnostics(invalid, undefined, 'row')).toHaveLength(6);
  expect(
    containerOptionDiagnostics(
      { gridColumns: 4, resizable: true },
      undefined,
      'column',
    ).map((d) => d.code),
  ).toEqual(['layout.unsupportedOption', 'layout.unsupportedOption']);
  expect(
    containerOptionDiagnostics({ resizable: true }, undefined, 'row', true),
  ).toEqual([]);
  expect(
    containerOptionDiagnostics(
      undefined,
      { jsonformsExtended: { layoutDefaults: { gap: -1 } } },
      'row',
    ),
  ).toHaveLength(1);
  expect(
    containerStyle(
      { align: 'center', justify: 'space-between', wrap: true },
      undefined,
      'row',
    ),
  ).toMatchObject({
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  });
  expect(resolveMinItemWidth(undefined, -1)).toBeUndefined();
});
it('handles invalid sizing modes, constraints and vertical fallback', () => {
  const item = {
    type: 'Label',
    options: { layout: { span: 0, width: -1, minWidth: -1, maxHeight: 0 } },
  };
  const result = itemSizing(item, 'row', 16, 0);
  expect(result.style).toMatchObject({ flex: '1 1 0', maxHeight: '0px' });
  expect(result.diagnostics).toHaveLength(3);
  expect(
    itemSizing(
      { type: 'Label', options: { layout: { span: 4 } } },
      'column',
      16,
      0,
    ).style.flex,
  ).toBe('0 0 auto');
  expect(itemSizing({ type: 'Label' }, 'row', 16, 0, 80).style.minWidth).toBe(
    '80px',
  );
  expect(resolveSpacerSize({ type: 'Spacer', size: -1 })).toBe(32);
});
