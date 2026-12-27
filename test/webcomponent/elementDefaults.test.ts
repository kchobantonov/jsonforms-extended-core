import { expect, it } from 'vite-plus/test';
import {
  cloneElementDefaults,
  registrationRegistry,
} from '../../src/webcomponent/defaults.js';

it('copies mutable registration data and retains opaque capabilities', () => {
  const capability = Symbol('capability');
  const callback = () => 'registered';
  const service = new (class Service {})();
  const original = {
    config: {
      array: [{ content: 'value' }],
      callback,
      service,
      [capability]: true,
    },
  };
  const first = cloneElementDefaults(original);
  const second = cloneElementDefaults(original);
  first.config.array[0].content = 'Changed';
  expect(second.config.array[0].content).toBe('value');
  expect(second.config.callback).toBe(callback);
  expect(second.config.service).toBe(service);
  expect(second.config[capability]).toBe(true);
  expect(cloneElementDefaults(undefined)).toBeUndefined();
});

it('passes a frozen registry snapshot to a configuration callback', () => {
  const renderer = () => undefined;
  const authored = [{ id: 'input', renderer }];
  const snapshot = registrationRegistry(authored);
  expect(Object.isFrozen(snapshot)).toBe(true);
  expect(Object.isFrozen(snapshot[0])).toBe(true);
  expect(snapshot[0].renderer).toBe(renderer);
  expect(snapshot[0]).not.toBe(authored[0]);
  expect(Object.isFrozen(authored[0])).toBe(false);
});
