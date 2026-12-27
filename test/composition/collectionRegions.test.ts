import { describe, expect, it } from 'vite-plus/test';
import type { UISchemaElement } from '@jsonforms/core';
import {
  expandCollectionRegions,
  hasRuntimeRegionSlots,
} from '../../src/index.js';

const slot = (name: string) =>
  ({ type: 'Slot', name: 'jsonformsExtended.' + name }) as UISchemaElement;
const layout = (...elements: UISchemaElement[]) =>
  ({ type: 'VerticalLayout', elements }) as UISchemaElement;
const config = {
  family: 'object' as const,
  available: true,
  paging: true,
  isVisible: () => true,
  resolveTemplate: () => undefined,
};

describe('object and tuple runtime regions', () => {
  it('places one existing section and pager independently of declared fields', () => {
    const field = {
      type: 'Control',
      scope: '#/properties/name',
    } as UISchemaElement;
    const result = expandCollectionRegions(
      layout(
        slot('object.additionalProperties'),
        field,
        slot('object.additionalProperties.pagination'),
      ),
      config,
    );
    expect(result).toMatchObject({
      sectionPlaced: true,
      pagerPlaced: true,
      diagnostics: [],
      root: {
        children: [
          { kind: 'section' },
          { kind: 'element', element: field },
          { kind: 'pager' },
        ],
      },
    });
  });

  it('removes both duplicate placements and restores one default section', () => {
    const section = slot('object.additionalProperties');
    const result = expandCollectionRegions(layout(section, section), config);
    expect(result).toMatchObject({
      sectionPlaced: false,
      pagerPlaced: false,
      root: { children: [] },
    });
    expect(result.diagnostics).toHaveLength(1);
  });

  it('removes unavailable, hidden and out-of-scope regions without suppressing defaults', () => {
    const tail = slot('tuple.additionalItems');
    expect(expandCollectionRegions(layout(tail), config)).toMatchObject({
      sectionPlaced: false,
      root: { children: [] },
    });
    expect(
      expandCollectionRegions(layout(tail), {
        ...config,
        family: 'tuple',
        isVisible: (element) => element !== tail,
      }),
    ).toMatchObject({ sectionPlaced: false });
    expect(
      expandCollectionRegions(layout(tail), {
        ...config,
        family: 'tuple',
        available: false,
      }),
    ).toMatchObject({ sectionPlaced: false });
    expect(
      expandCollectionRegions(
        layout(tail, slot('tuple.additionalItems.pagination')),
        { ...config, family: 'tuple', paging: false },
      ),
    ).toMatchObject({ sectionPlaced: true, pagerPlaced: false });
  });

  it('resolves registered templates and ordinary caller slots before placement', () => {
    const supplied = { ...layout(slot('tuple.additionalItems')), name: 'tail' };
    const caller = {
      type: 'Template',
      name: 'course',
      elements: [supplied],
    } as UISchemaElement;
    const template = layout({ type: 'Slot', name: 'tail' } as UISchemaElement);
    const result = expandCollectionRegions(caller, {
      ...config,
      family: 'tuple',
      resolveTemplate: () => template,
    });
    expect(result).toMatchObject({ sectionPlaced: true, diagnostics: [] });
  });
});

it('detects reserved region occurrences through registered templates without altering ordinary layouts', () => {
  expect(
    hasRuntimeRegionSlots(layout({ type: 'Label' }), () => undefined),
  ).toBe(false);
  const call = { type: 'Template', name: 'details' } as UISchemaElement;
  expect(hasRuntimeRegionSlots(call, () => call)).toBe(false);
  expect(
    hasRuntimeRegionSlots(call, () =>
      layout(slot('object.additionalProperties')),
    ),
  ).toBe(true);
});

it('recovers from duplicate pagers and invalid parent placement without removing the fixed detail', () => {
  const section = slot('object.additionalProperties');
  const pager = slot('object.additionalProperties.pagination');
  const result = expandCollectionRegions(layout(section, pager, pager), config);
  expect(result).toMatchObject({
    sectionPlaced: true,
    pagerPlaced: false,
    root: { children: [{ kind: 'section' }] },
  });
  const invalid = {
    type: 'Categorization',
    elements: [section],
  } as UISchemaElement;
  expect(expandCollectionRegions(invalid, config)).toMatchObject({
    sectionPlaced: false,
  });
});
