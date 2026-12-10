// src/lib/quotations/pdf.ts
import { referenceImageDataUrl } from './reference-image-server';
import { supabaseAdmin } from './admin-client';
import { buildQuotationHtml } from './build-html';
import { renderHtmlToPdf } from './render';
import { quotationPdfUrl } from './document-path';
import type { Quotation, QuotationItem } from './types';

export async function generateQuotationPdf(
  quotation: Quotation,
  items: QuotationItem[],
  immutablePath?: string
): Promise<{ storagePath: string; pdfUrl: string }> {
  const html = buildQuotationHtml(
    quotation,
    items,
    await referenceImageDataUrl(quotation)
  );
  const pdfBuffer = await renderHtmlToPdf(html);

  const storagePath =
    immutablePath ?? `${quotation.id}/rev-${quotation.revision}.pdf`;
  const bucket = supabaseAdmin().storage.from('quotation-pdfs');

  // cacheControl: '0' -- storagePath is fixed per revision, and revision
  // doesn't currently change on a regenerate (known limitation), so an
  // upsert overwrites the SAME path every time. Supabase defaults to a
  // 1-hour cache when this isn't set, which means a rep who already
  // opened this URL once could keep seeing the pre-regenerate PDF for up
  // to an hour even though the underlying object was correctly replaced.
  const { error } = await bucket.upload(storagePath, pdfBuffer, {
    contentType: 'application/pdf',
    upsert: !immutablePath,
    cacheControl: '0',
  });
  if (error) throw new Error(error.message);

  return { storagePath, pdfUrl: quotationPdfUrl(storagePath) };
}
