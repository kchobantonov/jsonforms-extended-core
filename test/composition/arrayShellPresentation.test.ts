import { describe, expect, it } from 'vite-plus/test';
import {
  defaultArrayShell,
  expandComposedArrayShell,
  expandItemActions,
  itemActions,
  materializeArrayShell,
  runtimeFragmentType,
} from '../../src/index.js';

describe('array shell presentation', () => {
  it('keeps each adapter’s default action sizing and ordering', () => {
    const regular = itemActions('Delete', 'Up', 'Down', true);
    expect(regular.elements).toMatchObject([
      { label: 'Up' },
      { label: 'Down' },
      { label: 'Delete' },
    ]);
    expect(regular.elements?.[0].options).toBeUndefined();
    const fitted = itemActions('Delete', 'Up', 'Down', true, {
      nativeWidths: true,
      showRemove: false,
    });
    expect(fitted.elements).toMatchObject([{ label: 'Up' }, { label: 'Down' }]);
    expect(fitted.elements?.[0].options).toEqual({
      layout: { width: 'auto', maxWidth: '100%' },
    });
    expect(
      expandItemActions({ type: 'Control' }, fitted, true, () => {}),
    ).toEqual({
      type: 'VerticalLayout',
      elements: [{ type: 'Control' }, fitted],
    });
    expect(defaultArrayShell('Add', false).elements).toHaveLength(3);
  });

  it('registers the generated marker itself and records stable child positions', () => {
    const shell = defaultArrayShell('Add', false);
    const expansion = expandComposedArrayShell(shell, {
      items: [
        {
          key: 'row-7',
          detail: { type: 'Control' },
        },
      ],
      empty: false,
      paging: false,
      resolveTemplate: () => undefined,
    });
    if (!expansion.valid) throw new Error(expansion.diagnostic);
    const markers: object[] = [];
    const identities: string[] = [];
    const positions: number[][] = [];
    const result = materializeArrayShell(
      expansion.root,
      'owner',
      (marker) => markers.push(marker),
      (_, keys) => positions.push(keys),
      (identity) => identities.push(identity),
    );
    expect(result.elements?.[0]).toBe(markers[0]);
    expect(result.elements?.[0]).toMatchObject({
      type: runtimeFragmentType,
      occurrence: 'owner:row-7',
    });
    expect(positions).toEqual([[1]]);
    expect(identities).toEqual(['root/item:row-7']);
  });
});
