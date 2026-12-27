import type { UISchemaElement } from '@jsonforms/core';
import { describe, it, expect } from 'vite-plus/test';
import { createLayoutContext } from '../../src/index.js';
const {
  groupRegions,
  groupHeaderLabel,
  visibleGroupContent,
  retainLayoutAuthor,
  retainLayoutPositions,
} = createLayoutContext();
const label = (text: string, slot?: string) => ({
  type: 'Label',
  text,
  ...(slot ? { slot } : {}),
});
describe('Group 1.0 placement', () => {
  it('uses the first direct assignment, independently of name, and keeps fallback children in order', () => {
    const first = label('First', 'header');
    const duplicate = label('Duplicate', 'header');
    const unknown = label('Unknown', 'unknown');
    const bodySlot = label('Body fallback', 'body');
    const named = { ...label('Named'), name: 'header' };
    const nested = {
      type: 'VerticalLayout',
      elements: [label('Nested', 'footer')],
    };
    const group = {
      type: 'Group',
      elements: [
        unknown,
        bodySlot,
        first,
        named,
        duplicate,
        nested,
        label('Foot', 'footer'),
        label('Cover', 'cover'),
      ],
    };
    const result = groupRegions(group);
    expect(result.header).toEqual([first]);
    expect(result.body).toEqual([unknown, bodySlot, named, duplicate, nested]);
    expect(result.cover).toMatchObject({ text: 'Cover' });
    expect(result.footer[0]).toMatchObject({ text: 'Foot' });
    expect(groupRegions(group)).toBe(result);
  });
  it('does not promote a duplicate when conditional filtering removes the first assignment', () => {
    const group = {
      type: 'Group',
      elements: [
        label('First', 'header'),
        label('Duplicate', 'header'),
        label('Body'),
      ],
    };
    const next = retainLayoutAuthor(group, {
      ...group,
      elements: retainLayoutPositions(
        group.elements,
        group.elements.slice(1),
        [1, 2],
      ),
    });
    expect(groupRegions(next).header).toEqual([]);
    expect(groupRegions(next).body).toEqual(group.elements.slice(1));
    expect(groupRegions(next).hasRegions).toBe(true);
  });
  it('uses depth-first visible authored Labels without entering independent contexts', () => {
    const hidden = label('Hidden');
    const title = label('Title');
    const header = {
      type: 'VerticalLayout',
      elements: [
        hidden,
        { type: 'Control', options: { detail: label('Wrong') } },
        { type: 'HorizontalLayout', elements: [title, label('Subtitle')] },
      ],
    };
    expect(groupHeaderLabel(header, (node) => node !== hidden)).toBe(title);
    expect(
      visibleGroupContent({ type: 'Template', elements: [] }, () => true),
    ).toBe(true);
    expect(
      groupHeaderLabel(
        { ...header, type: 'TemplateLayout' },
        (node) => node !== hidden,
      ),
    ).toBe(title);
    expect(
      groupHeaderLabel(
        { type: 'Template', name: 'summary' } as UISchemaElement,
        () => true,
      ),
    ).toBeUndefined();
    expect(
      visibleGroupContent(
        { type: 'VerticalLayout', elements: [hidden] },
        (node) => node !== hidden,
      ),
    ).toBe(false);
  });
  it('ignores removed Group-level region fields', () => {
    const body = label('Body');
    const result = groupRegions({
      type: 'Group',
      elements: [body],
      header: [label('Old')],
      footer: [label('Old')],
      cover: label('Old'),
    } as UISchemaElement);
    expect(result.header).toEqual([]);
    expect(result.cover).toBeUndefined();
    expect(result.footer).toEqual([]);
    expect(result.body).toEqual([body]);
    expect(result.hasRegions).toBe(false);
  });
});

it('tracks duplicate references by original occurrence across isolated previews', () => {
  const first = createLayoutContext(),
    second = createLayoutContext();
  const child = Object.freeze(label('Shared', 'header'));
  const source = Object.freeze({
    type: 'Group',
    elements: Object.freeze([child, child, child]),
  });
  const reduced = first.retainLayoutAuthor(source, {
    ...source,
    elements: first.retainLayoutPositions(
      source.elements,
      [child, child],
      [1, 2],
    ),
  });
  const body = first.groupRegions(reduced).body;
  expect(first.layoutChildKey(body, 1)).toBe(2);
  expect(first.groupRegions(reduced).header).toEqual([]);
  expect(second.groupRegions(reduced).header).toEqual([child]);
  const omitted = first.omitTemplateChild(child);
  expect(first.visibleGroupContent(omitted, () => true)).toBe(false);
  expect(second.visibleGroupContent(omitted, () => true)).toBe(true);
});

it('propagates filtered provenance and omission only in the same context', () => {
  const context = createLayoutContext();
  const header = label('Header', 'header');
  const source = { type: 'Group', elements: [header, label('Body')] };
  const filtered = context.retainLayoutAuthor(source, {
    ...source,
    elements: context.retainLayoutPositions(
      source.elements,
      source.elements.slice(1),
      [1],
    ),
  });
  const overlay = context.inheritLayoutAuthor(filtered, { ...filtered });
  expect(context.authoredLayout(overlay)).toBe(source);
  const unfiltered = context.inheritLayoutAuthor(source, { ...source });
  expect(context.authoredLayout(unfiltered)).toBe(unfiltered);
  const omitted = context.omitTemplateChild(header);
  expect(context.omitTemplateChild(header)).toBe(omitted);
  expect(context.omitTemplateChild(omitted)).toBe(omitted);
  const clone = context.retainTemplateOmission(omitted, { ...omitted });
  expect(context.isOmittedTemplateChild(clone)).toBe(true);
  expect(context.groupHeaderLabel(clone, () => true)).toBeUndefined();
  expect(
    context.groupRegions(
      context.retainLayoutAuthor(source, {
        ...source,
        elements: [omitted, source.elements[1]],
      }),
    ).header,
  ).toEqual([]);
  expect(context.isOmittedTemplateChild(null)).toBe(false);
});
