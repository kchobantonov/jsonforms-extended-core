/** Structural subset accepted by the helpers. Adapters retain the original objects. */
export interface LayoutElement {
  readonly type: string;
  readonly options?: Readonly<Record<string, unknown>>;
}

export type LayoutNode<Element extends LayoutElement = LayoutElement> =
  Element & {
    elements?: readonly Element[];
    slot?: string;
    text?: string;
    i18n?: string;
  };

/** Allocate once per form or editor preview. Use immutable inputs. */
export function createLayoutContext<
  Element extends LayoutElement = LayoutElement,
>() {
  const layoutAuthors = new WeakMap<Element, Element>();
  const authoredLayout = (element: Element): Element =>
    layoutAuthors.get(element) ?? element;

  /** Filtering regions must not change the frame enclosing surviving editors. */
  function retainLayoutAuthor<T extends Element>(
    source: Element,
    target: T,
  ): T {
    layoutAuthors.set(target, authoredLayout(source));
    return target;
  }

  /** Dynamic copies inherit filtering provenance only when the source was filtered. */
  function inheritLayoutAuthor<T extends Element>(
    source: Element,
    target: T,
  ): T {
    const author = layoutAuthors.get(source);
    if (author) layoutAuthors.set(target, author);
    return target;
  }

  // Occurrence positions belong to the authored list, never to a Control's scope.
  // A form may deliberately display the same binding (or object) more than once.
  const positions = new WeakMap<readonly Element[], readonly number[]>();
  const layoutChildKey = (
    elements: readonly Element[],
    index: number,
  ): number => positions.get(elements)?.[index] ?? index;

  function retainLayoutPositions<T extends readonly Element[]>(
    source: readonly Element[],
    next: T,
    indices?: readonly number[],
  ): T {
    if (source !== next)
      positions.set(
        next,
        next.map((_, index) =>
          layoutChildKey(source, indices?.[index] ?? index),
        ),
      );
    return next;
  }

  // Template addresses survive conditional omission. This is presentation metadata,
  // never a serialized UI-schema option or a mutation of an authored child.
  const omittedTemplateChildren = new WeakSet<object>();
  const omittedTemplateViews = new WeakMap<Element, Element>();
  const isOmittedTemplateChild = (element: unknown): boolean =>
    element !== null &&
    typeof element === 'object' &&
    omittedTemplateChildren.has(element);
  function omitTemplateChild(element: Element): Element {
    if (isOmittedTemplateChild(element)) return element;
    let view = omittedTemplateViews.get(element);
    if (!view) {
      view = { ...element };
      omittedTemplateViews.set(element, view);
      omittedTemplateChildren.add(view);
    }
    return view;
  }
  function retainTemplateOmission<T extends Element>(
    source: Element,
    target: T,
  ): T {
    if (isOmittedTemplateChild(source)) omittedTemplateChildren.add(target);
    return target;
  }
  const cache = new WeakMap<Element, ReturnType<typeof partition>>();

  function partition(element: Element) {
    const authored =
      (authoredLayout(element) as LayoutNode<Element>).elements ?? [];
    const assignments = new Map<number, string>();
    const assigned = new Set<string>();
    authored.forEach((child, index) => {
      const slot = (child as LayoutNode<Element>).slot;
      if (
        slot &&
        ['cover', 'header', 'footer'].includes(slot) &&
        !assigned.has(slot)
      ) {
        assigned.add(slot);
        assignments.set(layoutChildKey(authored, index), slot);
      }
    });
    const children = (element as LayoutNode<Element>).elements ?? [];
    let cover: Element | undefined;
    let header: Element[] = [];
    let footer: Element[] = [];
    const indices: number[] = [];
    const body = children.filter((child, index) => {
      const slot = assignments.get(layoutChildKey(children, index));
      if (!slot) {
        indices.push(index);
        return true;
      }
      if (isOmittedTemplateChild(child)) return false;
      if (slot === 'cover') cover = child;
      if (slot === 'header') header = [child];
      if (slot === 'footer') footer = [child];
      return false;
    });
    return {
      cover,
      header,
      footer,
      body: retainLayoutPositions(children, body, indices),
      hasRegions: assigned.size > 0,
    };
  }

  /** Region ownership comes from authored occurrences, before any filtering. */
  function groupRegions<T extends Element>(element: T) {
    let result = cache.get(element);
    if (!result) {
      result = partition(element);
      cache.set(element, result);
    }
    return result;
  }

  function visibleGroupContent<T extends Element>(
    element: T,
    visible: (element: Element) => boolean,
  ): boolean {
    if (isOmittedTemplateChild(element) || !visible(element)) return false;
    if (!['VerticalLayout', 'HorizontalLayout'].includes(element.type))
      return true;
    return (
      (element as LayoutNode<Element>).elements?.some((child) =>
        visibleGroupContent(child, visible),
      ) ?? false
    );
  }

  /** Search authored layout children only, never detail or template expansions. */
  function groupHeaderLabel(
    element: Element,
    visible: (element: Element) => boolean,
  ): LayoutNode<Element> | undefined {
    if (isOmittedTemplateChild(element) || !visible(element)) return undefined;
    if (element.type === 'Label') return element as LayoutNode<Element>;
    if (
      ['Control', 'ListWithDetail', 'Template', 'Slot'].includes(element.type)
    )
      return undefined;
    for (const child of (element as LayoutNode<Element>).elements ?? []) {
      const label = groupHeaderLabel(child, visible);
      if (label) return label;
    }
    return undefined;
  }
  return {
    authoredLayout,
    retainLayoutAuthor,
    inheritLayoutAuthor,
    layoutChildKey,
    retainLayoutPositions,
    isOmittedTemplateChild,
    omitTemplateChild,
    retainTemplateOmission,
    groupRegions,
    visibleGroupContent,
    groupHeaderLabel,
  };
}
export type LayoutContext<Element extends LayoutElement = LayoutElement> =
  ReturnType<typeof createLayoutContext<Element>>;

/** Lazily allocate one layout context per stable form owner. */
export function createLayoutContextRegistry<Element extends LayoutElement>() {
  const forms = new WeakMap<object, LayoutContext<Element>>();
  return (owner: object): LayoutContext<Element> => {
    let context = forms.get(owner);
    if (!context) {
      context = createLayoutContext<Element>();
      forms.set(owner, context);
    }
    return context;
  };
}
