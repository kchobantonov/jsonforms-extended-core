import type { CodeKeywordDefinition, KeywordCxt } from 'ajv';
import type {
  _,
  getProperty,
  stringify,
} from 'ajv/dist/compile/codegen/index.js';
import {
  indexEnum,
  transform,
  type Transform,
  type TransformName,
} from './transforms.js';

export { transform } from './transforms.js';

interface AjvCodeGeneration {
  _: typeof _;
  getProperty: typeof getProperty;
  stringify: typeof stringify;
}

/** Use the consumer's Ajv code generation objects so keyword code shares its compiler instance. */
export function createTransformKeyword({
  _,
  getProperty,
  stringify,
}: AjvCodeGeneration): (() => CodeKeywordDefinition) & {
  transform: Record<TransformName, Transform>;
} {
  function writeTransform(context: KeywordCxt) {
    const { gen, data, schema, parentSchema, it } = context;
    const { parentData, parentDataProperty } = it;
    const names: TransformName[] = schema;
    if (!names.length) return;
    const index = names.includes('toEnumCase')
      ? indexEnum(parentSchema.enum)
      : undefined;
    const config =
      index && gen.scopeValue('obj', { ref: index, code: stringify(index) });

    gen.if(_`typeof ${data} == "string" && ${parentData} !== undefined`, () => {
      const result = names.reduce(
        (value, name) => {
          if (!Object.hasOwn(transform, name))
            throw new Error('transform: unknown transformation ' + name);
          const method = gen.scopeValue('func', {
            ref: transform[name],
            code: _`require("@chobantonov/jsonforms-extended-core/ajv-transform").transform${getProperty(name)}`,
          });
          return config && name === 'toEnumCase'
            ? _`${method}(${value}, ${config})`
            : _`${method}(${value})`;
        },
        _`${data}`,
      );
      gen.assign(data, result);
      gen.assign(_`${parentData}[${parentDataProperty}]`, data);
    });
  }

  function definition(): CodeKeywordDefinition {
    return {
      keyword: 'transform',
      schemaType: 'array',
      before: 'enum',
      code: writeTransform,
      metaSchema: {
        type: 'array',
        items: { type: 'string', enum: Object.keys(transform) },
      },
    };
  }

  return Object.assign(definition, { transform });
}
