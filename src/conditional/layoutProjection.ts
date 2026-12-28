import {
  createLayoutContext,
  type LayoutContext,
  type LayoutElement,
} from '../layout/context.js';
import { tableLayoutStructure } from '../layout/tableLayout.js';

type LayoutNode<Element extends LayoutElement> = Element & {
  scope?: string;
  elements?: Element[];
};

type RetainPresentation<Element> = (source: Element, view: Element) => Element;

const templateContainers = new Set(['TemplateLayout', 'Template', 'Slot']);

function fieldName<Element extends LayoutElement>(
  element: LayoutNode<Element>,
): string | undefined {
  if (element.type !== 'Control') return undefined;
  const match = /^#\/properties\/([^/]*)(?:\/|$)/.exec(element.scope ?? '');
  return match?.[1].replaceAll('~1', '/').replaceAll('~0', '~');
}

/** Reuse unchanged children and keep their original display and template positions. */
export function createConditionalLayoutProjector<Element extends LayoutElement>(
  retainPresentation: RetainPresentation<Element>,
  emptyLayout: () => Element,
  defaultLayout: LayoutContext<Element> = createLayoutContext<Element>(),
) {
  type Cache = WeakMap<Element, { inactive: string; result: Element }>;
  const byLayout = new WeakMap<LayoutContext<Element>, Cache>();

  function projectChildren(
    children: Element[],
    visit: (element: Element) => Element | undefined,
    preserveSlots: boolean,
    layout: LayoutContext<Element>,
  ): Element[] {
    const positions: number[] = [];
    const next = children.flatMap((child, index) => {
      const filtered =
        visit(child) ??
        (preserveSlots
          ? retainPresentation(child, layout.omitTemplateChild(child))
          : undefined);
      if (!filtered) return [];
      positions.push(index);
      return [filtered];
    });
    if (
      next.length === children.length &&
      next.every((child, index) => child === children[index])
    ) {
      return children;
    }
    return layout.retainLayoutPositions(children, next, positions);
  }

  function filterLayout(
    ui: Element,
    inactive: Set<string>,
    layout: LayoutContext<Element>,
  ): Element {
    const ancestors = new WeakSet<Element>();
    function visit(element: LayoutNode<Element>): Element | undefined {
      const name = fieldName(element);
      if (name !== undefined && inactive.has(name)) return undefined;
      if (element.type === 'Control' || ancestors.has(element)) return element;
      const table = tableLayoutStructure(element);
      const children = element.elements;
      if (!table && !Array.isArray(children)) return element;

      ancestors.add(element);
      let projected: Element;
      if (table) {
        projected = table.replace(table.children.map(visit));
      } else {
        const next = projectChildren(
          children!,
          visit,
          templateContainers.has(element.type),
          layout,
        );
        projected =
          next === children ? element : { ...element, elements: next };
      }
      ancestors.delete(element);
      if (projected === element) return element;
      const view = retainPresentation(element, projected);
      return layout.retainLayoutAuthor(element, view);
    }
    return visit(ui) ?? emptyLayout();
  }

  return (
    ui: Element,
    schema: { properties?: object },
    known: Set<string>,
    layout = defaultLayout,
  ): Element => {
    const inactive = [...known].filter(
      (name) => !Object.hasOwn(schema.properties ?? {}, name),
    );
    if (!inactive.length) return ui;
    const key = JSON.stringify(inactive.sort());
    let cache = byLayout.get(layout);
    if (!cache) byLayout.set(layout, (cache = new WeakMap()));
    const previous = cache.get(ui);
    if (previous?.inactive === key) return previous.result;
    const result = filterLayout(ui, new Set(inactive), layout);
    cache.set(ui, { inactive: key, result });
    return result;
  };
}
