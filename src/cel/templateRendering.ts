import type { TextParamSubstitution } from '../markup/textParamSpans.js';
import {
  hasExpressions,
  splitTemplate,
  type TemplateSegment,
} from '../markup/template.js';
import type { CelTextTranslator } from './types.js';

export interface MarkdownLiteral {
  start: number;
  end: number;
  value: string;
  componentEncoded?: true;
}

export interface TemplateResult {
  text: string;
  failures: string[];
  substitutions?: TextParamSubstitution[];
  literals?: MarkdownLiteral[];
}

export type TemplateEscape = (
  value: string,
  index: number,
  segments: TemplateSegment[],
  componentEncoded?: boolean,
) => string;

export interface TemplateRenderOptions {
  escape?: TemplateEscape;
  locale?: string;
  translate?: CelTextTranslator;
  trackParameters?: boolean;
  trackLiterals?: boolean;
}

type Evaluate = (
  expression: string,
  scope: Record<string, unknown>,
  locale?: string,
  translate?: CelTextTranslator,
) => unknown;

type ComponentAst = { op: string; args: unknown };

export function encodedComponentCheck(
  parse: (source: string) => { ast: ComponentAst },
) {
  return (source: string) => {
    if (!source.includes('encodeUriComponent')) return false;
    const { ast } = parse(source);
    return (
      ast.op === 'call' &&
      Array.isArray(ast.args) &&
      ast.args[0] === 'encodeUriComponent'
    );
  };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message.split('\n')[0] : String(error);
}

function isAbsentData(error: unknown) {
  return messageOf(error).startsWith('No such key:');
}

function hasConstructorKey(value: unknown, depth = 0): boolean {
  if (depth > 4 || value === null || typeof value !== 'object') return false;
  if (Object.hasOwn(value, 'constructor')) return true;
  return Object.values(Object.getOwnPropertyDescriptors(value)).some(
    (property) =>
      'value' in property && hasConstructorKey(property.value, depth + 1),
  );
}

function explain(error: unknown, scope: Record<string, unknown>): string {
  const message = messageOf(error);
  return message.startsWith('Unsupported type: object') &&
    hasConstructorKey(scope)
    ? message +
        ' - a value in scope has a property named "constructor", which this evaluator cannot read'
    : message;
}

function display(value: unknown): { text: string; failure?: string } {
  if (value === null || value === undefined) return { text: '' };
  if (['string', 'number', 'bigint', 'boolean'].includes(typeof value))
    return { text: String(value) };
  const type = Array.isArray(value) ? 'list' : 'structure';
  return { text: '', failure: `resolved to a ${type}, which has no text form` };
}

function parameterName(
  source: string,
  scope: Record<string, unknown>,
  value: string,
) {
  const name = source.trim();
  return value &&
    /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) &&
    Object.hasOwn(scope, name)
    ? name
    : undefined;
}

export function createCelTemplateAdapter(
  evaluate: Evaluate,
  isEncodedComponent: (source: string) => boolean,
) {
  function renderTemplate(
    segments: TemplateSegment[],
    scope: Record<string, unknown>,
    {
      escape,
      locale,
      translate,
      trackParameters,
      trackLiterals,
    }: TemplateRenderOptions = {},
  ): TemplateResult {
    const result: TemplateResult = { text: '', failures: [] };
    if (trackParameters) result.substitutions = [];
    const literals: MarkdownLiteral[] = [];
    function appendExpression(source: string, index: number) {
      try {
        const { text, failure } = display(
          evaluate(source, scope, locale, translate),
        );
        if (failure) result.failures.push(source.trim() + ' ' + failure);
        const encoded = (escape || trackLiterals) && isEncodedComponent(source);
        const value = escape ? escape(text, index, segments, encoded) : text;
        const start = result.text.length;
        const end = start + value.length;
        if (trackLiterals) {
          literals.push({
            start,
            end,
            value: text,
            ...(encoded && { componentEncoded: true }),
          });
        }
        appendParameter(result, source, value, scope, start, end);
        result.text += value;
      } catch (error) {
        if (!isAbsentData(error))
          result.failures.push(source.trim() + ': ' + explain(error, scope));
      }
    }
    for (const [index, segment] of segments.entries()) {
      if (segment.kind === 'literal') result.text += segment.text;
      else appendExpression(segment.source, index);
    }
    if (literals.length) result.literals = literals;
    return result;
  }

  function evaluateParameter(
    source: string,
    scope: Record<string, unknown>,
    locale: string | undefined,
    translate: CelTextTranslator | undefined,
  ) {
    const segments = splitTemplate(source);
    if (segments.length === 1 && segments[0].kind === 'expression') {
      try {
        return {
          value: evaluate(segments[0].source, scope, locale, translate),
          failures: [],
        };
      } catch (error) {
        return {
          value: '',
          failures: isAbsentData(error) ? [] : [explain(error, scope)],
        };
      }
    }
    if (!hasExpressions(segments)) {
      return {
        value: segments
          .map((segment) => (segment.kind === 'literal' ? segment.text : ''))
          .join(''),
        failures: [],
      };
    }
    const rendered = renderTemplate(segments, scope, { locale, translate });
    return { value: rendered.text, failures: rendered.failures };
  }

  function resolveTextParams(
    raw: Record<string, unknown> | undefined,
    namespaceScope: Record<string, unknown>,
    locale?: string,
    translate?: CelTextTranslator,
  ): { params: Record<string, unknown>; failures: string[] } {
    const params: Record<string, unknown> = Object.create(null);
    const failures: string[] = [];
    for (const [name, value] of Object.entries(raw ?? {})) {
      if (typeof value !== 'string') {
        params[name] = value;
        continue;
      }
      const resolved = evaluateParameter(
        value,
        namespaceScope,
        locale,
        translate,
      );
      params[name] = resolved.value;
      failures.push(
        ...resolved.failures.map((failure) => name + ': ' + failure),
      );
    }
    return { params, failures };
  }

  return { renderTemplate, resolveTextParams };
}

function appendParameter(
  result: TemplateResult,
  source: string,
  value: string,
  scope: Record<string, unknown>,
  start: number,
  end: number,
) {
  if (!result.substitutions) return;
  const name = parameterName(source, scope, value);
  if (name) result.substitutions.push({ name, start, end });
}
