import { resourceParams } from './json.js';
import { ResourceQuery } from './query.js';
import { failedResourceSnapshot, idleResourceSnapshot } from './snapshots.js';
import type {
  AuthorizeResource,
  AuthorizedResource,
  ResourceAuthorization,
  ResourceLimits,
  ResourceListener,
  ResourceRequest,
  ResourceSnapshot,
} from './types.js';

export interface ResourceBinding {
  readonly snapshot: ResourceSnapshot;
  update(
    request: ResourceRequest | undefined,
    options?: { append?: boolean },
  ): void;
  /** Whether an authorized attachment can currently accept a refresh command. */
  canRefresh?(): boolean;
  refresh(): void;
  retry(): void;
  cancel(): void;
  dispose(): void;
}

function positive(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isSafeInteger(value) && value > 0
    ? value
    : fallback;
}

function authorizationFailure(
  authorization: Exclude<ResourceAuthorization, AuthorizedResource>,
): ResourceSnapshot {
  if (authorization.status === 'idle') return idleResourceSnapshot;
  if (authorization.status === 'denied')
    return failedResourceSnapshot('resource.denied', 'Resource access denied.');
  return failedResourceSnapshot(
    'resource.invalidInputs',
    'Invalid resource inputs.',
  );
}

function retainedSnapshot(
  append: boolean,
  previous: AuthorizedResource | undefined,
  next: AuthorizedResource,
  current: ResourceSnapshot,
): ResourceSnapshot {
  if (
    !append ||
    previous?.resultMode !== 'accumulate' ||
    next.resultMode !== 'accumulate'
  )
    return idleResourceSnapshot;
  if (
    previous.source !== next.source ||
    previous.revision !== next.revision ||
    previous.partition !== next.partition
  )
    return idleResourceSnapshot;
  return current.hasData && !current.isFetching
    ? current
    : idleResourceSnapshot;
}

/** Per-form pool. Authorize every attachment and command before cache exposure. */
export class ResourceSession {
  private readonly queries = new Map<string, ResourceQuery>();
  private readonly limits: Required<ResourceLimits>;
  private concurrent = 0;
  private requests = 0;
  private disposed = false;

  constructor(
    private readonly authorize: AuthorizeResource,
    limits: ResourceLimits = {},
  ) {
    this.limits = {
      timeoutMs: positive(limits.timeoutMs, 15_000),
      maxConcurrent: positive(limits.maxConcurrent, 8),
      maxRequests: positive(limits.maxRequests, 100),
      maxResponseBytes: positive(limits.maxResponseBytes, 1_000_000),
    };
  }

  private reserve = (): (() => void) | undefined => {
    if (
      this.disposed ||
      this.concurrent >= this.limits.maxConcurrent ||
      this.requests >= this.limits.maxRequests
    )
      return undefined;
    this.concurrent++;
    this.requests++;
    return () => {
      this.concurrent--;
    };
  };

  private decision(request: ResourceRequest): ResourceAuthorization {
    try {
      if (!request.source.trim()) return { status: 'invalid' };
      const params = resourceParams(request.params);
      const interaction =
        request.interaction && resourceParams(request.interaction);
      if (
        interaction &&
        Object.keys(interaction).some((key) => Object.hasOwn(params, key))
      )
        return { status: 'invalid' };
      const decision = this.authorize({
        source: request.source,
        params,
        interaction,
        origin: request.origin,
      });
      if (decision.status !== 'authorized') return decision;
      if (
        !decision.source.trim() ||
        !decision.revision.trim() ||
        !decision.partition.trim() ||
        (decision.resultMode !== undefined &&
          !['accumulate', 'replace'].includes(decision.resultMode))
      )
        return { status: 'invalid' };
      return {
        ...decision,
        params: resourceParams(decision.params),
      };
    } catch {
      return { status: 'invalid' };
    }
  }

  private key(authorization: AuthorizedResource): string {
    return JSON.stringify([
      authorization.source,
      authorization.revision,
      authorization.partition,
      authorization.resultMode,
      authorization.params,
    ]);
  }

  bind(listener: ResourceListener): ResourceBinding {
    let current = idleResourceSnapshot;
    let request: ResourceRequest | undefined;
    let append = false;
    let attached:
      | {
          key: string;
          query: ResourceQuery;
          unsubscribe: () => void;
          authorization: AuthorizedResource;
        }
      | undefined;
    let disposed = false;
    const publish = (snapshot: ResourceSnapshot) => {
      if (disposed || current === snapshot) return;
      current = snapshot;
      listener(snapshot);
    };
    const detach = () => {
      if (!attached) return;
      const { query, key, unsubscribe } = attached;
      attached = undefined;
      unsubscribe();
      if (!query.observed) {
        query.cancel();
        if (this.queries.get(key) === query) this.queries.delete(key);
      }
    };
    const attachAuthorized = (
      authorization: AuthorizedResource,
      key: string,
      refresh: boolean,
    ) => {
      const retained = retainedSnapshot(
        append,
        attached?.authorization,
        authorization,
        current,
      );
      detach();
      if (!retained.hasData) publish(idleResourceSnapshot);
      let query = this.queries.get(key);
      const first = !query;
      if (!query) {
        query = new ResourceQuery(
          this.reserve,
          this.limits.timeoutMs,
          this.limits.maxResponseBytes,
          retained,
        );
        this.queries.set(key, query);
      }
      attached = {
        key,
        query,
        unsubscribe: query.observe(publish),
        authorization,
      };
      if (attached?.query === query && (first || refresh))
        query.start(authorization, append);
      else publish(query.snapshot);
    };
    const reconcile = (refresh = false): void => {
      if (disposed || this.disposed || !request) {
        detach();
        publish(idleResourceSnapshot);
        return;
      }
      const authorization = this.decision(request);
      if (authorization.status !== 'authorized') {
        detach();
        publish(authorizationFailure(authorization));
        return;
      }
      const key = this.key(authorization);
      if (attached?.key === key && this.queries.get(key) === attached.query) {
        if (refresh) attached.query.start(authorization, append);
        return;
      }
      attachAuthorized(authorization, key, refresh);
    };
    return {
      get snapshot() {
        return current;
      },
      update: (next, options) => {
        if (disposed || this.disposed) return;
        try {
          append = options?.append === true;
          request = next && {
            source: next.source,
            params: resourceParams(next.params),
            interaction: next.interaction && resourceParams(next.interaction),
            origin: next.origin && { ...next.origin },
          };
        } catch {
          request = undefined;
          detach();
          publish(
            failedResourceSnapshot(
              'resource.invalidInputs',
              'Invalid resource inputs.',
            ),
          );
          return;
        }
        reconcile();
      },
      canRefresh: () =>
        attached !== undefined &&
        this.queries.get(attached.key) === attached.query &&
        !attached.query.snapshot.isFetching,
      refresh() {
        reconcile(true);
      },
      retry() {
        if (current.error) reconcile(true);
      },
      cancel() {
        if (!attached) return;
        const { query } = attached;
        if (query.shared) {
          detach();
          publish(idleResourceSnapshot);
        } else query.cancel();
      },
      dispose() {
        if (disposed) return;
        detach();
        current = idleResourceSnapshot;
        request = undefined;
        disposed = true;
      },
    };
  }

  /** Revoke all authorized queries when host identity or permissions change. */
  invalidate() {
    const queries = [...this.queries.values()];
    this.queries.clear();
    for (const query of queries) query.revoke();
  }

  dispose() {
    this.disposed = true;
    this.invalidate();
  }
}
