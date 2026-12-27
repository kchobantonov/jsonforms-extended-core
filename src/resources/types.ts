export type ResourceJson =
  | null
  | boolean
  | number
  | string
  | readonly ResourceJson[]
  | { readonly [key: string]: ResourceJson };
export type ResourceParams = Readonly<Record<string, ResourceJson>>;

export interface ResourceError {
  readonly message: string;
  readonly code?: string;
}

export interface ResourceSnapshot {
  readonly status: 'idle' | 'pending' | 'success' | 'error';
  readonly data: ResourceJson;
  readonly hasData: boolean;
  readonly isFetching: boolean;
  readonly error: ResourceError | null;
  readonly hasMore?: boolean;
  readonly isLoadingMore?: boolean;
  readonly total?: number | null;
}

export interface ResourceRequest {
  readonly source: string;
  readonly params: ResourceParams;
  /** Provider-approved interaction inputs, independent of declared parameters. */
  readonly interaction?: ResourceParams;
  /** Trusted adapter occurrence metadata, available only during authorization. */
  readonly origin?: { readonly path: string; readonly alias: string };
}

/** Each authorization decision is made by the trusted host before cache access. */
export type ResourceAuthorization =
  | { readonly status: 'idle' | 'denied' | 'invalid' }
  | {
      readonly status: 'authorized';
      readonly source: string;
      readonly revision: string;
      /** Must partition tenant, principal, permissions and all result-affecting context. */
      readonly partition: string;
      readonly params: ResourceParams;
      /** Explicit envelope profile. Ordinary results remain arbitrary JSON. */
      readonly resultMode?: 'accumulate' | 'replace';
      readonly load: (
        params: ResourceParams,
        signal: AbortSignal,
      ) => Promise<unknown>;
      readonly validateResult: (data: ResourceJson) => boolean;
      /** Optional trusted provider mapping to a safe public error. */
      readonly sanitizeError?: (failure: unknown) => ResourceError;
    };

export type AuthorizedResource = Extract<
  ResourceAuthorization,
  { status: 'authorized' }
>;
export type AuthorizeResource = (
  request: ResourceRequest,
) => ResourceAuthorization;
export interface ResourceLimits {
  readonly timeoutMs?: number;
  readonly maxConcurrent?: number;
  readonly maxRequests?: number;
  readonly maxResponseBytes?: number;
}
export type ResourceListener = (snapshot: ResourceSnapshot) => void;

export interface ResourceTarget {
  readonly path: readonly string[];
  readonly validate: (value: ResourceJson) => boolean;
}
