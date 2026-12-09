function filenamePart(value: string | null | undefined, limit: number) {
  return (value ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, ' ')
    .trim()
    .slice(0, limit)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd();
}

export function quotationPdfFilename(quotation: {
  reference?: string | null;
  clientName?: string | null;
  clientCompany?: string | null;
  projectName?: string | null;
  revision: number;
}) {
  // Leave room within the filename byte limit for Android's cache prefix.
  const reference = filenamePart(quotation.reference, 28) || 'Quotation';
  const customer =
    filenamePart(quotation.clientCompany, 20) ||
    filenamePart(quotation.clientName, 20);
  const project = filenamePart(quotation.projectName, 20);
  const revision = `Rev-${String(quotation.revision).padStart(2, '0')}`;
  return `${[reference, customer, project, revision].filter(Boolean).join(' - ')}.pdf`;
}
