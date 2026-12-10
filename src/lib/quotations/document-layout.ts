export const DOCUMENT_LAYOUT_VERSION = 5;

/** Shared by the on-screen preview and the A4 export. */
export const DOCUMENT_CSS = `
:root {
  --ink: #2f241f;
  --muted: #625650;
  --line: #dacec5;
  --wash: #f6f1ec;
  --accent: #593a2b;
  --gold: #94734e;
  --blue: #138dc6;
  --column-gap: 5mm;
}
* { box-sizing: border-box; }
body { margin: 0; background: #edeae7; color: var(--ink); font: 10pt/1.4 'tajawal', Arial, sans-serif; }
.page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 12mm 14mm 16mm; background: #fff; }
.ar { font-family: 'tajawal', sans-serif; direction: rtl; unicode-bidi: isolate; }
.mono, .ref-v, .doc-reference { font-family: 'space-mono', monospace; }
.brand, .doc-heading, .totals-wrap { display: flex; justify-content: space-between; align-items: flex-start; gap: 7mm; }
.brand { padding-bottom: 3.5mm; border-bottom: 1px solid var(--line); align-items: center; }
.lockup { display: flex; align-items: center; gap: 3mm; }
.mark { width: 11mm; height: 13mm; color: var(--blue); flex: none; }
.nm-ar { font-size: 13pt; font-weight: 700; }
.nm-en { font-size: 8pt; font-weight: 700; letter-spacing: .3pt; }
.contact { color: var(--muted); font-size: 8pt; line-height: 1.5; text-align: end; }
.doc-heading { align-items: center; padding: 5mm 0 3mm; border-bottom: 2px solid var(--gold); color: var(--accent); }
.doc-heading h1 { display: flex; align-items: baseline; flex-wrap: wrap; gap: 1mm 3mm; margin: 0; font-size: 25pt; line-height: 1.15; }
.doc-heading h1 .ar { font-size: 13pt; }
.doc-reference { font-weight: 700; font-size: 10pt; text-align: end; overflow-wrap: anywhere; }
.metadata { display: grid; grid-template-columns: repeat(3, 1fr); padding: 2.5mm 3mm; gap: 4mm; background: var(--wash); }
.ref-k { font-size: 8pt; color: var(--muted); }
.ref-v { font-size: 8pt; white-space: nowrap; }
.party-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--column-gap); margin: 3mm 0; }
.party-grid section { border-inline-start: 2px solid var(--line); padding-inline-start: 3mm; overflow-wrap: anywhere; }
.party-title { margin: 0 0 1mm; font-size: 8pt; color: var(--muted); }
.party-name { font-size: 12pt; font-weight: 700; color: var(--accent); }
.party-grid dl { margin: 1mm 0 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .5mm 2mm; font-size: 9pt; }
.party-grid dt { color: var(--muted); }
.party-grid dd, .terms dd, .configuration-facts dd { margin: 0; overflow-wrap: anywhere; }
.scope-heading { margin-bottom: 3mm; }
.scope-heading p { margin: 0; overflow-wrap: anywhere; }
h2 { display: flex; justify-content: space-between; align-items: baseline; gap: var(--column-gap); margin: 3mm 0 1.5mm; color: var(--accent); font-size: 12pt; break-after: avoid; }
h2 .ar { color: var(--muted); font-size: 10.5pt; }
h3 { break-after: avoid; }
.items, .pay { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 9pt; }
.items th, .pay th { text-align: start; font-size: 8pt; padding: 2mm 1.7mm; line-height: 1.35; }
.items th { background: var(--accent); color: #fff; }
.items th small { display: block; font-size: 7.5pt; font-weight: 400; }
.items td, .pay td { vertical-align: top; padding: 1.6mm 1.7mm; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
.num { text-align: end !important; font-variant-numeric: tabular-nums; }
.measurement { font-size: 8.5pt; }
.code, .items .spec { color: var(--muted); font-size: 8pt; }
.it { display: block; font-weight: 700; }
.items .ar, .items .spec { display: block; margin-block-start: .6mm; }
.items .ar { text-align: left; }
.section-row td { background: var(--wash); font-weight: 700; }
.section-row { break-after: avoid; }
.optional td { color: var(--muted); }
thead { display: table-header-group; }
tr { break-inside: avoid; }
.totals-wrap { margin-block: 2.5mm; align-items: start; gap: var(--column-gap); break-inside: avoid; }
.amount-words { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 9pt; }
.amount-words p { margin: 0; text-align: left; }
.amount-words p + p { margin-top: .5mm; }
.totals { flex: 0 1 68mm; min-width: 55mm; font-size: 9pt; }
.totals > div { display: flex; justify-content: space-between; gap: 3mm; padding: 1mm 2.5mm; }
.totals .grand-total { background: var(--accent); color: #fff; font-weight: 700; font-size: 12pt; padding: 2mm 2.5mm; }
.grand-total small { font-size: 8pt; }
.grand-total > span:last-child { white-space: nowrap; }
.reference-image { break-inside: avoid; margin: 4mm 0; }
.reference-image img { display: block; max-width: 100%; max-height: 92mm; width: auto; height: auto; object-fit: contain; border: 1px solid var(--line); }
.product-spec { margin-bottom: 2.5mm; }
.product-spec header { display: flex; align-items: baseline; gap: 3mm; padding: 1.6mm 3mm; border-inline-start: 2px solid var(--gold); background: var(--wash); break-after: avoid; break-inside: avoid; }
.product-spec header .mono { color: var(--accent); font-size: 8pt; white-space: nowrap; }
.product-spec h3 { flex: 1; margin: 0; font-size: 10.5pt; min-width: 0; overflow-wrap: anywhere; }
.paired { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--column-gap); align-items: baseline; }
.spec-content { padding: 1mm 3mm; font-size: 9pt; overflow-wrap: anywhere; }
.scope-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--column-gap); }
.scope-grid > :only-child { grid-column: 1 / -1; }
.document-text-list { margin: 0; padding-inline: 3.5mm; }
.spec-content .document-text-list { padding-block: 1.2mm; }
.document-text-list li { break-inside: avoid; }
.document-text-list li + li { margin-block-start: .5mm; }
.scope-grid .paired { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 2mm; }
.configuration-facts { margin: 0; }
.configuration-facts div, .terms > div { display: grid; grid-template-columns: minmax(0, 34%) minmax(0, 1fr); gap: var(--column-gap); padding-block: .5mm; break-inside: avoid; }
.configuration-facts div { border-bottom: 1px solid var(--line); }
.configuration-facts dt, .terms dt { color: var(--muted); }
.configuration-facts dd { font-weight: 700; }
.included-equipment { padding-top: 1mm; border-top: 1px solid var(--line); }
.configuration-facts + .included-equipment { border-top: 0; }
.included-equipment p { margin: .6mm 0; }
.commercial { border-top: 2px solid var(--gold); margin-top: 3mm; }
.scope-grid section { padding: 1.4mm 2mm; background: var(--wash); }
.scope-grid h3 { margin: 0 0 .7mm; font-size: 10pt; color: var(--accent); }
.pay th { background: var(--wash); color: var(--accent); }
.pay th:first-child { width: 59%; }
.pay th:nth-child(2) { width: 16%; }
.payment-ar { color: var(--muted); }
.terms { margin: 3mm 0; font-size: 9pt; }
.terms > div { border-bottom: 1px solid var(--line); }
.terms dd, .commercial-text { white-space: pre-line; overflow-wrap: anywhere; }
.commercial-text { margin: 2mm 0; }
.sales-signoff { break-inside: avoid; border-top: 1px solid var(--line); margin-top: 3mm; padding-bottom: 1mm; }
.sigs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5mm; align-items: start; }
.sig { font-size: 8pt; color: var(--muted); overflow-wrap: anywhere; }
.sig-value { min-height: 20mm; display: flex; align-items: flex-end; padding-bottom: 1mm; }
.sig-value + div { border-top: 1px solid var(--line); padding-top: 1mm; }
.sales-name, .signed-date { color: var(--accent); font-size: 10pt; font-weight: 700; }
.sales-phone { margin-top: .7mm; }
.stamp-slot { position: relative; }
.stamp-slot + div { text-align: center; padding-top: 2.5mm; }
.sales-stamp {
  position: absolute;
  inset-inline-start: 50%;
  inset-block-end: -3mm;
  width: 42mm;
  height: auto;
  transform: translateX(-50%) rotate(-8deg);
  color: #293779;
  opacity: .68;
  mix-blend-mode: multiply;
}
.foot { margin-top: 3mm; padding-top: 2mm; border-top: 1px solid var(--line); color: var(--muted); font-size: 8pt; break-inside: avoid; }
.draft-missing { color: #835215; }
p, li { orphans: 2; widows: 2; overflow-wrap: anywhere; }
@page { size: A4; margin: 12mm 14mm 16mm; }
@media print {
  body { background: #fff; print-color-adjust: exact; }
  .page { width: auto; min-height: 0; padding: 0; margin: 0; }
  .brand, .doc-heading, .metadata, .party-grid { break-inside: avoid; }
}
`;

export const DOCUMENT_PDF_OPTIONS = {
  format: 'A4' as const,
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="font-family:Arial,sans-serif;font-size:9px;color:#625650;width:100%;text-align:right;padding:0 14mm;box-sizing:border-box"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
};
