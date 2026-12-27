import cloneDeep from 'lodash/cloneDeep.js';
import mergeWith from 'lodash/mergeWith.js';

/** Replace local arrays and native editor option bags as units. */
export function mergeRendererOptions<
  T extends Record<string, unknown> = Record<string, unknown>,
>(...sources: unknown[]): T {
  return mergeWith(
    {},
    ...sources.map((source) => cloneDeep(source)),
    (_previous: unknown, next: unknown, key: string) => {
      if (Array.isArray(next) || key === 'monaco' || key === 'agGridOptions')
        return cloneDeep(next);
      return undefined;
    },
  ) as T;
}
