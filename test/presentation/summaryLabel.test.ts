import { expect, it } from 'vite-plus/test';
import {
  createCompositeSummaryLabel,
  createCompositeSummaryPresentation,
} from '../../src/presentation/compositeSummary.js';

it('uses literal schema members and the authored label before the field title', () => {
  const schema = {
    title: 'Root',
    properties: { 'contact.name': { title: 'Name' } },
  };
  const summary = { scope: '#/properties/contact.name' };
  const translate = (
    field: { title?: string } | undefined,
    _control: unknown,
    path: string,
    label: string,
  ) => [field?.title, path, label].filter(Boolean).join(' / ');
  const createLabel = (label: string) => label.toUpperCase();
  expect(
    createCompositeSummaryLabel(
      schema,
      summary,
      'Summary',
      createLabel,
      translate,
    )(['contact.name']),
  ).toBe('Name / contact.name / Name');
  expect(
    createCompositeSummaryLabel(
      schema,
      { ...summary, label: 'Contact' },
      'Summary',
      createLabel,
      translate,
    )(['contact.name']),
  ).toBe('Name / contact.name / Contact');
  expect(
    createCompositeSummaryLabel(
      undefined,
      summary,
      'Summary',
      createLabel,
      translate,
    )(['contact.name']),
  ).toBe('contact.name / CONTACT.NAME');
  expect(
    createCompositeSummaryLabel(
      undefined,
      undefined,
      'Summary',
      createLabel,
      translate,
    )(['contact.name']),
  ).toBeUndefined();
});

it('applies the renderer lookup and translator to a missing summary field', () => {
  const present = createCompositeSummaryPresentation(
    (member) => member,
    (_field, _control, path) => path + '.label',
  );
  expect(
    present(
      { other: 1 },
      { scope: '#/properties/amount' },
      undefined,
      (key) => key.toUpperCase(),
      () => 'Missing {label}',
    ),
  ).toEqual({ generated: true, text: 'Missing AMOUNT.LABEL' });
});
