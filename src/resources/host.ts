import type {
  ResourceInteractionPolicy,
  ResourceNavigation,
} from './interactions.js';
import type {
  AuthorizeResource,
  ResourceLimits,
  ResourceRequest,
  ResourceSnapshot,
  ResourceTarget,
} from './types.js';

export interface RendererResourceHost<Element> {
  authorize: AuthorizeResource;
  /** Change on revocation or when result-affecting host authorization changes. */
  authorizationRevision?: string | number;
  limits?: ResourceLimits;
  protectedAliases?: readonly string[];
  /** Trusted host observation. Snapshots contain no transport handles. */
  observe?: (
    owner: { alias: string; path: string },
    snapshot: ResourceSnapshot,
  ) => void;
  /** Policy supplied by the host. */
  interactionPolicy?: (
    request: ResourceRequest,
  ) => ResourceInteractionPolicy | undefined;
  allowCommand?: (command: {
    alias: string;
    name: 'refresh' | 'retry' | 'setParams' | ResourceNavigation;
    ownerPath: string;
    originPath: string;
  }) => boolean;
  rendererTargets: (renderer: unknown) => readonly ResourceTarget[];
  allowTargets: (
    renderer: unknown,
    element: Element,
    path: string,
  ) => readonly ResourceTarget[];
}

export function resourcesEnabled(config: unknown): boolean {
  const extended = (
    config as
      | {
          jsonformsExtended?: {
            resources?: { enabled?: unknown };
            dynamic?: { enabled?: unknown };
          };
        }
      | undefined
  )?.jsonformsExtended;
  return (
    extended?.resources?.enabled === true && extended.dynamic?.enabled === true
  );
}
