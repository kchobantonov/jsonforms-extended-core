import { expect, it } from 'vite-plus/test';
import {
  propertyPresentationSchema,
  reconcileTreeSelection,
} from '../../src/index.js';

interface Node {
  data: object;
  path: string[];
  children: Node[];
}

const leaf = (value: object, ...path: string[]): Node => ({
  data: value,
  path,
  children: [],
});
const tree = (...children: Node[]): Node => ({ data: {}, path: [], children });
const find = (root: Node, path: readonly string[]) =>
  path.length
    ? root.children.find((node) => node.path.join('/') === path.join('/'))
    : root;
const parent = (root: Node) => root;

it('keeps the selected identity across reorder and falls back safely after deletion', () => {
  const selected = leaf({}, 'items', '0');
  const neighbor = leaf({}, 'items', '1');
  const previous = tree(selected, neighbor);
  const reordered = leaf(selected.data, 'items', '1');
  expect(
    reconcileTreeSelection(
      tree(leaf(neighbor.data, 'items', '0'), reordered),
      selected,
      previous,
      find,
      parent,
    ),
  ).toBe(reordered);
  const replacement = leaf({}, 'items', '0');
  expect(
    reconcileTreeSelection(
      tree(replacement, neighbor),
      selected,
      previous,
      find,
      parent,
    ),
  ).toBe(replacement);
  const removed = tree(leaf(neighbor.data, 'items', '0'));
  expect(
    reconcileTreeSelection(removed, selected, previous, find, parent),
  ).toBe(removed);
});

it('adds editor defaults without rewriting authored property constraints', () => {
  const object = { type: 'object', additionalProperties: false };
  expect(propertyPresentationSchema(object, 'literal.name')).toEqual({
    ...object,
    title: 'literal.name',
  });
  expect(propertyPresentationSchema({ type: 'object' }, 'open')).toEqual({
    type: 'object',
    title: 'open',
    additionalProperties: true,
  });
  expect(propertyPresentationSchema({ type: 'array' }, 'items')).toEqual({
    type: 'array',
    title: 'items',
    items: {},
  });
  expect(
    propertyPresentationSchema({ type: 'string', pattern: '^ok' }, 'other'),
  ).toEqual({ type: 'string', pattern: '^ok', title: 'other' });
});
