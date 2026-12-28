import { readFileSync } from 'node:fs';
import { expect, it } from 'vite-plus/test';
import {
  canClearCheckboxGroup,
  createLayoutContext,
  expandComposedArrayShell,
  lookupLocalizedMessage,
  lookupMessage,
} from '../../src/index.js';

function readFixture(file: string): unknown {
  return JSON.parse(
    readFileSync(new URL('../fixtures/' + file, import.meta.url), 'utf8'),
  );
}

interface Vector<Input, Expected> {
  id: string;
  input: Input;
  expected: Expected;
}

const behaviors = readFixture('behavior.json') as Vector<unknown, unknown>[];
const reviews = readFixture('review.json') as Vector<unknown, unknown>[];
const locales = (
  readFixture('localization.json') as {
    current: Vector<unknown, unknown>[];
  }
).current;

function vector<Input, Expected>(rows: Vector<unknown, unknown>[], id: string) {
  const row = rows.find((candidate) => candidate.id === id);
  if (!row) throw new Error('Missing spec case ' + id);
  return row as Vector<Input, Expected>;
}

interface Element {
  type: string;
  name?: string;
  text?: string;
  slot?: string;
  elements?: Element[];
}

it('group-child-slot-placement resolves structural owners from the spec fixture', () => {
  const { input, expected } = vector<
    { uischema: Element & { elements: Element[] } },
    { headerTemplateLookup: string; bodyAuthoredIndices: number[] }
  >(behaviors, 'group-child-slot-placement');
  const context = createLayoutContext<Element>();
  const result = context.groupRegions(input.uischema);
  expect(result.header.map((element) => element.name)).toEqual([
    expected.headerTemplateLookup,
  ]);
  expect(result.body).toEqual(
    expected.bodyAuthoredIndices.map((index) => input.uischema.elements[index]),
  );
});

it('review.group-body retains the fallback children in their authored order', () => {
  const { input, expected } = vector<
    Element,
    { header: string; body: string[] }
  >(reviews, 'review.group-body');
  const result = createLayoutContext<Element>().groupRegions(input);
  expect(result.header.map((element) => element.text)).toEqual([
    expected.header,
  ]);
  expect(result.body.map((element) => element.text)).toEqual(expected.body);
});

it('choice-checkbox-clear computes eligibility for both restriction modes', () => {
  const { input, expected } = vector<
    { data: string[]; schema: { minItems: number } },
    { restrictedClearOperable: boolean; unrestrictedWrites: number }
  >(behaviors, 'choice-checkbox-clear');
  expect(canClearCheckboxGroup(input.data, true, input.schema.minItems)).toBe(
    expected.restrictedClearOperable,
  );
  expect(canClearCheckboxGroup(input.data, false, input.schema.minItems)).toBe(
    expected.unrestrictedWrites > 0,
  );
});

it('locale.literal-first uses exact flat keys before nested lookup', () => {
  const { input, expected } = vector<
    { catalog: Record<string, unknown>; keys: string[] },
    string[]
  >(locales, 'locale.literal-first');
  expect(input.keys.map((key) => lookupMessage(input.catalog, key))).toEqual(
    expected,
  );
});

interface LocaleInput {
  locale: string;
  fallback?: string;
  keys: string[];
  forms: Record<string, unknown>;
  bundles: Record<string, unknown>;
  defaults?: Record<string, string>;
}

it.each(['locale.source-order', 'locale.configured-fallback'])(
  '%s matches the portable message and source',
  (id) => {
    const { input, expected } = vector<
      LocaleInput,
      { messages: string[]; sources: string[] }
    >(locales, id);
    const matches = input.keys.map((key) =>
      lookupLocalizedMessage(
        key,
        input.locale,
        [input.forms, input.bundles],
        input.fallback,
      ),
    );
    expect(
      matches.map(
        (match, index) => match?.text ?? input.defaults?.[input.keys[index]],
      ),
    ).toEqual(expected.messages);
    expect(
      matches.map((match) =>
        match && match.source === 0 ? 'form' : match ? 'renderer' : 'default',
      ),
    ).toEqual(expected.sources.map((source) => source.split('/')[0]));
    expect(matches.map((match) => match?.locale)).toEqual(
      expected.sources.map((source) => source.split('/')[1]?.toLowerCase()),
    );
  },
);

interface SequenceInput {
  parent: string;
  variant?: string;
  itemCount?: number;
  slotLayout?: Record<string, number>;
  detailLayout?: Record<string, number>;
  region?: string;
  requiredSlotVisible?: boolean;
}

const sequence = vector<
  { cases: SequenceInput[] },
  {
    cases: {
      siblings?: number;
      layout?: Record<string, number>;
      fallback?: string;
    }[];
  }
>(behaviors, 'composed-slot-sequence-placement');

it.each(
  sequence.input.cases.map((input, index) => ({
    input,
    expected: sequence.expected.cases[index],
  })),
)(
  'composed-slot-sequence-placement decides sibling placement for $input.parent',
  ({ input, expected }) => {
    const slot = {
      type: 'Slot',
      name: 'jsonformsExtended.array.items',
      slot: input.region,
      options: { layout: input.slotLayout },
    };
    const items = Array.from({ length: input.itemCount ?? 2 }, (_, index) => ({
      key: String(index),
      detail: {
        type: 'Control',
        scope: '#',
        options: { layout: input.detailLayout },
      },
    }));
    const shell = {
      type: input.parent,
      options: { variant: input.variant },
      elements: [slot],
    };
    const result = expandComposedArrayShell(shell, {
      items,
      empty: false,
      paging: false,
      resolveTemplate: () => undefined,
      isVisible: (element) =>
        element !== slot || input.requiredSlotVisible !== false,
    });
    if (expected.fallback) {
      expect(result.valid).toBe(false);
      return;
    }
    if (!result.valid || result.root.kind !== 'element')
      throw new Error('Expected expanded shell');
    if (expected.siblings === undefined)
      throw new Error('Missing sibling count');
    expect(result.root.children).toHaveLength(expected.siblings);
    expect(result.root.children?.map((item) => item.kind)).toEqual(
      Array.from({ length: expected.siblings }, () => 'item'),
    );
    if (expected.layout) {
      expect(result.root.children?.[0]).toMatchObject({
        element: { options: { layout: expected.layout } },
      });
    }
  },
);
