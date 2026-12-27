/** Compile once per validator, authored root and condition. */
export function createConditionEvaluator<
  Validator extends object,
  Schema extends object,
>(
  compile: (
    validator: Validator,
    condition: Schema,
    root: Schema,
  ) => (data: unknown) => unknown,
  prepareData: (data: unknown) => unknown = (data) => data,
) {
  type Validate = (data: unknown) => unknown;
  const validators = new WeakMap<
    Validator,
    WeakMap<Schema, WeakMap<Schema, Validate>>
  >();
  return (
    validator: Validator,
    condition: Schema | boolean,
    root: Schema,
    data: unknown,
  ): boolean => {
    if (typeof condition === 'boolean') return condition;
    let roots = validators.get(validator);
    if (!roots) validators.set(validator, (roots = new WeakMap()));
    let conditions = roots.get(root);
    if (!conditions) roots.set(root, (conditions = new WeakMap()));
    let validate = conditions.get(condition);
    if (!validate) {
      validate = compile(validator, condition, root);
      conditions.set(condition, validate);
    }
    return Boolean(validate(prepareData(data)));
  };
}
