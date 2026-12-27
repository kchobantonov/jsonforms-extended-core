import type {
  ResourceJson,
  ResourceSnapshot,
  ResourceTarget,
} from '../resources/types.js';

/** Explicit opt-in; replacing external with a new immutable snapshot reevaluates overlays. */
export interface DynamicUiOptions {
  external?: Readonly<Record<string, unknown>>;
  /** Admit synchronous function leaves from trusted in-process UI schemas. */
  trustedFunctions?: boolean;
}
export interface DynamicUiEnvironment {
  data: unknown;
  external?: Readonly<Record<string, unknown>>;
  config?: Readonly<Record<string, unknown>>;
  locale?: string;
  path: string;
  value?: unknown;
  item?: unknown;
  errors?: readonly unknown[];
  trustedFunctions?: boolean;
  /** Present only in the invocation of a declared resource event. */
  event?: ResourceJson;
  resources?: Readonly<Record<string, ResourceSnapshot>>;
  resourcePolicy?: {
    rendererTargets: readonly ResourceTarget[];
    hostTargets: readonly ResourceTarget[];
  };
}

export interface DynamicUiResult<Element> {
  element: Element;
  failures: readonly string[];
}

export type DynamicUiCache<Element extends object> = (
  element: Element,
  inputs: readonly unknown[],
  evaluate: () => DynamicUiResult<Element>,
) => DynamicUiResult<Element>;

export type EvaluateDynamicExpression = (
  descriptor: object,
  source: string,
  roots: Record<string, unknown>,
) => unknown;
