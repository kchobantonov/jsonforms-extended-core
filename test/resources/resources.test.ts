import { describe, expect, it, vi } from 'vite-plus/test';
import {
  ResourceSession,
  idleResourceSnapshot,
  type ResourceAuthorization,
  type ResourceParams,
} from '../../src/index.js';

function directory() {
  let decision: 'authorized' | 'idle' | 'denied' | 'invalid' = 'authorized';
  let partition = 'principal-a';
  let validated = true;
  const calls: {
    params: ResourceParams;
    signal: AbortSignal;
    resolve(value: unknown): void;
    reject(error: unknown): void;
  }[] = [];
  const authorize = vi.fn(
    (request: {
      source: string;
      params: ResourceParams;
    }): ResourceAuthorization => {
      if (decision !== 'authorized') return { status: decision };
      return {
        status: 'authorized',
        source: request.source,
        revision: '1',
        partition,
        params: request.params,
        validateResult: () => validated,
        load: (params, signal) =>
          new Promise((resolve, reject) =>
            calls.push({ params, signal, resolve, reject }),
          ),
      };
    },
  );
  return {
    calls,
    authorize,
    deny: () => {
      decision = 'denied';
    },
    idle: () => {
      decision = 'idle';
    },
    allow: () => {
      decision = 'authorized';
    },
    invalid: () => {
      decision = 'invalid';
    },
    changePrincipal: () => {
      partition = 'principal-b';
    },
    rejectResult: () => {
      validated = false;
    },
  };
}
const request = (params: ResourceParams = {}) => ({
  source: 'directory.users',
  params,
});
const tick = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe('authorized resource observations', () => {
  it('publishes all five fields and preserves successful null and refresh failure', async () => {
    const mock = directory();
    const session = new ResourceSession(mock.authorize);
    const changes = vi.fn();
    const binding = session.bind(changes);
    expect(binding.snapshot).toEqual(idleResourceSnapshot);
    binding.update(request());
    expect(binding.snapshot).toEqual({
      status: 'pending',
      hasData: false,
      isFetching: true,
      data: null,
      error: null,
    });
    await tick();
    mock.calls[0].resolve(null);
    await tick();
    expect(binding.snapshot).toEqual({
      status: 'success',
      hasData: true,
      isFetching: false,
      data: null,
      error: null,
    });
    binding.refresh();
    expect(binding.snapshot).toEqual({
      status: 'success',
      hasData: true,
      isFetching: true,
      data: null,
      error: null,
    });
    await tick();
    mock.calls[1].reject(new Error('private endpoint details'));
    await tick();
    expect(binding.snapshot).toEqual({
      status: 'success',
      hasData: true,
      isFetching: false,
      data: null,
      error: { code: 'resource.failed', message: 'Unable to load resource.' },
    });
    binding.retry();
    await tick();
    mock.calls[2].resolve([]);
    await tick();
    expect(binding.snapshot).toEqual({
      status: 'success',
      hasData: true,
      isFetching: false,
      data: [],
      error: null,
    });
    expect(Object.isFrozen(binding.snapshot.data)).toBe(true);
    binding.dispose();
    session.dispose();
  });

  it('ignores obsolete A after A to B to A, even when transport does not honor abort', async () => {
    const mock = directory();
    const session = new ResourceSession(mock.authorize);
    const binding = session.bind(vi.fn());
    binding.update(request({ query: 'A' }));
    await tick();
    binding.update(request({ query: 'B' }));
    await tick();
    binding.update(request({ query: 'A' }));
    await tick();
    expect(mock.calls).toHaveLength(3);
    expect(mock.calls.slice(0, 2).every((call) => call.signal.aborted)).toBe(
      true,
    );
    mock.calls[0].resolve(['obsolete A']);
    mock.calls[1].resolve(['obsolete B']);
    await tick();
    expect(binding.snapshot.status).toBe('pending');
    mock.calls[2].resolve(['new A']);
    await tick();
    expect(binding.snapshot.data).toEqual(['new A']);
    binding.dispose();
    session.dispose();
  });

  it('shares structurally equal authorized params without sharing disposal or cancellation', async () => {
    const mock = directory();
    const session = new ResourceSession(mock.authorize);
    const first = session.bind(vi.fn());
    const second = session.bind(vi.fn());
    first.update(request({ a: 1, b: { x: false, y: null } }));
    second.update(request({ b: { y: null, x: false }, a: 1 }));
    await tick();
    expect(mock.calls).toHaveLength(1);
    expect(mock.authorize).toHaveBeenCalledTimes(2);
    first.cancel();
    expect(first.snapshot).toEqual(idleResourceSnapshot);
    expect(mock.calls[0].signal.aborted).toBe(false);
    mock.calls[0].resolve([{ value: 'u1', label: 'Alex' }]);
    await tick();
    expect(second.snapshot.data).toEqual([{ value: 'u1', label: 'Alex' }]);
    first.update(request({ a: 1, b: { x: false, y: null } }));
    expect(first.snapshot.data).toEqual(second.snapshot.data);
    first.dispose();
    second.refresh();
    await tick();
    expect(mock.calls).toHaveLength(2);
    second.dispose();
    expect(mock.calls[1].signal.aborted).toBe(true);
    session.dispose();
  });

  it('reauthorizes before cache exposure and immediately revokes old data', async () => {
    const mock = directory();
    const session = new ResourceSession(mock.authorize);
    const first = session.bind(vi.fn());
    first.update(request());
    await tick();
    mock.calls[0].resolve(['authorized']);
    await tick();
    mock.deny();
    const denied = session.bind(vi.fn());
    denied.update(request());
    expect(denied.snapshot).toMatchObject({
      status: 'error',
      hasData: false,
      data: null,
      error: { code: 'resource.denied' },
    });
    expect(mock.calls).toHaveLength(1);
    first.refresh();
    expect(first.snapshot).toMatchObject({
      status: 'error',
      hasData: false,
      data: null,
    });
    mock.allow();
    first.update(request());
    await tick();
    mock.calls[1].resolve(['newly authorized']);
    await tick();
    first.refresh();
    await tick();
    session.invalidate();
    expect(first.snapshot).toMatchObject({
      status: 'error',
      hasData: false,
      data: null,
    });
    mock.calls[2].resolve(['stale']);
    await tick();
    expect(first.snapshot.data).toBeNull();
    mock.changePrincipal();
    first.update(request());
    await tick();
    expect(mock.calls).toHaveLength(4);
    expect(first.snapshot.status).toBe('pending');
    first.update(undefined);
    expect(first.snapshot).toEqual(idleResourceSnapshot);
    expect(mock.calls[3].signal.aborted).toBe(true);
    first.dispose();
    denied.dispose();
    session.dispose();
  });

  it('rejects invalid parameters before calling the authorized loader and keeps missing inputs idle', async () => {
    const mock = directory();
    const session = new ResourceSession(mock.authorize);
    const binding = session.bind(vi.fn());
    mock.idle();
    binding.update(request());
    expect(binding.snapshot).toEqual(idleResourceSnapshot);
    expect(binding.canRefresh?.()).toBe(false);
    mock.invalid();
    binding.update(request());
    expect(binding.snapshot.error?.code).toBe('resource.invalidInputs');
    mock.allow();
    binding.update({ source: ' ', params: {} });
    expect(binding.snapshot.error?.code).toBe('resource.invalidInputs');
    const getter = vi.fn(() => 'secret');
    const params = Object.defineProperty({}, 'key', {
      enumerable: true,
      get: getter,
    });
    binding.update(request(params));
    expect(getter).not.toHaveBeenCalled();
    expect(binding.snapshot.error?.code).toBe('resource.invalidInputs');
    expect(mock.calls).toHaveLength(0);
    binding.update(request({ query: 'valid' }));
    await tick();
    mock.rejectResult();
    mock.calls[0].resolve(['wrong']);
    await tick();
    expect(binding.snapshot.error?.code).toBe('resource.invalidResponse');
    binding.dispose();
    session.dispose();
  });

  it('limits responses and requests while allowing explicit cancel to restore settled state', async () => {
    const mock = directory();
    const session = new ResourceSession(mock.authorize, {
      maxConcurrent: 1,
      maxRequests: 3,
      maxResponseBytes: 16,
    });
    const first = session.bind(vi.fn());
    const second = session.bind(vi.fn());
    first.update(request({ query: 'a' }));
    second.update(request({ query: 'b' }));
    await tick();
    expect(second.snapshot.error?.code).toBe('resource.limit');
    mock.calls[0].resolve(['a']);
    await tick();
    first.refresh();
    await tick();
    first.cancel();
    expect(first.snapshot.data).toEqual(['a']);
    expect(mock.calls[1].signal.aborted).toBe(true);
    second.retry();
    await tick();
    mock.calls[2].resolve('a'.repeat(30));
    await tick();
    expect(second.snapshot.error?.code).toBe('resource.invalidResponse');
    second.retry();
    expect(second.snapshot.error?.code).toBe('resource.limit');
    first.dispose();
    second.dispose();
    session.dispose();
  });

  it('times out and ignores the late completion', async () => {
    vi.useFakeTimers();
    const mock = directory();
    const session = new ResourceSession(mock.authorize, { timeoutMs: 5 });
    const binding = session.bind(vi.fn());
    try {
      binding.update(request());
      await tick();
      vi.advanceTimersByTime(5);
      expect(binding.snapshot.error?.code).toBe('resource.timeout');
      mock.calls[0].resolve(['late']);
      await tick();
      expect(binding.snapshot.data).toBeNull();
    } finally {
      binding.dispose();
      session.dispose();
      vi.useRealTimers();
    }
  });
});
