import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import {
  ResourceInteractions,
  ResourceSession,
  type ResourceInteractionPolicy,
  type ResourceRequest,
  type ResourceSnapshot,
  type ResourceJson,
} from '../../src/index.js';

function harness(mode: 'accumulate' | 'replace' = 'accumulate') {
  const calls: {
    params: unknown;
    signal: AbortSignal;
    resolve: (value: unknown) => void;
    reject: (value: unknown) => void;
  }[] = [];
  let allowed = true;
  const session = new ResourceSession((request) =>
    allowed
      ? {
          status: 'authorized',
          source: request.source,
          revision: '1',
          partition: 'review',
          params: { ...request.params, ...request.interaction },
          resultMode: mode,
          load: (params, signal) =>
            new Promise((resolve, reject) =>
              calls.push({ params, signal, resolve, reject }),
            ),
          validateResult: (data: ResourceJson) => Array.isArray(data),
        }
      : { status: 'denied' },
  );
  const observations: ResourceSnapshot[] = [];
  const binding = session.bind((snapshot) => observations.push(snapshot));
  const controller = new ResourceInteractions(binding);
  const request: ResourceRequest = {
    source: 'directory',
    params: { team: 'art' },
  };
  const policy: ResourceInteractionPolicy = {
    inputs: { query: (value) => typeof value === 'string', team: () => true },
    debounceMs: 50,
    initialNavigation: { page: 1 },
    navigate: (command, { navigation, snapshot }) => {
      const page = Number(navigation.page);
      if (command === 'loadMore' || command === 'next')
        return snapshot.hasMore ? { page: page + 1 } : undefined;
      if (command === 'previous' && page > 1) return { page: page - 1 };
      if (command === 'first') return { page: 1 };
      if (command === 'last' && snapshot.total != null)
        return { page: snapshot.total };
      return undefined;
    },
  };
  return {
    calls,
    controller,
    request,
    policy,
    observations,
    revoke: () => {
      allowed = false;
      session.invalidate();
    },
    dispose: () => session.dispose(),
  };
}
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

afterEach(() => vi.useRealTimers());

describe('resource interaction owner', () => {
  it('offers refresh only for a settled, still attached authorization', async () => {
    const h = harness();
    expect(h.controller.canRefresh()).toBe(false);
    h.controller.update(h.request, h.policy);
    await settle();
    expect(h.controller.canRefresh()).toBe(false);
    h.calls[0].reject(AbortSignal.abort().reason);
    await settle();
    expect(h.controller.canRefresh()).toBe(true);
    h.revoke();
    expect(h.controller.canRefresh()).toBe(false);
    h.controller.update(h.request, h.policy);
    expect(h.controller.canRefresh()).toBe(false);
    h.dispose();
  });

  it('rejects protected and undeclared inputs, debounces and discards the obsolete response', async () => {
    vi.useFakeTimers();
    const h = harness();
    h.controller.update(h.request, h.policy);
    await settle();
    expect(h.calls).toHaveLength(1);
    expect(h.controller.setParams({ team: 'other' })).toBe(false);
    expect(h.controller.setParams({ cursor: 'forged' })).toBe(false);
    expect(h.controller.setParams({ query: 42 })).toBe(false);
    expect(h.controller.setParams({ query: 'A' })).toBe(true);
    expect(h.calls[0].signal.aborted).toBe(true);
    h.calls[0].resolve({ data: ['obsolete'], hasMore: true });
    await settle();
    expect(h.controller.snapshot.hasData).toBe(false);
    expect(h.controller.setParams({ query: 'Alex' })).toBe(true);
    await vi.advanceTimersByTimeAsync(49);
    expect(h.controller.canRefresh()).toBe(false);
    expect(h.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.calls).toHaveLength(2);
    expect(h.calls[1].params).toEqual({ team: 'art', page: 1, query: 'Alex' });
    h.calls[1].resolve({ data: ['Alex'], hasMore: false, total: 1 });
    await settle();
    expect(h.controller.snapshot).toMatchObject({
      data: ['Alex'],
      hasMore: false,
      total: 1,
    });
    expect(h.controller.canNavigate('loadMore')).toBe(false);
    expect(h.controller.canRefresh()).toBe(true);
    h.controller.dispose();
    expect(h.controller.canRefresh()).toBe(false);
    h.dispose();
  });

  it('retains current authorized data during an append and publishes one accumulated result', async () => {
    const h = harness();
    h.controller.update(h.request, h.policy);
    await settle();
    h.calls[0].resolve({ data: ['Alex'], hasMore: true, total: null });
    await settle();
    expect(h.controller.navigate('loadMore')).toBe(true);
    expect(h.controller.navigate('loadMore')).toBe(false);
    await settle();
    expect(h.controller.snapshot).toMatchObject({
      data: ['Alex'],
      isFetching: true,
      isLoadingMore: true,
    });
    expect(h.calls).toHaveLength(2);
    h.calls[1].resolve({ data: ['Alex', 'Bea'], hasMore: false, total: 2 });
    await settle();
    expect(h.controller.snapshot).toEqual({
      status: 'success',
      data: ['Alex', 'Bea'],
      hasData: true,
      isFetching: false,
      isLoadingMore: false,
      error: null,
      hasMore: false,
      total: 2,
    });
    expect(h.controller.navigate('loadMore')).toBe(false);
    h.dispose();
  });

  it('replaces numbered pages, preserves unknown totals and prevents revoked publication', async () => {
    const h = harness('replace');
    h.controller.update(h.request, h.policy);
    await settle();
    h.calls[0].resolve({ data: ['Alex'], hasMore: true, total: null });
    await settle();
    expect(h.controller.canNavigate('last')).toBe(false);
    expect(h.controller.canNavigate('previous')).toBe(false);
    expect(h.controller.navigate('next')).toBe(true);
    expect(h.controller.snapshot.hasData).toBe(false);
    await settle();
    h.revoke();
    expect(h.calls[1].signal.aborted).toBe(true);
    h.calls[1].resolve({ data: ['Bea'], hasMore: false, total: 2 });
    await settle();
    expect(h.controller.snapshot).toMatchObject({
      status: 'error',
      hasData: false,
      error: { code: 'resource.denied' },
    });
    h.dispose();
  });

  it('restores the last page only for an aborted refresh and reports malformed replacement results', async () => {
    const h = harness('replace');
    h.controller.update(h.request, h.policy);
    await settle();
    h.calls[0].resolve({ data: ['Alex'] });
    await settle();
    const page = h.controller.snapshot;
    expect(page.data).toEqual(['Alex']);
    h.controller.refresh();
    await settle();
    h.calls[1].reject(AbortSignal.abort().reason);
    await settle();
    expect(h.controller.snapshot).toEqual(page);
    for (const invalid of [
      null,
      { data: [], name: 'AbortError' },
      { data: [], hasMore: 'no' },
    ]) {
      h.controller.refresh();
      await settle();
      h.calls.at(-1)!.resolve(invalid);
      await settle();
      expect(h.controller.snapshot).toMatchObject({
        data: ['Alex'],
        isFetching: false,
        error: { code: 'resource.invalidResponse' },
      });
    }
    h.dispose();
  });

  it('resets interaction state on declarative input changes and rejects malformed page metadata', async () => {
    vi.useFakeTimers();
    const h = harness();
    h.controller.update(h.request, h.policy);
    await settle();
    h.controller.setParams({ query: 'A' });
    h.controller.update(
      { ...h.request, params: { team: 'science' } },
      h.policy,
    );
    await settle();
    expect(h.calls[1].params).toEqual({ team: 'science', page: 1 });
    await vi.advanceTimersByTimeAsync(50);
    expect(h.calls).toHaveLength(2);
    h.calls[1].resolve({ data: ['Alex'], total: -1 });
    await settle();
    expect(h.controller.snapshot).toMatchObject({
      status: 'error',
      error: { code: 'resource.invalidResponse' },
    });
    h.controller.dispose();
    expect(h.controller.setParams({ query: 'B' })).toBe(false);
    h.dispose();
  });
});

it('rejects direct session interaction overrides even when the adapter bypasses the interaction controller', () => {
  const authorize = vi.fn(() => ({ status: 'denied' as const }));
  const session = new ResourceSession(authorize);
  const binding = session.bind(() => {});
  binding.update({
    source: 'directory',
    params: { team: 'research' },
    interaction: { team: 'design' },
  });
  expect(authorize).not.toHaveBeenCalled();
  expect(binding.snapshot.error?.code).toBe('resource.invalidInputs');
  session.dispose();
});
