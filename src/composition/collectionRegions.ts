import type { CompositionElement } from './types.js';
import { runtimeSlotName } from './arrayShell.js';
import {
  bindTemplateSlots,
  templateSlotContent,
  applyTemplateSlotLayout,
} from './shellTemplates.js';

type RegionName = 'section' | 'pager';
type LayoutElement = CompositionElement;

export type CollectionRegionNode =
  | {
      kind: 'element';
      element: CompositionElement;
      position: string;
      children?: CollectionRegionNode[];
    }
  | { kind: RegionName; element: CompositionElement; position: string };

export interface CollectionRegionOptions {
  family: 'object' | 'tuple';
  available: boolean;
  paging: boolean;
  resolveTemplate: (
    element: CompositionElement,
  ) => CompositionElement | undefined;
  isVisible: (element: CompositionElement) => boolean;
}

const containers = new Set([
  'VerticalLayout',
  'HorizontalLayout',
  'Group',
  'Category',
  'Pane',
]);

export interface CollectionRegions {
  root?: CollectionRegionNode;
  sectionPlaced: boolean;
  pagerPlaced: boolean;
  diagnostics: readonly string[];
}

/** Place at most one existing section and one existing pager; invalid placements
 * recover through the owner's standard position rather than duplicating editors. */
export function expandCollectionRegions(
  detail: CompositionElement,
  options: CollectionRegionOptions,
): CollectionRegions {
  const sectionName =
    options.family === 'object'
      ? 'jsonformsExtended.object.additionalProperties'
      : 'jsonformsExtended.tuple.additionalItems';
  const pagerName = sectionName + '.pagination';
  const counts = { section: 0, pager: 0 };
  const invalid = new Set<RegionName>();
  const diagnostics = new Set<string>();
  const ancestors = new Set<CompositionElement>();
  let visited = 0;

  function expandRegion(
    name: string,
    element: LayoutElement,
    position: string,
    parent: LayoutElement | undefined,
    reachable: boolean,
  ): CollectionRegionNode[] {
    const kind =
      name === sectionName
        ? 'section'
        : name === pagerName
          ? 'pager'
          : undefined;
    if (!kind) {
      diagnostics.add('Unknown or out-of-scope runtime Slot: ' + name);
      return [];
    }
    if (!reachable) return [];
    counts[kind]++;
    if (counts[kind] > 1 || (parent && !containers.has(parent.type))) {
      invalid.add(kind);
      diagnostics.add('Invalid or duplicate collection region: ' + name);
      return [];
    }
    return options.available && (kind === 'section' || options.paging)
      ? [{ kind, element, position }]
      : [];
  }

  function expand(
    element: LayoutElement,
    position: string,
    parent?: LayoutElement,
    slots = new Map<string, CompositionElement>(),
    visible = true,
  ): CollectionRegionNode[] {
    if (++visited > 10000 || ancestors.size >= 64 || ancestors.has(element)) {
      diagnostics.add('Collection region template cycle or expansion limit.');
      return [];
    }
    ancestors.add(element);
    try {
      const reachable = visible && options.isVisible(element);
      const name = runtimeSlotName(element);
      if (name) return expandRegion(name, element, position, parent, reachable);
      if (element.type === 'Template') {
        const resolved = options.resolveTemplate(element);
        if (!resolved) {
          diagnostics.add('Unresolved collection region template.');
          return [];
        }
        return expand(
          resolved,
          position,
          parent,
          bindTemplateSlots(element, slots),
          reachable,
        );
      }
      if (element.type === 'Slot') {
        const child = templateSlotContent(element, slots);
        if (!child) return [];
        return expand(child, position, parent, slots, reachable).map((node) =>
          applyTemplateSlotLayout(node, element),
        );
      }
      return [
        {
          kind: 'element',
          element,
          position,
          children: element.elements?.flatMap((child, index) =>
            expand(child, position + '/' + index, element, slots, reachable),
          ),
        },
      ];
    } finally {
      ancestors.delete(element);
    }
  }

  function recover(node: CollectionRegionNode): CollectionRegionNode[] {
    if (node.kind !== 'element') return invalid.has(node.kind) ? [] : [node];
    return [{ ...node, children: node.children?.flatMap(recover) }];
  }

  const root = expand(detail, 'root').flatMap(recover)[0];
  return {
    root,
    sectionPlaced:
      options.available && counts.section === 1 && !invalid.has('section'),
    pagerPlaced:
      options.available &&
      options.paging &&
      counts.pager === 1 &&
      !invalid.has('pager'),
    diagnostics: [...diagnostics],
  };
}

/** Avoid changing ordinary detail rendering if no reserved region is authored
 * anywhere in the resolved structural template tree. */
export function hasRuntimeRegionSlots(
  detail: CompositionElement,
  resolveTemplate: (
    element: CompositionElement,
  ) => CompositionElement | undefined,
): boolean {
  const seen = new Set<CompositionElement>();
  function visit(element: LayoutElement, depth: number): boolean {
    if (depth > 64 || seen.size >= 10000 || seen.has(element)) return false;
    seen.add(element);
    if (runtimeSlotName(element)) return true;
    if (element.type === 'Template') {
      const template = resolveTemplate(element);
      if (template && visit(template, depth + 1)) return true;
    }
    return element.elements?.some((child) => visit(child, depth + 1)) ?? false;
  }
  return visit(detail, 0);
}
