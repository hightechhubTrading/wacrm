import { expect, it } from 'vitest';
import { quotationPdfFilename } from './pdf-filename';

it('keeps Arabic text and falls back to the customer when the company is blank', () => {
  expect(
    quotationPdfFilename({
      reference: 'HT-26-WS-901',
      clientCompany: '   ',
      clientName: 'أحمد / علي',
      projectName: 'فيلا\n"الدوحة"',
      revision: 2,
    })
  ).toBe('HT-26-WS-901 - أحمد علي - فيلا الدوحة - Rev-02.pdf');
});

it('uses the reference and revision when optional labels are missing', () => {
  expect(
    quotationPdfFilename({ reference: 'HT-26-WS-901', revision: 12 })
  ).toBe('HT-26-WS-901 - Rev-12.pdf');
});

it('keeps room for the Android cache prefix with long multibyte labels', () => {
  const label = '界'.repeat(100);
  const filename = quotationPdfFilename({
    reference: label,
    clientCompany: label,
    projectName: label,
    revision: 2,
  });
  expect(
    Buffer.byteLength(`${'a'.repeat(24)}-${filename}`)
  ).toBeLessThanOrEqual(255);
  expect(filename).toMatch(/ - Rev-02\.pdf$/);
});
