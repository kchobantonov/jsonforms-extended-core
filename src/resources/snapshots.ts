import type { ResourceError, ResourceJson, ResourceSnapshot } from './types.js';

export const idleResourceSnapshot: ResourceSnapshot = Object.freeze({
  status: 'idle',
  data: null,
  hasData: false,
  isFetching: false,
  error: null,
});

export function resourceFailure(
  error: ResourceError,
  previous = idleResourceSnapshot,
): ResourceSnapshot {
  const safeError = Object.freeze({ ...error });
  return Object.freeze(
    previous.hasData
      ? {
          ...previous,
          status: 'success',
          isFetching: false,
          error: safeError,
          ...(previous.isLoadingMore !== undefined
            ? { isLoadingMore: false }
            : {}),
        }
      : {
          status: 'error',
          data: null,
          hasData: false,
          isFetching: false,
          error: safeError,
        },
  );
}

export function failedResourceSnapshot(
  code: string,
  message: string,
  previous = idleResourceSnapshot,
): ResourceSnapshot {
  return resourceFailure({ code, message }, previous);
}

export function fetchingResourceSnapshot(
  previous: ResourceSnapshot,
  append = false,
): ResourceSnapshot {
  return Object.freeze(
    previous.hasData
      ? {
          ...previous,
          status: 'success',
          isFetching: true,
          error: null,
          ...(append ? { isLoadingMore: true } : {}),
        }
      : {
          status: 'pending',
          data: null,
          hasData: false,
          isFetching: true,
          error: null,
        },
  );
}

export function successfulResourceSnapshot(
  data: ResourceJson,
  metadata?: Pick<ResourceSnapshot, 'hasMore' | 'isLoadingMore' | 'total'>,
): ResourceSnapshot {
  return Object.freeze({
    status: 'success',
    data,
    hasData: true,
    isFetching: false,
    error: null,
    ...metadata,
  });
}
