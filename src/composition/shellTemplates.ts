import type { CompositionElement } from './types.js';

/** Named children are local to the instantiated Template and shadow inherited names. */
export function bindTemplateSlots(
  element: CompositionElement,
  inherited: ReadonlyMap<string, CompositionElement>,
) {
  const slots = new Map(inherited);
  for (const child of element.elements ?? []) {
    if (typeof child.name === 'string' && child.name)
      slots.set(child.name, child);
  }
  return slots;
}

export function templateSlotContent(
  element: CompositionElement,
  slots: ReadonlyMap<string, CompositionElement>,
) {
  return (element.name && slots.get(element.name)) || element.elements?.[0];
}

/** The named Slot owns the outer layout of the instantiated ordinary element. */
export function applyTemplateSlotLayout<
  T extends { kind: string; element: CompositionElement },
>(node: T, slot: CompositionElement): T {
  if (node.kind !== 'element') return node;
  const { layout: _layout, ...options } = node.element.options ?? {};
  return {
    ...node,
    element: {
      ...node.element,
      options: { ...options, layout: slot.options?.layout },
    },
  };
}
