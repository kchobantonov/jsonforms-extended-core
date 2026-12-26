import { resourceJson } from './json.js';
import {
  failedResourceSnapshot,
  fetchingResourceSnapshot,
  idleResourceSnapshot,
  resourceFailure,
  successfulResourceSnapshot,
} from './snapshots.js';
import type {
  AuthorizedResource,
  ResourceListener,
  ResourceError,
  ResourceSnapshot,
  ResourceJson,
} from './types.js';

interface InFlight {
  controller: AbortController;
  timer: ReturnType<typeof setTimeout>;
  release: () => void;
}

// Browser fetch and Node transports use different error classes, sometimes
// from another realm. Do not infer cancellation from a message or response JSON.
function isTransportAbort(failure: unknown): boolean {
  try {
    const type = Object.prototype.toString.call(failure);
    return (
      (type === '[object DOMException]' || type === '[object Error]') &&
      (failure as Error).name === 'AbortError'
    );
  } catch {
    return false;
  }
}

/** One authorized query observed by one or more logical bindings. */
export class ResourceQuery {
  private readonly observers = new Set<ResourceListener>();
  private settled: ResourceSnapshot;
  private current: ResourceSnapshot;
  private pending?: InFlight;
  private invalidated = false;

  constructor(
    private readonly reserve: () => (() => void) | undefined,
    private readonly timeoutMs: number,
    private readonly maxResponseBytes: number,
    initial = idleResourceSnapshot,
  ) {
    this.settled = initial;
    this.current = initial;
  }

  get snapshot(): ResourceSnapshot {
    return this.current;
  }
  get observed(): boolean {
    return this.observers.size > 0;
  }
  get shared(): boolean {
    return this.observers.size > 1;
  }

  observe(listener: ResourceListener): () => void {
    this.observers.add(listener);
    return () => {
      this.observers.delete(listener);
    };
  }

  private publish(snapshot: ResourceSnapshot) {
    this.current = snapshot;
    // Snapshot subscriptions so reentrant attachments cannot observe this publication twice.
    for (const listener of Array.from(this.observers)) listener(snapshot);
  }

  private finish(pending: InFlight): boolean {
    if (this.pending !== pending) return false;
    this.pending = undefined;
    clearTimeout(pending.timer);
    pending.release();
    return true;
  }

  private fail(pending: InFlight, code: string, message: string) {
    if (!this.finish(pending)) return;
    this.settled = failedResourceSnapshot(code, message, this.settled);
    this.publish(this.settled);
  }

  private providerFailure(
    pending: InFlight,
    failure: unknown,
    sanitize?: (error: unknown) => ResourceError,
  ) {
    if (this.pending !== pending) return;
    let error: ResourceError = {
      code: 'resource.failed',
      message: 'Unable to load resource.',
    };
    try {
      const candidate = sanitize?.(failure);
      if (
        candidate &&
        typeof candidate.message === 'string' &&
        candidate.message.length <= 256 &&
        (candidate.code === undefined ||
          (typeof candidate.code === 'string' && candidate.code.length <= 64))
      ) {
        error =
          candidate.code === undefined
            ? { message: candidate.message }
            : { message: candidate.message, code: candidate.code };
      }
    } catch {
      /* Keep the generic public failure. */
    }
    if (!this.finish(pending)) return;
    this.settled = resourceFailure(error, this.settled);
    this.publish(this.settled);
  }

  start(authorization: AuthorizedResource, append = false) {
    if (this.pending || this.invalidated) return;
    const release = this.reserve();
    if (!release) {
      this.settled = failedResourceSnapshot(
        'resource.limit',
        'Resource request limit reached.',
        this.settled,
      );
      this.publish(this.settled);
      return;
    }
    const controller = new AbortController();
    const pending: InFlight = {
      controller,
      release,
      timer: setTimeout(() => {
        controller.abort();
        this.fail(pending, 'resource.timeout', 'Resource request timed out.');
      }, this.timeoutMs),
    };
    this.pending = pending;
    this.publish(fetchingResourceSnapshot(this.settled, append));
    void Promise.resolve().then(async () => {
      if (this.pending !== pending) return;
      let raw: unknown;
      try {
        raw = await authorization.load(authorization.params, controller.signal);
      } catch (failure) {
        if (this.pending !== pending) return;
        if (isTransportAbort(failure)) this.restore(pending, false);
        else
          this.providerFailure(pending, failure, authorization.sanitizeError);
        return;
      }
      if (this.pending !== pending) return;
      try {
        const result = resourceJson(raw);
        const parsed = parseResourceResult(result, authorization.resultMode);
        if (
          new TextEncoder().encode(JSON.stringify(result)).length >
            this.maxResponseBytes ||
          !parsed ||
          !authorization.validateResult(parsed.data)
        ) {
          this.fail(
            pending,
            'resource.invalidResponse',
            'Invalid resource response.',
          );
          return;
        }
        if (!this.finish(pending)) return;
        this.settled = successfulResourceSnapshot(parsed.data, parsed.metadata);
        this.publish(this.settled);
      } catch (failure) {
        this.providerFailure(pending, failure, authorization.sanitizeError);
      }
    });
  }

  private restore(pending: InFlight, abortTransport: boolean) {
    if (!this.finish(pending)) return;
    if (abortTransport) pending.controller.abort();
    this.publish(this.settled);
  }

  cancel() {
    if (this.pending) this.restore(this.pending, true);
  }

  revoke() {
    this.invalidated = true;
    const pending = this.pending;
    if (pending && this.finish(pending)) pending.controller.abort();
    this.settled = failedResourceSnapshot(
      'resource.denied',
      'Resource access denied.',
    );
    this.publish(this.settled);
  }
}

function parseResourceResult(
  result: ResourceJson,
  mode: AuthorizedResource['resultMode'],
):
  | {
      data: ResourceJson;
      metadata?: Pick<ResourceSnapshot, 'hasMore' | 'isLoadingMore' | 'total'>;
    }
  | undefined {
  if (!mode) return { data: result };
  if (!result || typeof result !== 'object' || Array.isArray(result))
    return undefined;
  const record = result as Record<string, ResourceJson>;
  if (
    !Object.hasOwn(record, 'data') ||
    Object.keys(record).some(
      (key) => !['data', 'hasMore', 'total'].includes(key),
    )
  )
    return undefined;
  if (record.hasMore !== undefined && typeof record.hasMore !== 'boolean')
    return undefined;
  if (
    record.total !== undefined &&
    record.total !== null &&
    (typeof record.total !== 'number' ||
      !Number.isSafeInteger(record.total) ||
      record.total < 0)
  )
    return undefined;
  return {
    data: record.data,
    metadata: {
      ...(record.hasMore !== undefined
        ? { hasMore: record.hasMore as boolean }
        : {}),
      ...(record.total !== undefined
        ? { total: record.total as number | null }
        : {}),
      ...(mode === 'accumulate' ? { isLoadingMore: false } : {}),
    },
  };
}
