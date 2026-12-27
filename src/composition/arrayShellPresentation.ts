import type { ComposedNode } from './arrayShell.js';
import { placeItemActions } from './itemActions.js';
import type { CompositionElement } from './types.js';

export const runtimeFragmentType = 'InternalComposedArrayFragment';

type RuntimeFragment = CompositionElement & { occurrence: string };
type RegisterFragment = (marker: RuntimeFragment, node: ComposedNode) => void;
type RecordPositions = (
  children: CompositionElement[],
  positions: number[],
) => void;

const command = (name: string, label: string) => ({
  type: 'Button',
  action: 'jsonformsExtended.' + name,
  label,
  color:
    name === 'array.remove'
      ? 'error'
      : name === 'array.add'
        ? 'primary'
        : 'secondary',
});

const slot = (name: string) => ({
  type: 'Slot',
  name: 'jsonformsExtended.' + name,
});

export function defaultArrayShell(
  add: string,
  showAdd = true,
): CompositionElement {
  return {
    type: 'VerticalLayout',
    elements: [
      slot('array.items'),
      slot('array.empty'),
      slot('pagination.controls'),
      ...(showAdd ? [command('array.add', add)] : []),
    ],
  };
}

export function itemActions(
  remove: string,
  up: string,
  down: string,
  sortable: boolean,
  { showRemove = true, nativeWidths = false } = {},
): CompositionElement {
  const buttons = [
    ...(sortable
      ? [command('array.moveUp', up), command('array.moveDown', down)]
      : []),
    ...(showRemove ? [command('array.remove', remove)] : []),
  ];
  return {
    type: 'HorizontalLayout',
    ...(nativeWidths && { options: { wrap: true } }),
    elements: nativeWidths
      ? buttons.map((button) => ({
          ...button,
          options: { layout: { width: 'auto', maxWidth: '100%' } },
        }))
      : buttons,
  };
}

export function expandItemActions(
  detail: CompositionElement,
  actions: CompositionElement,
  implicit: boolean,
  onInvalid: (message: string) => void,
): CompositionElement {
  const placement = placeItemActions(detail, actions.elements ?? [], implicit);
  placement.diagnostics.forEach((message) => onInvalid(message));
  if (!placement.actions.length) return placement.detail;
  return {
    type: 'VerticalLayout',
    elements: [
      placement.detail,
      {
        ...actions,
        options: { wrap: true, ...actions.options },
        elements: placement.actions,
      },
    ],
  };
}

export function materializeArrayShell(
  root: ComposedNode,
  owner: string,
  registerFragment: RegisterFragment,
  recordPositions: RecordPositions,
  keyFor: (identity: string) => number,
): CompositionElement {
  function materialize(
    node: ComposedNode,
    position: string,
  ): CompositionElement {
    if (node.kind !== 'element') {
      const identity = node.kind === 'item' ? node.key : node.position;
      const marker: RuntimeFragment = {
        type: runtimeFragmentType,
        occurrence: owner + ':' + identity,
        slot: node.kind === 'item' ? undefined : node.element.slot,
        options: node.element.options?.layout
          ? { layout: node.element.options.layout }
          : undefined,
      };
      registerFragment(marker, node);
      return marker;
    }
    if (!node.children) return node.element;
    const positions: number[] = [];
    const children = node.children.map((child) => {
      const identity =
        child.kind === 'item' ? 'item:' + child.key : 'shell:' + child.position;
      const childPosition = position + '/' + identity;
      positions.push(keyFor(childPosition));
      return materialize(child, childPosition);
    });
    recordPositions(children, positions);
    return { ...node.element, elements: children };
  }
  return materialize(root, 'root');
}
