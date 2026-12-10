import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { validQuotationPdfPath } from '@/lib/quotations/document-path';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; filename: string }> }
) {
  try {
    const { supabase } = await requireRole('agent');
    const { id, filename } = await params;
    const path = `${id}/${filename}`;
    if (!validQuotationPdfPath(path))
      return new Response(null, { status: 404 });
    // Storage RLS requires access to the parent quotation at request time.
    const { data, error } = await supabase.storage.from('quotation-pdfs').download(path);
    if (error || !data) return new Response(null, { status: 404 });
    return new Response(data, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
