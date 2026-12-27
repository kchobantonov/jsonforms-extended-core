import { evaluateCelText } from './evaluate.js';
import { withNumericFunctions, withTemporalFunctions } from './formatting.js';
import type { CelTextEnvironment, CelTextTranslator } from './types.js';

export type { CelTextEnvironment, CelTextTranslator } from './types.js';

/** Reuse a renderer's CEL runtime without loading it from the core package. */
export function createCelTextAdapter<
  Environment extends CelTextEnvironment<Environment>,
  Options,
>(createEnvironment: (options?: Options) => Environment) {
  /** Fresh text-profile environment for hosts that own their evaluator cache and limits. */
  function buildEnvironment(locale?: string, options?: Options): Environment {
    const activeLocale = locale ?? 'en';
    const environment = withTemporalFunctions(
      withNumericFunctions(createEnvironment(options), activeLocale),
      activeLocale,
    );
    // Encode one component; markup escaping and URL policy still apply later.
    return environment.registerFunction(
      'encodeUriComponent(string): string',
      (value: unknown) => encodeURIComponent(String(value)),
    );
  }

  const environments = new Map<string, Environment>();

  /** The base environment for a locale, built once. */
  const environmentFor = (locale: string | undefined): Environment => {
    const key = locale ?? 'en';
    const existing = environments.get(key);
    if (existing) {
      return existing;
    }
    const created = buildEnvironment(key);
    environments.set(key, created);
    return created;
  };

  return {
    buildEnvironment,
    evaluateWith(
      expression: string,
      scope: Record<string, unknown>,
      locale: string | undefined,
      translate?: CelTextTranslator,
    ) {
      return evaluateCelText(
        environmentFor(locale),
        expression,
        scope,
        translate,
      );
    },
  };
}
