import isEqual from 'lodash/isEqual.js';

interface BranchError {
  instancePath: string;
  keyword: string;
  message?: string;
  params: unknown;
}

/** Retain distinct constraints and targets across root and branch validation. */
export function mergeBranchErrors<Error extends BranchError>(
  documentErrors: readonly Error[],
  branchErrors: readonly Error[],
): Error[] {
  const buckets = new Map<string, Error[]>();
  return [...documentErrors, ...branchErrors].filter((error) => {
    const key = JSON.stringify([
      error.instancePath,
      error.keyword,
      error.message,
    ]);
    const bucket = buckets.get(key) ?? [];
    if (bucket.some((previous) => isEqual(previous.params, error.params)))
      return false;
    bucket.push(error);
    buckets.set(key, bucket);
    return true;
  });
}
