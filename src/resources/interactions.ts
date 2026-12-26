import { resourceParams } from './json.js';
import type { ResourceBinding } from './session.js';
import type {
  ResourceJson,
  ResourceParams,
  ResourceRequest,
  ResourceSnapshot,
} from './types.js';

export type ResourceNavigation =
  | 'loadMore'
  | 'first'
  | 'previous'
  | 'next'
  | 'last';

export interface ResourceInteractionPolicy {
  /** Only these fields may be patched by authored interaction events. */
  readonly inputs?: Readonly<Record<string, (value: ResourceJson) => boolean>>;
  readonly debounceMs?: number;
  readonly initialNavigation?: ResourceParams;
  /** Pure provider plan. Undefined means the direction is unavailable. */
  readonly navigate?: (
    command: ResourceNavigation,
    current: {
      inputs: ResourceParams;
      navigation: ResourceParams;
      snapshot: ResourceSnapshot;
    },
  ) => ResourceParams | undefined;
}

const empty: ResourceParams = Object.freeze({});
const identity = (request: ResourceRequest | undefined) =>
  request &&
  JSON.stringify([
    request.source,
    resourceParams(request.params),
    request.origin?.alias,
  ]);

/** Each owner has independent interaction state, while the session authorizes and pools queries. */
export class ResourceInteractions {
  private request?: ResourceRequest;
  private policy?: ResourceInteractionPolicy;
  private declaration?: string;
  private inputs = empty;
  private navigation = empty;
  private timer?: ReturnType<typeof setTimeout>;
  private disposed = false;
  private append = false;

  constructor(private readonly binding: ResourceBinding) {}

  get snapshot() {
    return this.binding.snapshot;
  }

  private stopTimer() {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }

  private merged(
    inputs: ResourceParams,
    navigation: ResourceParams,
  ): ResourceParams {
    const declared = this.request?.params ?? empty;
    if (
      [...Object.keys(inputs), ...Object.keys(navigation)].some((key) =>
        Object.hasOwn(declared, key),
      ) ||
      Object.keys(inputs).some((key) => Object.hasOwn(navigation, key))
    )
      throw new Error('Interaction cannot override protected parameters.');
    return resourceParams({ ...inputs, ...navigation });
  }

  private publish(append = this.append) {
    this.append = append;
    const request = this.request;
    this.binding.update(
      request && {
        ...request,
        interaction: this.policy
          ? this.merged(this.inputs, this.navigation)
          : undefined,
      },
      { append },
    );
  }

  update(
    request: ResourceRequest | undefined,
    policy?: ResourceInteractionPolicy,
  ) {
    if (this.disposed) return;
    try {
      const next = identity(request);
      const changed = next !== this.declaration || !!policy !== !!this.policy;
      this.request = request;
      this.policy = policy;
      if (changed) {
        this.stopTimer();
        this.append = false;
        this.inputs = empty;
        this.navigation = resourceParams(policy?.initialNavigation ?? empty);
        this.declaration = next;
      }
      if (this.timer === undefined) this.publish();
    } catch {
      this.stopTimer();
      this.binding.update(undefined);
    }
  }

  private preparePatch(
    patch: unknown,
  ): { inputs: ResourceParams; navigation: ResourceParams } | undefined {
    if (this.disposed || !this.request || !this.policy?.inputs)
      return undefined;
    try {
      const values = resourceParams(patch);
      const entries = Object.entries(values);
      if (
        !entries.length ||
        entries.some(
          ([key, value]) =>
            !Object.hasOwn(this.policy!.inputs!, key) ||
            !this.policy!.inputs![key](value),
        )
      )
        return undefined;
      const inputs = resourceParams({ ...this.inputs, ...values });
      const navigation = resourceParams(this.policy.initialNavigation ?? empty);
      this.merged(inputs, navigation);
      return { inputs, navigation };
    } catch {
      return undefined;
    }
  }

  canSetParams(patch: unknown): boolean {
    return this.preparePatch(patch) !== undefined;
  }

  setParams(patch: unknown): boolean {
    const prepared = this.preparePatch(patch);
    if (!prepared) return false;
    if (JSON.stringify(prepared.inputs) === JSON.stringify(this.inputs))
      return true;
    this.append = false;
    this.inputs = prepared.inputs;
    this.navigation = prepared.navigation;
    this.stopTimer();
    const delay = Math.min(30_000, Math.max(0, this.policy?.debounceMs ?? 0));
    // Cancel obsolete work immediately, including during the debounce interval.
    this.binding.update(undefined);
    if (delay)
      this.timer = setTimeout(() => {
        this.timer = undefined;
        this.publish();
      }, delay);
    else this.publish();
    return true;
  }

  private navigationPlan(
    command: ResourceNavigation,
  ): ResourceParams | undefined {
    if (
      this.disposed ||
      !this.request ||
      !this.policy?.navigate ||
      this.timer !== undefined ||
      this.snapshot.isFetching ||
      !this.snapshot.hasData ||
      (command === 'loadMore' && this.snapshot.hasMore !== true)
    )
      return undefined;
    try {
      const planned = this.policy.navigate(command, {
        inputs: this.inputs,
        navigation: this.navigation,
        snapshot: this.snapshot,
      });
      if (!planned) return undefined;
      const next = resourceParams(planned);
      this.merged(this.inputs, next);
      return JSON.stringify(next) === JSON.stringify(this.navigation)
        ? undefined
        : next;
    } catch {
      return undefined;
    }
  }

  canNavigate(command: ResourceNavigation): boolean {
    return this.navigationPlan(command) !== undefined;
  }

  navigate(command: ResourceNavigation): boolean {
    const next = this.navigationPlan(command);
    if (!next) return false;
    this.navigation = next;
    this.publish(command === 'loadMore');
    return true;
  }

  /** An idle view can still own a cancelled, authorized first read. */
  canRefresh(): boolean {
    if (this.disposed || !this.request || this.timer !== undefined)
      return false;
    return (
      !this.snapshot.isFetching &&
      (this.binding.canRefresh?.() ?? this.snapshot.status !== 'idle')
    );
  }

  refresh() {
    if (!this.disposed && this.timer === undefined) this.binding.refresh();
  }
  retry() {
    if (!this.disposed && this.timer === undefined) this.binding.retry();
  }
  dispose() {
    this.disposed = true;
    this.stopTimer();
    this.binding.dispose();
  }
}
