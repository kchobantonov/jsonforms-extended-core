import {
  createLayoutContext,
  type LayoutContext,
  type LayoutElement,
} from '../layout/context.js';
import { tableLayoutStructure } from '../layout/tableLayout.js';
import type { DynamicUiResult } from './types.js';

const maxDepth = 100;

function childrenOf<Element extends LayoutElement>(
  element: Element,
): Element[] | undefined {
  const children = (element as Element & { elements?: Element[] }).elements;
  return Array.isArray(children) ? children : undefined;
}

function sameChildren<Element>(
  previous: readonly Element[],
  next: readonly Element[],
) {
  return (
    previous.length === next.length &&
    next.every((child, index) => child === previous[index])
  );
}

/** Own occurrence-specific metadata for structural dispatch and retain authored identity. */
export function createDynamicTreeProjection<Element extends LayoutElement>(
  includeResourceDeclarations = false,
) {
  const authors = new WeakMap<Element, Element>();
  const presentations = new WeakMap<Element, DynamicUiResult<Element>>();
  const dynamicBranches = new WeakMap<Element, boolean>();
  const dynamicTreeAuthor = (element: Element) =>
    authors.get(element) ?? element;
  const dynamicPresentation = (element: Element) => presentations.get(element);

  function retainDynamicPresentation<Transformed extends Element>(
    source: Element,
    transformed: Transformed,
  ): Transformed {
    const resolution = dynamicPresentation(source);
    if (resolution) {
      presentations.set(transformed, { ...resolution, element: transformed });
      authors.set(transformed, dynamicTreeAuthor(source));
    }
    return transformed;
  }

  function hasDynamicTree(
    element: Element,
    active = new Set<Element>(),
    depth = 0,
  ): boolean {
    if (
      !element ||
      typeof element !== 'object' ||
      depth > maxDepth ||
      active.has(element)
    )
      return false;
    const known = dynamicBranches.get(element);
    if (known !== undefined && depth === 0) return known;
    active.add(element);
    const found =
      Object.hasOwn(element, '$dynamic') ||
      (includeResourceDeclarations && Object.hasOwn(element, '$resources')) ||
      ((tableLayoutStructure(element)?.children ?? childrenOf(element))?.some(
        (child) => hasDynamicTree(child, active, depth + 1),
      ) ??
        false);
    active.delete(element);
    // Cache only checks that started at this root. An ancestor on the stack
    // or the remaining depth limit can change a nested check's answer.
    if (depth === 0) dynamicBranches.set(element, found);
    return found;
  }

  /** Resolve structural children without entering a reusable detail's context. */
  function createDynamicTreeResolver(
    layout: LayoutContext<Element> = createLayoutContext<Element>(),
  ) {
    const copies = new WeakMap<
      Element,
      { children: Element[]; result: Element }
    >();

    function withChildren(
      element: Element,
      children: Element[],
      next: Element[],
      replace: (next: Element[]) => Element,
    ): Element {
      if (sameChildren(children, next)) return element;
      const previous = copies.get(element);
      if (previous && sameChildren(previous.children, next))
        return previous.result;
      const result = replace(next);
      copies.set(element, { children: next, result });
      return result;
    }

    function remember(
      authored: Element,
      resolution: DynamicUiResult<Element>,
      effective: Element,
    ) {
      if (effective === authored) return;
      layout.inheritLayoutAuthor(authored, effective);
      presentations.set(effective, { ...resolution, element: effective });
      authors.set(effective, dynamicTreeAuthor(authored));
    }

    return (
      element: Element,
      resolve: (element: Element) => DynamicUiResult<Element>,
    ): Element => {
      const active = new Set<Element>();
      function visit(authored: Element, depth: number): Element {
        if (
          !authored ||
          typeof authored !== 'object' ||
          depth > maxDepth ||
          active.has(authored) ||
          layout.isOmittedTemplateChild(authored)
        )
          return authored;
        const existing = dynamicPresentation(authored);
        if (!existing && !hasDynamicTree(authored)) return authored;
        active.add(authored);
        const resolution = existing ?? resolve(authored);
        const resolved = resolution.element;
        const table = tableLayoutStructure(resolved);
        const children = table?.children ?? childrenOf(resolved);
        const effective = children
          ? withChildren(
              resolved,
              children,
              children.map((child) => visit(child, depth + 1)),
              table?.replace ??
                ((next) => ({
                  ...resolved,
                  elements: layout.retainLayoutPositions(children, next),
                })),
            )
          : resolved;
        active.delete(authored);
        remember(authored, resolution, effective);
        return effective;
      }
      return visit(element, 0);
    };
  }

  function createDynamicChildrenMemo() {
    let previous: Element[] = [];
    return (next: Element[]) => {
      if (!sameChildren(previous, next)) previous = next;
      return previous;
    };
  }

  return {
    createDynamicChildrenMemo,
    createDynamicTreeResolver,
    dynamicPresentation,
    dynamicTreeAuthor,
    hasDynamicTree,
    retainDynamicPresentation,
  };
}
