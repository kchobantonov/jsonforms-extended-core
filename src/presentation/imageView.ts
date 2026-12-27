import { dynamicCellValue } from '../dynamic/boundValue.js';
import {
  resolveScopeSchema,
  scopeDataSegments,
} from '../layout/schemaScope.js';
import { isAllowedImageUrl, resolveUrlPolicy } from '../urls/policy.js';

export interface ImageViewSource {
  type: 'ImageView';
  src?: unknown;
  scope?: string;
  alt?: string;
  i18n?: string;
}

export type ImageViewDiagnosticCode =
  | 'image.noSource'
  | 'image.missingAlt'
  | 'image.scopeNotString'
  | 'image.nonStringSource'
  | 'image.urlRefused';

export interface ImageViewDiagnostic {
  code: ImageViewDiagnosticCode;
  severity: 'warning' | 'error';
  message: string;
  values?: Record<string, unknown>;
}

export interface ImageViewInput<Schema> {
  schema?: Schema | boolean;
  rootSchema?: Schema;
  data?: unknown;
  path?: string;
  pathSegments?: readonly string[];
  config?: unknown;
}

export interface ResolvedImageView {
  src?: string;
  alt: string;
  diagnostics: ImageViewDiagnostic[];
}

function permitsString(
  schema: { type?: unknown } | boolean | undefined,
): boolean {
  if (typeof schema === 'boolean') return schema;
  if (schema === undefined) return false;
  const { type } = schema;
  return (
    type === undefined ||
    type === 'string' ||
    (Array.isArray(type) && type.includes('string'))
  );
}

function scopedImage<Schema extends { type?: unknown }>(
  scope: string,
  input: ImageViewInput<Schema>,
  readContext: (data: unknown, path: string) => unknown,
  diagnose: (diagnostic: ImageViewDiagnostic) => void,
): unknown {
  const root = input.rootSchema ?? input.schema ?? {};
  const schema = resolveScopeSchema(
    input.schema ?? root,
    scope,
    typeof root === 'boolean' ? {} : root,
  );
  if (!permitsString(schema)) {
    diagnose({
      code: 'image.scopeNotString',
      severity: 'error',
      message: `The schema at ${scope} does not permit strings.`,
      values: { scope },
    });
    return;
  }
  const context = input.pathSegments
    ? dynamicCellValue(input.data, input.pathSegments)
    : readContext(input.data, input.path ?? '');
  const value = dynamicCellValue(context, scopeDataSegments(scope));
  if (value === null || value === undefined || typeof value === 'string')
    return value ?? undefined;
  diagnose({
    code: 'image.nonStringSource',
    severity: 'error',
    message: `The value at ${scope} is a ${typeof value}, not a URL string.`,
    values: { scope, type: typeof value },
  });
}

function imageUrl(
  source: unknown,
  config: unknown,
  diagnostics: ImageViewDiagnostic[],
) {
  if (source === undefined || source === '') return;
  if (typeof source !== 'string') {
    diagnostics.push({
      code: 'image.nonStringSource',
      severity: 'error',
      message: 'The image source must be a URL string.',
    });
  } else if (isAllowedImageUrl(source, resolveUrlPolicy(config))) {
    return source;
  } else {
    diagnostics.push({
      code: 'image.urlRefused',
      severity: 'error',
      message:
        'The image source is blocked by the configured URL policy. Use an allowed image URL or adjust the image URL policy.',
    });
  }
}

/** Resolve the authored source or the current scoped source through one URL policy. */
export function createImageViewResolver<Schema extends { type?: unknown }>(
  readContext: (data: unknown, path: string) => unknown,
) {
  return (
    element: ImageViewSource,
    input: ImageViewInput<Schema>,
  ): ResolvedImageView => {
    const diagnostics: ImageViewDiagnostic[] = [];
    const alt = element.alt ?? '';
    if (element.alt === undefined) {
      diagnostics.push({
        code: 'image.missingAlt',
        severity: 'warning',
        message:
          'ImageView requires a top-level `alt`. Use `alt: ""` to mark the image decorative.',
      });
    }
    let source = element.src;
    if (source === undefined) {
      if (element.scope === undefined) {
        diagnostics.push({
          code: 'image.noSource',
          severity: 'error',
          message: 'ImageView requires at least one of `src` and `scope`.',
        });
        return { alt, diagnostics };
      }
      source = scopedImage(element.scope, input, readContext, (diagnostic) =>
        diagnostics.push(diagnostic),
      );
    }
    return {
      src: imageUrl(source, input.config, diagnostics),
      alt,
      diagnostics,
    };
  };
}
