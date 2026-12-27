interface ValidationDiagnostic {
  readonly keyword: string;
  readonly params: Readonly<Record<string, unknown>>;
  message?: string;
}

const fixedMessages = new Map([
  ['additionalProperties', 'не трябва да има допълнителни полета'],
  ['anyOf', 'трябва да съответства на схема в "anyOf"'],
  ['const', 'трябва да бъде равно на константа'],
  ['contains', 'трябва да съдържа валиден елемент'],
  ['enum', 'трябва да бъде равно на едно от разрешените стойности'],
  ['false schema', 'схемата е равна на false'],
  ['not', 'не трябва да бъде валидно съгласно схемата в "not"'],
  ['oneOf', 'трябва да съответства точно на една схема в "oneOf"'],
  ['propertyNames', 'името на полето е невалидно'],
  ['required', 'полето е задължително'],
  ['unevaluatedProperties', 'не трябва да има непроверени полета'],
]);

const comparisonKeywords = new Set([
  'formatMaximum',
  'formatExclusiveMaximum',
  'formatMinimum',
  'formatExclusiveMinimum',
  'maximum',
  'exclusiveMaximum',
  'minimum',
  'exclusiveMinimum',
]);

const countMessages = new Map([
  ['additionalItems', count('повече', 'елемент', 'а')],
  ['items', count('повече', 'елемент', 'а')],
  ['maxItems', count('повече', 'елемент', 'а')],
  ['minItems', count('по-малко', 'елемент', 'а')],
  ['maxProperties', count('повече', 'поле', 'та')],
  ['minProperties', count('по-малко', 'поле', 'та')],
]);

function count(comparison: string, singular: string, pluralSuffix: string) {
  return (limit: unknown) =>
    `не трябва да има ${comparison} от ${limit} ${singular}${Number(limit) === 1 ? '' : pluralSuffix}`;
}

function dependencyMessage(params: ValidationDiagnostic['params']) {
  const field = Number(params.depsCount) === 1 ? 'поле' : 'полета';
  return `трябва да има ${field} ${params.deps} когато полето ${params.property} е налично`;
}

function discriminatorMessage(params: ValidationDiagnostic['params']) {
  if (params.error === 'tag')
    return `полето "${params.tag}" трябва да бъде низ`;
  if (params.error === 'mapping') {
    return `стойноста на полето "${params.tag}" трябва да бъде в oneOf`;
  }
  return undefined;
}

function parameterizedMessage(
  keyword: string,
  params: ValidationDiagnostic['params'],
) {
  switch (keyword) {
    case 'dependencies':
    case 'dependentRequired':
      return dependencyMessage(params);
    case 'discriminator':
      return discriminatorMessage(params);
    case 'format':
      return `трябва да съответства на формата "${params.format}"`;
    case 'if':
      return `трябва да съответства на схемата "${params.failingKeyword}"`;
    case 'maxLength':
    case 'minLength': {
      const comparison = keyword === 'maxLength' ? 'по-дълго' : 'по-късо';
      const unit = Number(params.limit) === 1 ? 'символ' : 'символа';
      return `не трябва да бъде ${comparison} от ${params.limit} ${unit}`;
    }
    case 'multipleOf':
      return `трябва да бъде кратно на ${params.multipleOf}`;
    case 'pattern':
      return `трябва да съответства на шаблон "${params.pattern}"`;
    case 'patternRequired':
      return `трябва да има поле, което съответства на шаблон "${params.missingPattern}"`;
    case 'type':
      return `трябва да бъде ${params.type}`;
    case 'unevaluatedItems':
      return count('повече', 'елемент', 'а')(params.len);
    case 'uniqueItems':
      return `не трябва да има дублиращи се елементи (елементи ## ${params.j} и ${params.i} са идентични)`;
    default:
      return undefined;
  }
}

function messageFor({ keyword, params }: ValidationDiagnostic): string {
  const fixed = fixedMessages.get(keyword);
  if (fixed !== undefined) return fixed;
  const quantity = countMessages.get(keyword);
  if (quantity) return quantity(params.limit);
  if (comparisonKeywords.has(keyword)) {
    return `трябва да бъде ${params.comparison} ${params.limit}`;
  }
  return (
    parameterizedMessage(keyword, params) ??
    `трябва да премине валидацията на ключовата дума "${keyword}"`
  );
}

/** Localize validator diagnostics in place without putting untranslated field names in required messages. */
export function localizeBulgarianValidation(
  errors?: readonly ValidationDiagnostic[] | null,
): void {
  for (const error of errors ?? []) error.message = messageFor(error);
}
