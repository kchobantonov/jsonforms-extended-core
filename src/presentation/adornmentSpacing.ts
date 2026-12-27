type Position = 'insetInlineStart' | 'insetInlineEnd';
type AdornmentStyle = Pick<
  CSSStyleDeclaration,
  Position | 'paddingInlineStart' | 'paddingInlineEnd'
>;
type ReadStyle = (element: HTMLElement) => AdornmentStyle;
const spacing = (width: number) => (width ? width + 8 : 0);

/** Reserve room beside a field and restore exact inline styles at teardown. */
export function createAdornmentSpacing(
  field: HTMLElement,
  readStyle: ReadStyle = (element) => globalThis.getComputedStyle(element),
) {
  const originalStart = field.style.paddingInlineStart;
  const originalEnd = field.style.paddingInlineEnd;
  const computed = readStyle(field);
  const baseStart = Number.parseFloat(computed.paddingInlineStart) || 0;
  const baseEnd = Number.parseFloat(computed.paddingInlineEnd) || 0;
  const shifted: {
    element: HTMLElement;
    property: Position;
    original: string;
    base: number;
  }[] = [];

  function capture(element: HTMLElement, property: Position) {
    shifted.push({
      element,
      property,
      original: element.style[property],
      base: Number.parseFloat(readStyle(element)[property]) || 0,
    });
  }

  function contains(element: HTMLElement): boolean {
    return shifted.some(
      ({ element: parent }) => parent === element || parent.contains(element),
    );
  }

  function apply(startWidth: number, endWidth: number) {
    const start = spacing(startWidth);
    const end = spacing(endWidth);
    field.style.paddingInlineStart = `${baseStart + start}px`;
    field.style.paddingInlineEnd = `${baseEnd + end}px`;
    for (const { element, property, base } of shifted) {
      const space = property === 'insetInlineStart' ? start : end;
      if (space) element.style[property] = `${base + space}px`;
    }
  }

  function restore() {
    field.style.paddingInlineStart = originalStart;
    field.style.paddingInlineEnd = originalEnd;
    for (const { element, property, original } of shifted)
      element.style[property] = original;
  }

  return { capture, contains, apply, restore, spacing };
}
