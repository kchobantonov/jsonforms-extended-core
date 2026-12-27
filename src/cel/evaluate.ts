import type { CelTextEnvironment, CelTextTranslator } from './types.js';

// The CEL runtime rejects some object maps with an own constructor field.
// Retry only that runtime error using Map entries, preserving legal JSON keys.
const toMaps = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(toMaps);
  }
  if (
    value !== null &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !(value instanceof Map)
  ) {
    return new Map(
      Object.entries(value as Record<string, unknown>).map(([key, child]) => [
        key,
        toMaps(child),
      ]),
    );
  }
  return value;
};

const isUnsupportedObject = (error: unknown): boolean =>
  error instanceof Error &&
  error.message.startsWith('Unsupported type: object');

const withTranslator = <Environment extends CelTextEnvironment<Environment>>(
  env: Environment,
  translate: CelTextTranslator,
): Environment =>
  env
    .registerFunction('translate(string): string', (key: unknown) =>
      String(translate(String(key), String(key)) ?? String(key)),
    )
    .registerFunction(
      'translate(string, string): string',
      (key: unknown, fallback: unknown) =>
        String(translate(String(key), String(fallback)) ?? String(fallback)),
    );

function declareParameter(env: CelTextEnvironment<unknown>, name: string) {
  try {
    env.registerVariable(name, 'dyn');
  } catch (error) {
    // CEL reports a reserved identifier where the authored expression uses it.
    const reserved =
      error instanceof Error &&
      error.message ===
        `Invalid variable declaration: '${name}' is a reserved name`;
    if (!reserved) throw error;
  }
}

export function evaluateCelText<
  Environment extends CelTextEnvironment<Environment>,
>(
  environment: Environment,
  expression: string,
  scope: Record<string, unknown>,
  translate?: CelTextTranslator,
): unknown {
  const evaluate = (values: Record<string, unknown>) => {
    let env = environment.clone();
    if (translate) {
      env = withTranslator(env, translate);
    }
    let source = expression;
    let bindings = values;
    let aliasIndex = 0;
    for (const name of Object.keys(values)) {
      if (!env.hasVariable(name)) {
        declareParameter(env, name);
        continue;
      }
      if (!expression.includes(name)) continue;
      // A CEL macro variable can shadow built-in declarations such as `optional`.
      // Keep the binding private and leave identifiers in the authored expression intact.
      if (bindings === values) {
        bindings = Object.create(
          null,
          Object.getOwnPropertyDescriptors(values),
        );
      }
      let alias: string;
      do {
        alias = `__jsonforms_parameter_${aliasIndex++}`;
      } while (
        Object.prototype.hasOwnProperty.call(values, alias) ||
        expression.includes(alias)
      );
      env.registerVariable(alias, 'dyn');
      Object.defineProperty(bindings, alias, {
        enumerable: true,
        get: () => values[name],
      });
      source = `[${alias}].map(${name}, (${source}\n))[0]`;
    }
    return env.evaluate(source, bindings);
  };
  try {
    return evaluate(scope);
  } catch (error) {
    if (!isUnsupportedObject(error)) {
      throw error;
    }
    const repaired = Object.fromEntries(
      Object.entries(scope).map(([name, value]) => [name, toMaps(value)]),
    );
    return evaluate(repaired);
  }
}
