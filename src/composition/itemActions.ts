import type { CompositionElement } from './types.js';
import { runtimeSlotName } from './arrayShell.js';

const marker = 'jsonformsExtended.array.itemActions';

/** §14 command identifier. A script owns dispatch when no action was supplied.
 * The label is presentation only. Adapters still authorize the live occurrence. */
export function buttonCommand(element: CompositionElement): string | undefined {
  if (element.type !== 'Button') return;
  if (element.action !== undefined)
    return typeof element.action === 'string' ? element.action : undefined;
  return element.script === undefined && typeof element.name === 'string'
    ? element.name
    : undefined;
}

export interface ItemActionPlacement {
  /** The authored detail after resolving item-action Slots. */
  readonly detail: CompositionElement;
  /** Unplaced defaults for the implicit shell's ordinary action area. */
  readonly actions: readonly CompositionElement[];
  readonly diagnostics: readonly string[];
}

/** Resolve one item's structural detail. The adapter supplies translated,
 * permitted default Buttons and retains ownership of live command execution.
 * Control options, nested details and independent owners are opaque. */
export function placeItemActions(
  detail: CompositionElement,
  defaults: readonly CompositionElement[],
  implicit: boolean,
): ItemActionPlacement {
  const provided = new Set<string>();
  const diagnostics = new Set<string>();
  const ancestors = new Set<CompositionElement>();
  let placed = false;
  let remaining = 10000;
  const limit = 'Item action detail cycle or expansion limit.';

  function placeMarker(
    node: CompositionElement,
    name: string,
  ): CompositionElement | undefined {
    if (name !== marker) {
      diagnostics.add('Unknown or out-of-scope runtime Slot: ' + name);
      return;
    }
    if (placed) {
      diagnostics.add('Duplicate item action Slot: ' + marker);
      return;
    }
    placed = true;
    return node;
  }

  // Collect authored commands before placement, including Buttons after the Slot.
  // Store a bounded tree, dropping unsafe branches before the second traversal.
  function scan(node: CompositionElement): CompositionElement | undefined {
    if (--remaining < 0 || ancestors.size >= 64 || ancestors.has(node)) {
      diagnostics.add(limit);
      return;
    }
    if (node.type === 'Control') return node;
    const command = buttonCommand(node);
    if (command) provided.add(command);
    const name = runtimeSlotName(node);
    if (name) return placeMarker(node, name);
    if (!node.elements?.length) return node;
    ancestors.add(node);
    const elements: CompositionElement[] = [];
    let changed = false;
    for (const child of node.elements) {
      const safe = scan(child);
      if (safe) elements.push(safe);
      if (safe !== child) changed = true;
      if (remaining < 0) break;
    }
    ancestors.delete(node);
    return changed ? { ...node, elements } : node;
  }

  const safe = scan(detail);
  const buttons = defaults.filter((button) => {
    const command = buttonCommand(button);
    if (!command) return true;
    if (provided.has(command)) return false;
    provided.add(command);
    return true;
  });

  function replace(node: CompositionElement): CompositionElement[] {
    if (runtimeSlotName(node) === marker) {
      if (!buttons.length) return [];
      return [
        {
          type: 'HorizontalLayout',
          ...(node.slot !== undefined ? { slot: node.slot } : {}),
          options: { wrap: true, layout: node.options?.layout },
          elements: buttons,
        },
      ];
    }
    if (node.type === 'Control' || !node.elements?.length) return [node];
    const elements = node.elements.flatMap(replace);
    if (
      elements.length === node.elements.length &&
      elements.every((child, i) => child === node.elements![i])
    )
      return [node];
    return [{ ...node, elements }];
  }
  const resolved = safe && placed ? replace(safe)[0] : safe;
  return {
    detail: resolved ?? { type: 'VerticalLayout', elements: [] },
    actions: implicit && !placed ? buttons : [],
    diagnostics: [...diagnostics],
  };
}
