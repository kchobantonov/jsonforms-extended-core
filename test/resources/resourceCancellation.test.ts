import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vite-plus/test';
import { ResourceSession, ResourceInteractions } from '../../src/index.js';

type Phase = 'initial' | 'refresh' | 'retry';
type Command = 'refresh' | 'retry';
const { id, input, expected } = JSON.parse(
  readFileSync(
    new URL('../fixtures/resource-active-cancellation.json', import.meta.url),
    'utf8',
  ),
) as {
  id: string;
  input: {
    uischema: { $resources: { users: { source: string } } };
    providerResult: unknown[];
    privateFailureDetail: string;
    cases: {
      id: Phase;
      firstRead: 'hold' | 'succeed' | 'fail';
      commandToCancel?: Command;
      commandAfterCancellation: Command;
    }[];
  };
  expected: {
    afterCancellation: Record<Phase, object>;
    retryErrorEqualsPriorSanitizedError: boolean;
    privateFailureDetailExposed: boolean;
    commandAfterCancellationOperable: boolean;
    totalReadsAfterRecovery: Record<Phase, number>;
    afterRecovery: object;
  };
};
const request = { source: input.uischema.$resources.users.source, params: {} };
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

function observe(validateResult: (value: unknown) => boolean = Array.isArray) {
  const reads: {
    resolve: (data: unknown) => void;
    reject: (reason: unknown) => void;
  }[] = [];
  const sanitizeError = vi.fn(() => ({ message: 'Unavailable' }));
  const session = new ResourceSession(
    ({ source, params }) => ({
      status: 'authorized',
      source,
      params,
      revision: '1',
      partition: 'current',
      sanitizeError,
      validateResult,
      load: () =>
        new Promise((resolve, reject) => reads.push({ resolve, reject })),
    }),
    { maxConcurrent: 1 },
  );
  const binding = new ResourceInteractions(session.bind(vi.fn()));
  binding.update(request);
  return { reads, binding, session, sanitizeError };
}

describe(id, () => {
  it.each(input.cases)(
    'restores the $id snapshot and admits one fresh read',
    async (entry) => {
      const { reads, binding, session, sanitizeError } = observe();
      try {
        await settle();
        if (entry.firstRead === 'succeed')
          reads[0].resolve(input.providerResult);
        if (entry.firstRead === 'fail')
          reads[0].reject(new Error(input.privateFailureDetail));
        await settle();
        const prior = binding.snapshot;
        if (entry.firstRead === 'fail')
          expect(prior.error).toEqual({ message: 'Unavailable' });
        if (entry.commandToCancel) binding[entry.commandToCancel]();
        await settle();
        expect(binding.snapshot.isFetching).toBe(true);
        const provider = new AbortController();
        provider.abort();
        reads.at(-1)!.reject(provider.signal.reason);
        await settle();
        expect(binding.snapshot).toMatchObject(
          expected.afterCancellation[entry.id],
        );
        expect(
          JSON.stringify(binding.snapshot).includes(input.privateFailureDetail),
        ).toBe(expected.privateFailureDetailExposed);
        if (entry.id === 'retry')
          expect(binding.snapshot.error === prior.error).toBe(
            expected.retryErrorEqualsPriorSanitizedError,
          );
        expect(sanitizeError).toHaveBeenCalledTimes(
          entry.firstRead === 'fail' ? 1 : 0,
        );
        expect(binding.canRefresh()).toBe(
          expected.commandAfterCancellationOperable,
        );
        binding[entry.commandAfterCancellation]();
        await settle();
        expect(binding.snapshot.isFetching).toBe(
          expected.commandAfterCancellationOperable,
        );
        expect(reads).toHaveLength(expected.totalReadsAfterRecovery[entry.id]);
        reads.at(-1)!.resolve(input.providerResult);
        await settle();
        expect(binding.snapshot).toEqual(expected.afterRecovery);
      } finally {
        session.dispose();
      }
    },
  );

  it('recognizes a Node transport abort without treating an error message as cancellation', async () => {
    const { reads, binding, session, sanitizeError } = observe();
    await settle();
    const aborted = await delay(1, undefined, {
      signal: AbortSignal.abort(),
    }).catch((error) => error);
    reads[0].reject(aborted);
    await settle();
    expect(binding.snapshot.status).toBe('idle');
    binding.refresh();
    await settle();
    const failure = new Error('Cancelled');
    reads[1].reject(failure);
    await settle();
    expect(sanitizeError).toHaveBeenCalledWith(failure);
    expect(binding.snapshot.status).toBe('error');
    session.dispose();
  });

  it.each([
    { name: 'AbortError' },
    new DOMException('Expired', 'TimeoutError'),
    Object.defineProperty(new Error(), 'name', {
      get() {
        throw new Error('invalid error name');
      },
    }),
  ])(
    'sanitizes non-platform failures without trusting name fields %#',
    async (failure) => {
      const { reads, binding, session, sanitizeError } = observe();
      await settle();
      reads[0].reject(failure);
      await settle();
      expect(binding.snapshot.status).toBe('error');
      expect(sanitizeError).toHaveBeenCalledTimes(1);
      session.dispose();
    },
  );

  it('ignores retired aborts and reports exceptions from result validation', async () => {
    const { reads, binding, session, sanitizeError } = observe(() => {
      throw AbortSignal.abort().reason;
    });
    await settle();
    binding.update({ ...request, params: { query: 'new' } });
    await settle();
    reads[0].reject(AbortSignal.abort().reason);
    await settle();
    expect(binding.snapshot.isFetching).toBe(true);
    reads[1].resolve(input.providerResult);
    await settle();
    expect(binding.snapshot.status).toBe('error');
    expect(sanitizeError).toHaveBeenCalledTimes(1);
    session.dispose();
  });
});
