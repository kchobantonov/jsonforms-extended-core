import { describe, expect, it } from 'vite-plus/test';
import {
  buttonCommand,
  placeItemActions,
  type CompositionElement,
} from '../../src/index.js';

const marker = 'jsonformsExtended.array.itemActions';
const slot = {
  type: 'Slot',
  name: marker,
  slot: 'footer',
  options: { layout: { weight: 2 } },
};
const layout = (...elements: CompositionElement[]) => ({
  type: 'Group',
  elements,
});
const button = (name: string) =>
  Object.freeze({
    type: 'Button',
    action: 'jsonformsExtended.array.' + name,
    label: name,
  });
const up = button('moveUp');
const remove = button('remove');
const defaults = Object.freeze([up, remove]);

describe('item action placement', () => {
  it('deduplicates name-only Buttons and honors explicit actions and scripts', () => {
    const fallback = { type: 'Button', name: remove.action };
    const scripted = { ...fallback, script: { source: 'ignored' } };
    expect(buttonCommand(fallback)).toBe(remove.action);
    expect(buttonCommand(scripted)).toBeUndefined();
    expect(buttonCommand({ ...scripted, action: up.action })).toBe(up.action);
    expect(buttonCommand({ ...fallback, action: '' })).toBe('');
    expect(
      buttonCommand({
        ...fallback,
        action: null,
      } as unknown as CompositionElement),
    ).toBeUndefined();
    expect(
      buttonCommand({ type: 'Label', name: remove.action }),
    ).toBeUndefined();
    expect(
      placeItemActions(layout(fallback, slot), defaults, false).detail
        .elements?.[1].elements,
    ).toEqual([up]);
    expect(placeItemActions(layout(scripted), defaults, true).actions).toEqual(
      defaults,
    );
    expect(
      placeItemActions(
        layout({ ...scripted, action: up.action }),
        defaults,
        true,
      ).actions,
    ).toEqual([remove]);
    expect(
      placeItemActions(layout(remove), [fallback, up], true).actions,
    ).toEqual([up]);
  });
  it('keeps the first Slot and its region and sizing, omits duplicate placements and authored commands even after it', () => {
    const author = Object.freeze({ ...up, label: 'Earlier' });
    const tree = layout(slot, layout({ ...slot }), author);
    const result = placeItemActions(tree, defaults, true);
    expect(result.detail.elements).toEqual([
      {
        type: 'HorizontalLayout',
        slot: 'footer',
        options: { wrap: true, layout: { weight: 2 } },
        elements: [remove],
      },
      layout(),
      author,
    ]);
    expect(result.actions).toEqual([]);
    expect(result.diagnostics).toEqual([expect.stringContaining('Duplicate')]);
    expect(tree.elements[0]).toBe(slot);
    expect(result.detail.elements?.[0].elements?.[0]).toBe(remove);
  });
  it('returns unplaced defaults only for the implicit shell and never duplicates equivalent commands', () => {
    const tree = layout(up);
    expect(placeItemActions(tree, [...defaults, remove], true)).toEqual({
      detail: tree,
      actions: [remove],
      diagnostics: [],
    });
    expect(placeItemActions(tree, defaults, false).actions).toEqual([]);
    expect(placeItemActions(tree, defaults, true).detail).toBe(tree);
  });
  it('preserves opaque Control scopes and unmodified branches', () => {
    const control = {
      type: 'Control',
      options: { detail: layout(slot, remove) },
      elements: [slot],
    };
    const subtree = layout(control);
    const result = placeItemActions(layout(subtree, slot), defaults, false);
    expect(result.detail.elements?.[0]).toBe(subtree);
    expect(result.detail.elements?.[1].elements).toEqual(defaults);
    expect(result.diagnostics).toEqual([]);
  });
  it('retains ordinary Slots, removes invalid reserved markers and reports them once', () => {
    const ordinary = { type: 'Slot', name: 'body' };
    const invalid = { type: 'Slot', name: 'jsonformsExtended.array.items' };
    const result = placeItemActions(
      layout(ordinary, invalid, invalid),
      defaults,
      true,
    );
    expect(result.detail).toEqual(layout(ordinary));
    expect(result.actions).toEqual(defaults);
    expect(result.diagnostics).toEqual([expect.stringContaining(invalid.name)]);
  });
  it('omits empty action groups at the root or nested in an item', () => {
    expect(placeItemActions(slot, [], true).detail).toEqual({
      type: 'VerticalLayout',
      elements: [],
    });
    expect(
      placeItemActions(layout(slot, up, remove), defaults, true).detail,
    ).toEqual(layout(up, remove));
    expect(
      placeItemActions({ type: 'Slot', name: marker }, defaults, false).detail
        .elements,
    ).toEqual(defaults);
  });
  it('bounds cycles, depth and width while allowing repeated acyclic occurrences', () => {
    const cyclic = layout();
    cyclic.elements.push(cyclic);
    const branch = layout({ type: 'Label' });
    const result = placeItemActions(
      layout(cyclic, branch, branch),
      defaults,
      true,
    );
    expect(result.detail).toEqual(layout(layout(), branch, branch));
    expect(result.diagnostics).toHaveLength(1);
    let deep = layout(slot);
    for (let i = 0; i < 70; i++) deep = layout(deep);
    expect(placeItemActions(deep, defaults, false).diagnostics).toHaveLength(1);
    const wide = layout(
      ...Array.from({ length: 10001 }, () => ({ type: 'Label' })),
    );
    const bounded = placeItemActions(wide, defaults, false);
    expect(bounded.diagnostics).toHaveLength(1);
    expect(bounded.detail.elements?.length).toBeLessThan(10000);
  });
});
