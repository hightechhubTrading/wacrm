export function quotationPathValid(
  id: string,
  revision: number,
  path: unknown
) {
  return (
    typeof path === 'string' &&
    new RegExp(
      `^${id}/rev-${revision}(?:-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?\\.pdf$`,
      'i'
    ).test(path)
  );
}

const pdfPath =
  '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/rev-[0-9]+(?:-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?\\.pdf)';
const storagePathPattern = new RegExp(`^${pdfPath}$`, 'i');
const attachmentPattern = new RegExp(
  `^(?:/api/quotations/pdf/|https://[^/]+/storage/v1/object/(?:public|sign)/quotation-pdfs/)${pdfPath}(?:\\?[^#]*)?$`,
  'i'
);

export function quotationPdfUrl(storagePath: string) {
  return `/api/quotations/pdf/${storagePath}`;
}

export function validQuotationPdfPath(storagePath: string) {
  return storagePathPattern.test(storagePath);
}

export function quotationAttachmentPath(url: string) {
  return attachmentPattern.exec(url)?.[1];
}
