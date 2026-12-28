import { mergeSlotLayoutSizing } from '../layout/responsive.js';
import type { CompositionElement } from './types.js';
import {
  bindTemplateSlots,
  templateSlotContent,
  applyTemplateSlotLayout,
} from './shellTemplates.js';

const prefix = 'jsonformsExtended.';
const itemsSlot = prefix + 'array.items';
const emptySlot = prefix + 'array.empty';
const pagerSlot = prefix + 'pagination.controls';
const sequenceParents = new Set([
  'VerticalLayout',
  'HorizontalLayout',
  'Group',
  'Category',
]);

type ShellElement = CompositionElement;

export interface ComposedItem {
  /** Stable occurrence key supplied by the collection owner. */
  key: string;
  detail: CompositionElement;
}

export type ComposedNode =
  | {
      kind: 'element';
      position: string;
      element: CompositionElement;
      children?: ComposedNode[];
    }
  | { kind: 'item'; key: string; element: CompositionElement }
  | { kind: 'empty' | 'pager'; position: string; element: CompositionElement };

export interface ArrayShellOptions {
  items: readonly ComposedItem[];
  empty: boolean;
  paging: boolean;
  /** Resolve ordinary named templates in the current owner scope. */
  resolveTemplate: (
    element: CompositionElement,
  ) => CompositionElement | undefined;
  /** Evaluate current renderer visibility in the collection scope. */
  isVisible?: (element: CompositionElement) => boolean;
  /** A host may support additional sequence-capable layout bodies. */
  acceptsSequence?: (
    parent: CompositionElement,
    slot: CompositionElement,
  ) => boolean;
}

export const runtimeSlotName = (element: ShellElement) =>
  element.type === 'Slot' && element.name?.startsWith(prefix)
    ? element.name
    : undefined;

function withSlotSizing(
  detail: CompositionElement,
  slot: CompositionElement,
  parent: CompositionElement,
): CompositionElement {
  const layout = slot.options?.layout;
  if (!layout || typeof layout !== 'object' || Array.isArray(layout))
    return detail;
  const original = detail.options?.layout;
  return {
    ...detail,
    options: {
      ...detail.options,
      layout: mergeSlotLayoutSizing(
        original,
        layout as Record<string, unknown>,
        parent.type === 'HorizontalLayout' ? 'row' : 'column',
      ),
    },
  };
}

function acceptsSequence(
  parent: ShellElement,
  slot: ShellElement,
  acceptsCustomSequence: ArrayShellOptions['acceptsSequence'],
): boolean {
  if (!sequenceParents.has(parent.type))
    return acceptsCustomSequence?.(parent, slot) ?? false;
  if (
    (parent.type === 'VerticalLayout' || parent.type === 'HorizontalLayout') &&
    parent.options?.variant === 'splitter'
  )
    return false;
  if (parent.type !== 'Group' || !slot.slot) return true;
  return (
    !['cover', 'header', 'footer'].includes(slot.slot) ||
    parent.elements?.find(
      (child) => (child as ShellElement).slot === slot.slot,
    ) !== slot
  );
}

type Expansion =
  | {
      valid: true;
      root: ComposedNode;
      pagerCount: number;
      itemsVisible: boolean;
    }
  | { valid: false; diagnostic: string };

/** Expand runtime item regions before allocating the shell's layout. */
export function expandComposedArrayShell(
  shell: CompositionElement,
  options: ArrayShellOptions,
): Expansion {
  let itemsCount = 0;
  let itemsVisible = false;
  let emptyCount = 0;
  let pagerCount = 0;
  let visited = 0;
  let diagnostic: string | undefined;
  const ancestors = new Set<CompositionElement>();

  function fail(message: string): ComposedNode[] {
    diagnostic ??= message;
    return [];
  }

  function expandRuntime(
    name: string,
    element: ShellElement,
    parent: ShellElement | undefined,
    position: string,
    visible: boolean,
  ): ComposedNode[] {
    switch (name) {
      case itemsSlot:
        if (
          ++itemsCount !== 1 ||
          !parent ||
          !acceptsSequence(parent, element, options.acceptsSequence)
        )
          return fail(
            'array.items requires exactly one sequence parent placement',
          );
        itemsVisible = visible;
        if (!visible) return [];
        return options.items.map(({ key, detail }) => ({
          kind: 'item',
          key,
          element: withSlotSizing(detail, element, parent),
        }));
      case emptySlot:
        if (++emptyCount > 1) return fail('Duplicate array.empty placement');
        return visible && options.empty
          ? [{ kind: 'empty', position, element }]
          : [];
      case pagerSlot:
        if (!visible) return [];
        pagerCount++;
        return options.paging ? [{ kind: 'pager', position, element }] : [];
      default:
        return fail('Unknown or out-of-scope runtime Slot: ' + name);
    }
  }

  function expand(
    element: ShellElement,
    parent?: ShellElement,
    slots: ReadonlyMap<string, CompositionElement> = new Map(),
    position = 'root',
    parentVisible = true,
  ): ComposedNode[] {
    if (++visited > 10000 || ancestors.size >= 64 || ancestors.has(element))
      return fail('Composed shell expansion limit or cycle');
    ancestors.add(element);
    try {
      const visible = parentVisible && (options.isVisible?.(element) ?? true);
      const name = runtimeSlotName(element);
      if (name) return expandRuntime(name, element, parent, position, visible);
      if (element.type === 'Template') {
        const resolved = options.resolveTemplate(element);
        if (!resolved) return fail('Unresolved shell template');
        return expand(
          resolved,
          parent,
          bindTemplateSlots(element, slots),
          position,
          visible,
        );
      }
      if (element.type === 'Slot') {
        const child = templateSlotContent(element, slots);
        if (!child) return [];
        return expand(child, parent, slots, position, visible).map((node) =>
          applyTemplateSlotLayout(node, element),
        );
      }
      const children = element.elements?.flatMap((child, index) =>
        expand(child, element, slots, position + '/' + index, visible),
      );
      return visible || position === 'root'
        ? [{ kind: 'element', position, element, children }]
        : [];
    } finally {
      ancestors.delete(element);
    }
  }

  const nodes = expand(shell);
  const root = nodes[0];
  if (diagnostic || itemsCount !== 1 || nodes.length !== 1 || !root)
    return {
      valid: false,
      diagnostic:
        diagnostic ??
        'Composed shell requires exactly one array.items placement',
    };
  return {
    valid: true,
    root: itemsVisible ? root : withoutPagers(root),
    pagerCount: itemsVisible ? pagerCount : 0,
    itemsVisible,
  };
}

function isPagingNode(node: ComposedNode) {
  return (
    node.kind === 'pager' ||
    (node.kind === 'element' &&
      node.element.type === 'Button' &&
      (node.element.action ?? node.element.name)?.startsWith(
        prefix + 'pagination.',
      ))
  );
}

function withoutPagers(node: ComposedNode): ComposedNode {
  return node.kind === 'element' && node.children
    ? {
        ...node,
        children: node.children
          .filter((child) => !isPagingNode(child))
          .map(withoutPagers),
      }
    : node;
}
