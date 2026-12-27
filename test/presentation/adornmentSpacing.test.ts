import { expect, it } from 'vite-plus/test';
import {
  createAdornmentSpacing,
  resolveAdornmentContent,
} from '../../src/index.js';

it('reserves measured space and restores the field and positioned actions', () => {
  const field = { style: { paddingInlineStart: '1rem', paddingInlineEnd: '' } };
  const position = { style: { insetInlineEnd: '0.5em' } };
  const fakeElement = (value: object) => value as HTMLElement;
  const spacing = createAdornmentSpacing(fakeElement(field), () => ({
    paddingInlineStart: '16px',
    paddingInlineEnd: '4px',
    insetInlineStart: '',
    insetInlineEnd: '8px',
  }));
  spacing.capture(fakeElement(position), 'insetInlineEnd');
  expect(spacing.contains(fakeElement(position))).toBe(true);
  spacing.apply(0, 20);
  expect(field.style).toMatchObject({
    paddingInlineStart: '16px',
    paddingInlineEnd: '32px',
  });
  expect(position.style.insetInlineEnd).toBe('36px');
  spacing.restore();
  expect(field.style).toMatchObject({
    paddingInlineStart: '1rem',
    paddingInlineEnd: '',
  });
  expect(position.style.insetInlineEnd).toBe('0.5em');
});

it('distinguishes accessible and decorative adornments and translates authored text', () => {
  const result = resolveAdornmentContent(
    {
      kind: 'icon',
      icon: 'account',
      label: 'Account',
      tooltip: 'Required',
      i18n: 'member',
    },
    (key, fallback) => (key === 'member.label' ? 'Участник' : fallback),
  );
  expect(result).toEqual({
    label: 'Участник',
    tooltip: 'Required',
    glyph: '◉',
  });
  expect(
    resolveAdornmentContent({ kind: 'icon', icon: 'lock', decorative: true }),
  ).toEqual({
    label: '',
    tooltip: '',
    glyph: '🔒',
  });
  expect(resolveAdornmentContent({ kind: 'text', text: 'kg' }).label).toBe(
    'kg',
  );
});
