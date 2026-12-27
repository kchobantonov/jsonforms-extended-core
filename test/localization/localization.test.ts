import { describe, expect, it } from 'vite-plus/test';
import {
  localeCandidates,
  lookupLocalizedMessage,
  lookupMessage,
} from '../../src/index.js';

describe('locale lookup', () => {
  it('truncates scripts, regions and extension subtags in lookup order', () => {
    expect(localeCandidates('zh-Hant-TW-u-nu-latn', 'en-GB')).toEqual([
      'zh-hant-tw-u-nu-latn',
      'zh-hant-tw-u-nu',
      'zh-hant-tw',
      'zh-hant',
      'zh',
      'en-gb',
      'en',
    ]);
    expect(localeCandidates('EN-us')).toEqual(['en-us', 'en']);
    expect(localeCandidates(undefined)).toEqual(['en']);
    expect(localeCandidates('bad--tag')).toEqual(['en']);
  });
  it('uses locale before source for every renderer-owned key', () => {
    const form = {
      FR: { clear: 'Effacer', save: 'Enregistrer' },
      en: { remove: 'Remove override' },
    };
    const renderer = {
      'fr-CA': { clear: 'Vider' },
      fr: { remove: 'Supprimer' },
      en: { save: 'Save' },
    };
    expect(lookupLocalizedMessage('clear', 'fr-ca', [form, renderer])).toEqual({
      text: 'Vider',
      locale: 'fr-ca',
      source: 1,
    });
    expect(lookupLocalizedMessage('save', 'fr-ca', [form, renderer])).toEqual({
      text: 'Enregistrer',
      locale: 'fr',
      source: 0,
    });
    expect(lookupLocalizedMessage('remove', 'fr-ca', [form, renderer])).toEqual(
      { text: 'Supprimer', locale: 'fr', source: 1 },
    );
    expect(lookupLocalizedMessage('clear', 'fr-ca', [form])).toEqual({
      text: 'Effacer',
      locale: 'fr',
      source: 0,
    });
  });
  it('preserves intentional empty messages, exact keys and explicit fallback', () => {
    const form = {
      'de-DE': { 'error.required': '', error: { required: 'nested' } },
      en: { 'error.required': 'Required' },
    };
    expect(
      lookupLocalizedMessage('error.required', 'it', [form], 'de-DE')?.text,
    ).toBe('');
    expect(
      lookupLocalizedMessage('Error.required', 'it', [form], 'de-DE'),
    ).toBeUndefined();
    expect(
      lookupLocalizedMessage('error.required', 'it', [undefined, form])?.text,
    ).toBe('Required');
  });
  it('rejects inherited and non-string message values', () => {
    expect(
      lookupMessage(Object.create({ hidden: 'secret' }), 'hidden'),
    ).toBeUndefined();
    expect(
      lookupMessage(
        { error: Object.create({ hidden: 'secret' }) },
        'error.hidden',
      ),
    ).toBeUndefined();
    expect(
      lookupMessage(
        { 'error.required': 1, error: { required: 'nested' } },
        'error.required',
      ),
    ).toBeUndefined();
    expect(
      lookupMessage({ error: { required: 'Required' } }, 'error.required'),
    ).toBe('Required');
    expect(lookupMessage(null, 'error')).toBeUndefined();
  });
});
