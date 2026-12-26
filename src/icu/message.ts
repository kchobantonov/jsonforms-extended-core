import {
  parse,
  TYPE,
  type MessageFormatElement,
  type PluralElement,
  type SelectElement,
} from '@formatjs/icu-messageformat-parser';

export const ICU_PROFILE = 'icu-messageformat-1';
export type IcuArgumentKind = 'string' | 'count';
export type IcuArgumentContract = Readonly<Record<string, IcuArgumentKind>>;
export type IcuFailure =
  | 'invalid-pattern'
  | 'unsupported-pattern'
  | 'invalid-argument'
  | 'limit-exceeded'
  | 'invalid-locale';

/** A diagnostic code without the pattern or any argument values. */
export class IcuMessageError extends Error {
  constructor(readonly code: IcuFailure) {
    super(code);
    this.name = 'IcuMessageError';
  }
}

const maxPatternSize = 8192;
const maxNodes = 1024;
const maxDepth = 16;
const maxOutputSize = 65536;
const namePattern = /^[A-Za-z_][A-Za-z0-9_]*$/;
const pluralCategories = new Set([
  'zero',
  'one',
  'two',
  'few',
  'many',
  'other',
]);

type Choice = SelectElement | PluralElement;
function ownValue(object: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
}

function hasValidExactSelector(selector: string): boolean {
  return (
    /^=(?:0|[1-9]\d*)$/.test(selector) &&
    Number.isSafeInteger(Number(selector.slice(1)))
  );
}

function checkChoice(element: Choice) {
  if (!Object.hasOwn(element.options, 'other'))
    throw new IcuMessageError('invalid-pattern');
  if (element.type === TYPE.select) return;
  if (element.pluralType !== 'cardinal' || element.offset !== 0)
    throw new IcuMessageError('unsupported-pattern');
  if (
    Object.keys(element.options).some(
      (selector) =>
        !pluralCategories.has(selector) && !hasValidExactSelector(selector),
    )
  )
    throw new IcuMessageError('unsupported-pattern');
}

function collectArguments(
  elements: MessageFormatElement[],
  contract?: IcuArgumentContract,
): IcuArgumentContract {
  const argumentsByName: Record<string, IcuArgumentKind> = Object.create(null);
  let budget = maxNodes;
  function add(name: string, kind: IcuArgumentKind) {
    if (
      !namePattern.test(name) ||
      (contract && ownValue(contract, name) !== kind)
    )
      throw new IcuMessageError('invalid-argument');
    const previous = argumentsByName[name];
    if (previous && previous !== kind)
      throw new IcuMessageError('invalid-argument');
    argumentsByName[name] = kind;
  }
  function visit(nodes: MessageFormatElement[], depth: number) {
    if (depth > maxDepth) throw new IcuMessageError('limit-exceeded');
    for (const node of nodes) {
      if (--budget < 0) throw new IcuMessageError('limit-exceeded');
      switch (node.type) {
        case TYPE.literal:
        case TYPE.pound:
          break;
        case TYPE.argument:
          add(node.value, 'string');
          break;
        case TYPE.plural:
        case TYPE.select:
          add(node.value, node.type === TYPE.plural ? 'count' : 'string');
          checkChoice(node);
          for (const branch of Object.values(node.options))
            visit(branch.value, depth + 1);
          break;
        default:
          throw new IcuMessageError('unsupported-pattern');
      }
    }
  }
  visit(elements, 0);
  return Object.freeze(argumentsByName);
}

function parsePattern(pattern: string) {
  if (pattern.length > maxPatternSize)
    throw new IcuMessageError('limit-exceeded');
  try {
    return parse(pattern, {
      ignoreTag: true,
      requiresOtherClause: true,
      shouldParseSkeletons: false,
    });
  } catch {
    throw new IcuMessageError('invalid-pattern');
  }
}

function stringArgument(args: object, name: string): string {
  const value = ownValue(args, name);
  if (typeof value !== 'string') throw new IcuMessageError('invalid-argument');
  return value;
}
function countArgument(args: object, name: string): number {
  const value = ownValue(args, name);
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new IcuMessageError('invalid-argument');
  return value;
}
function choiceBranch(element: Choice, selector: string) {
  return (
    Object.hasOwn(element.options, selector)
      ? element.options[selector]
      : element.options.other
  ).value;
}

function formatElements(
  elements: MessageFormatElement[],
  args: object,
  catalogLocale: string,
  requestedLocale: string,
): string {
  let grammar: Intl.PluralRules;
  let numbers: Intl.NumberFormat;
  try {
    grammar = new Intl.PluralRules(catalogLocale.replaceAll('_', '-'));
    numbers = new Intl.NumberFormat(requestedLocale.replaceAll('_', '-'));
  } catch {
    throw new IcuMessageError('invalid-locale');
  }
  let output = '';
  function append(value: string) {
    if (output.length + value.length > maxOutputSize)
      throw new IcuMessageError('limit-exceeded');
    output += value;
  }
  function render(nodes: MessageFormatElement[], plural?: number) {
    for (const node of nodes) {
      switch (node.type) {
        case TYPE.literal:
          append(node.value);
          break;
        case TYPE.argument:
          append(stringArgument(args, node.value));
          break;
        case TYPE.pound:
          append(plural === undefined ? '#' : numbers.format(plural));
          break;
        case TYPE.select:
          render(choiceBranch(node, stringArgument(args, node.value)), plural);
          break;
        case TYPE.plural: {
          const count = countArgument(args, node.value);
          const exact = `=${count}`;
          const selector = Object.hasOwn(node.options, exact)
            ? exact
            : grammar.select(count);
          render(choiceBranch(node, selector), count);
          break;
        }
      }
    }
  }
  render(elements);
  return output;
}

/** Compiles the bounded portable ICU subset. The result is final plain text. */
export function compileIcuMessage(
  pattern: string,
  contract?: IcuArgumentContract,
) {
  const elements = parsePattern(pattern);
  const argumentsByName = collectArguments(elements, contract);
  return {
    arguments: argumentsByName,
    format(
      args: object,
      catalogLocale: string,
      requestedLocale = catalogLocale,
    ): string {
      return formatElements(elements, args, catalogLocale, requestedLocale);
    },
  };
}
