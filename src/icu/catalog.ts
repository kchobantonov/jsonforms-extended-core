import { localeCandidates, lookupMessage } from '../localization/index.js';
import {
  compileIcuMessage,
  ICU_PROFILE,
  IcuMessageError,
  type IcuArgumentContract,
  type IcuFailure,
} from './message.js';

/** Source priority is supplied by the host, outside the UI schema. */
export interface ProfiledCatalog {
  locale: string;
  profile?: string;
  messages: unknown;
}
export interface ProfiledMessage {
  text: string;
  locale: string;
  source: number;
  /** True only for final ICU output; never interpolate or parse it again. */
  formatted: boolean;
}
export interface IcuLookupDiagnostic {
  key: string;
  locale: string;
  reason: IcuFailure | 'unknown-profile';
}

function* candidates(
  sources: readonly (readonly ProfiledCatalog[])[],
  locales: string[],
  key: string,
) {
  for (const locale of locales) {
    for (const [source, catalogs] of sources.entries()) {
      for (const catalog of catalogs) {
        if (catalog.locale.replaceAll('_', '-').toLowerCase() !== locale)
          continue;
        const pattern = lookupMessage(catalog.messages, key);
        if (pattern !== undefined)
          yield { pattern, locale, source, profile: catalog.profile };
      }
    }
  }
}

/** Lookup locale before source; failed entries leave later candidates eligible. */
export function createProfiledCatalogLookup(
  sources: readonly (readonly ProfiledCatalog[])[],
  ondiagnostic?: (diagnostic: IcuLookupDiagnostic) => void,
) {
  const cache = new Map<string, ReturnType<typeof compileIcuMessage>>();
  const reported = new Set<string>();
  function report(
    key: string,
    locale: string,
    reason: IcuLookupDiagnostic['reason'],
  ) {
    const identity = JSON.stringify([key, locale, reason]);
    if (reported.has(identity)) return;
    if (reported.size < 1024) reported.add(identity);
    ondiagnostic?.({ key, locale, reason });
  }
  function format(
    pattern: string,
    args: object,
    locale: string,
    requested: string,
    contract?: IcuArgumentContract,
  ) {
    // Contract-bound compilations are validated independently. The ordinary cache is bounded.
    if (contract)
      return compileIcuMessage(pattern, contract).format(
        args,
        locale,
        requested,
      );
    let compiled = cache.get(pattern);
    if (!compiled) {
      compiled = compileIcuMessage(pattern);
      if (cache.size >= 128) cache.delete(cache.keys().next().value!);
      cache.set(pattern, compiled);
    }
    return compiled.format(args, locale, requested);
  }
  return (
    key: string,
    requested: string,
    args: object,
    fallback = 'en',
    contract?: IcuArgumentContract,
  ): ProfiledMessage | undefined => {
    for (const { pattern, locale, source, profile } of candidates(
      sources,
      localeCandidates(requested, fallback),
      key,
    )) {
      if (!profile) return { text: pattern, locale, source, formatted: false };
      if (profile !== ICU_PROFILE) {
        report(key, locale, 'unknown-profile');
        continue;
      }
      try {
        return {
          text: format(pattern, args, locale, requested, contract),
          locale,
          source,
          formatted: true,
        };
      } catch (error) {
        report(
          key,
          locale,
          error instanceof IcuMessageError ? error.code : 'invalid-pattern',
        );
      }
    }
    return undefined;
  };
}
