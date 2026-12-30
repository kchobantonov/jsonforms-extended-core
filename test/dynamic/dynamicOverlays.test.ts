import { expect, it, vi } from 'vite-plus/test';
import {
  dynamicCellValue,
  evaluateDynamicResourceParams,
  resolveDynamicUi,
  type DynamicUiEnvironment,
} from '../../src/index.js';

const input = { data: { customer: 'Ada' }, path: '', locale: 'en' };
const expression = vi.fn((_descriptor, source: string) => source === 'active');

it('applies an active overlay without evaluating child metadata at the parent', () => {
  const child = { label: { bind: 'item.label' } };
  const authored = {
    type: 'Group',
    options: { retained: true },
    $dynamic: [
      {
        when: { expression: 'active' },
        overlay: {
          label: { template: 'Hello {data.customer}' },
          options: { choice: { literal: { value: 'saved' } } },
          elements: [
            { type: 'Label', text: { bind: 'data.customer' }, $dynamic: child },
          ],
        },
      },
    ],
  };
  const result = resolveDynamicUi(authored, input, expression);
  expect(result).toEqual({
    element: {
      type: 'Group',
      label: 'Hello Ada',
      options: { retained: true, choice: { value: 'saved' } },
      elements: [{ type: 'Label', text: 'Ada', $dynamic: child }],
    },
    failures: [],
  });
  expect(authored.$dynamic[0].overlay.elements[0].$dynamic).toBe(child);
  expect(expression).toHaveBeenCalledWith(
    authored.$dynamic[0].when,
    'active',
    expect.any(Object),
  );
});

it('isolates malformed and inactive rules from later valid writes', () => {
  const result = resolveDynamicUi(
    {
      type: 'Label',
      text: 'Original',
      $dynamic: [
        null,
        { when: { bind: 'data.customer' }, overlay: { text: 'No' } },
        { when: false, overlay: { text: 'No' } },
        { overlay: 42 },
        { overlay: { text: { bind: 'data.customer' }, $resourceActions: {} } },
      ],
    },
    input,
    expression,
  );
  expect(result).toEqual({
    element: { type: 'Label', text: 'Ada' },
    failures: [
      'rule 0: invalid rule',
      'rule 1: invalid condition',
      'rule 3: invalid overlay',
      'rule 4: unsupported target $resourceActions',
    ],
  });
});

it('retains valid overlay fields when a separate target evaluates to an invalid value', () => {
  const options = {
    otherwise: { literal: Infinity },
    get inaccessible() {
      throw Error('Unreadable overlay getter');
    },
    ready: true,
  };
  const result = resolveDynamicUi(
    {
      type: 'Control',
      $dynamic: { label: { bind: 'data.absent' }, options },
    },
    input,
    expression,
  );
  expect(result).toEqual({
    element: { type: 'Control', options: { ready: true } },
    failures: [
      'rule 0: invalid target label',
      'rule 0: invalid target options.otherwise',
      'rule 0: invalid target options.inaccessible',
    ],
  });
});

it.each([23, null, {}, [], false])(
  'rejects a non-string Control scope (%j) without dropping valid targets',
  (scope) => {
    const authored = {
      type: 'Control',
      scope: '#/properties/first',
      $dynamic: [
        { overlay: { scope: '#/properties/second' } },
        {
          overlay: {
            scope: { bind: 'external.scope' },
            label: 'Locked target',
            options: { readonly: true },
          },
        },
      ],
    };
    expect(
      resolveDynamicUi(authored, { ...input, external: { scope } }, expression),
    ).toEqual({
      element: {
        type: 'Control',
        scope: '#/properties/second',
        label: 'Locked target',
        options: { readonly: true },
      },
      failures: ['rule 1: invalid target scope'],
    });
  },
);

it('applies resource-derived values only when the renderer and host approve the target', () => {
  const local: DynamicUiEnvironment = {
    data: {},
    path: '',
    resources: {
      users: {
        status: 'success',
        hasData: true,
        isFetching: false,
        data: 'Approved',
        error: null,
      },
    },
  };
  const authored = {
    type: 'Control',
    label: 'Use saved',
    $dynamic: { label: { bind: 'resources.users.data' } },
  };
  expect(resolveDynamicUi(authored, local, expression)).toEqual({
    element: { type: 'Control', label: 'Use saved' },
    failures: [],
  });
  const target = {
    path: ['label'],
    validate: (value: unknown) => typeof value === 'string',
  };
  expect(
    resolveDynamicUi(
      authored,
      {
        ...local,
        resourcePolicy: { rendererTargets: [target], hostTargets: [] },
      },
      expression,
    ).failures,
  ).toEqual(['rule 0: invalid target label']);
  expect(
    resolveDynamicUi(
      authored,
      {
        ...local,
        resourcePolicy: { rendererTargets: [target], hostTargets: [target] },
      },
      expression,
    ),
  ).toEqual({
    element: { type: 'Control', label: 'Approved' },
    failures: [],
  });
});

it('uses event values only during resource invocation and drops absent parameter leaves', () => {
  const params = {
    country: { bind: 'event.country' },
    label: { template: '{data.customer} ({locale})' },
    absent: { bind: 'data.absent' },
  };
  expect(() =>
    evaluateDynamicResourceParams(params, input, expression),
  ).toThrow('outside invocation');
  expect(
    evaluateDynamicResourceParams(
      params,
      { ...input, event: { country: 'BG' } },
      expression,
    ),
  ).toEqual({
    country: 'BG',
    label: 'Ada (en)',
  });
  expect(() =>
    evaluateDynamicResourceParams(
      { parent: { bind: 'resources.users.data' } },
      input,
      expression,
    ),
  ).toThrow('invalid resource parameter dependency');
});

it('rejects trusted callbacks when the caller has not enabled them and forbids asynchronous results', () => {
  const authored = { type: 'Label', $dynamic: { text: () => 'Local' } };
  expect(resolveDynamicUi(authored, input, expression).failures).toEqual([
    'rule 0: invalid target text',
  ]);
  expect(
    resolveDynamicUi(
      authored,
      { ...input, trustedFunctions: true },
      expression,
    ),
  ).toEqual({
    element: { type: 'Label', text: 'Local' },
    failures: [],
  });
  expect(
    resolveDynamicUi(
      {
        type: 'Label',
        $dynamic: { text: async () => 'Async' },
      },
      { ...input, trustedFunctions: true },
      expression,
    ).failures,
  ).toEqual(['rule 0: invalid target text']);
});

it('reads a complete bound data path without interpreting literal member names', () => {
  const data = Object.assign(Object.create({ inherited: 'Ignore' }), {
    'line.id': [{ '': 'Found' }],
  });
  expect(dynamicCellValue(data, ['line.id', '0', ''])).toBe('Found');
  expect(dynamicCellValue(data, [])).toBe(data);
  expect(dynamicCellValue(data, ['inherited'])).toBeUndefined();
  expect(dynamicCellValue(data, ['line.id', '1', ''])).toBeUndefined();
});

it('uses URL interpolation only for standard destination properties', () => {
  const inputs = {
    ...input,
    data: {
      asset: 'front & side',
      destination: 'https://example.org/a?x=1',
      parent: '..',
    },
  };
  const image = { type: 'ImageView', src: '/assets/fallback.svg' };
  expect(
    resolveDynamicUi(
      {
        ...image,
        $dynamic: { src: { template: '/assets/{data.asset}.svg' } },
      },
      inputs,
      expression,
    ).element.src,
  ).toBe('/assets/front%20%26%20side.svg');
  expect(
    resolveDynamicUi(
      {
        type: 'Link',
        href: '',
        $dynamic: { href: { template: '{data.destination}' } },
      },
      inputs,
      expression,
    ).element.href,
  ).toBe(inputs.data.destination);
  const rejected = resolveDynamicUi(
    {
      ...image,
      $dynamic: { src: { template: '/assets/{data.parent}/icon.svg' } },
    },
    inputs,
    expression,
  );
  expect(rejected.element.src).toBe(image.src);
  expect(rejected.failures).toEqual(['rule 0: invalid target src']);
  expect(
    resolveDynamicUi(
      {
        type: 'Label',
        text: '',
        $dynamic: { text: { template: '{data.asset} draft' } },
      },
      inputs,
      expression,
    ).element.text,
  ).toBe('front & side draft');
});
