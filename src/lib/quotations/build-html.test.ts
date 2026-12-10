import { describe, expect, it, vi } from 'vitest';
import { buildQuotationHtml } from './build-html';
import type { Quotation, QuotationItem } from './types';

const quotation: Quotation = {
  id: 'q-1',
  accountId: 'acc-1',
  reference: 'HT-26-RSD-015',
  revision: 0,
  status: 'draft',
  clientName: null,
  clientPhone: null,
  clientCompany: 'Al Sulaiti Villas',
  location: null,
  projectName: null,
  subject: 'Roll Up Shutter',
  currency: 'QAR',
  contactId: null,
  dealId: null,
  assignedTo: null,
  discountType: null,
  discountValue: null,
  subtotal: 3600,
  discountAmount: 0,
  total: 3600,
  validUntil: '2026-03-07',
  pdfStoragePath: null,
  createdAt: '2026-03-01T10:00:00Z',
};
const items: QuotationItem[] = [
  {
    id: 'i-1',
    quotationId: 'q-1',
    parentItemId: null,
    productId: null,
    position: 0,
    itemType: 'line',
    kind: null,
    itemCode: 'D01',
    description: 'Electric roll-up door',
    descriptionAr: null,
    sizeW: 3.66,
    sizeH: 2.6,
    qty: 1,
    unitPrice: 3600,
    discountType: null,
    discountValue: null,
    lineTotal: 3600,
  },
];

it('aligns recorded shutter and standard scope translations with their source rows', () => {
  const legacyArabic =
    'شريحة ألمنيوم مقاس 55 ملم وسماكة 5 ملم، توفر عزلاً حرارياً بدرجة كبيرة، وعزلاً للضوء بنسبة 100%، وعزلاً للغبار، وعزلاً للصوت بدرجة جيدة. متوفرة باللونين البيج والأبيض.';
  const html = buildQuotationHtml(
    {
      ...quotation,
      documentDetails: {
        included: 'Testing and commissioning\nالاختبار والتشغيل',
        excluded: 'Electrical supply',
        itemOptions: { [items[0].id]: { selections: { finish: 'White' } } },
      },
    },
    [{
      ...items[0],
      specification: [
        'Aluminium slat, 55 mm size; stated slat thickness 5 mm.',
        'High heat insulation; 100% light blocking; dust insulation; good sound insulation.',
        'Beige or white.',
        'Supply and installation included.',
        'Electrical connection is an extra.',
        legacyArabic,
        'يرجى تأكيد أبعاد الفتحة.',
      ].join('\n'),
    }]
  );
  expect(html).toMatch(/<li><div class="paired"><span>Supply and installation included\.<\/span><span[^>]+>التوريد والتركيب مشمولان\./);
  expect(html).toMatch(/<li><div class="paired"><span>Electrical connection is an extra\.<\/span><span[^>]+>التوصيل الكهربائي بتكلفة إضافية\./);
  expect(html).toMatch(/<li><div class="paired"><span>Testing and commissioning<\/span><span[^>]+>الاختبار والتشغيل<\/span>/);
  expect(html).toMatch(/<li><div class="paired"><span>Electrical supply<\/span><span[^>]+>التغذية الكهربائية<\/span>/);
  expect(html.match(/الاختبار والتشغيل/g)).toHaveLength(1);
  expect(html).toContain('<li dir="auto">يرجى تأكيد أبعاد الفتحة.</li>');
  expect(html).not.toContain(legacyArabic);
  expect(html).not.toContain('متوفرة باللونين البيج والأبيض.');
});

describe('buildQuotationHtml', () => {
  it('prints the selected shutter operation and pivot details in English and Arabic', () => {
    const shutter = {
      ...items[0],
      description: 'Window Shutter 55',
      descriptionAr: 'شتر نوافذ ٥٥',
      specification:
        'Aluminium slats.\nConfiguration choices: Manual crank | Motor with remote;\nBox: Angled | Square.\nCustom fixture note.',
    };
    const pivot = {
      ...items[0],
      id: 'pivot',
      position: 1,
      description: 'Pivot Door',
      descriptionAr: 'باب بيفوت',
      specification:
        'Configuration choices: Leaves: Single | Double;\nLock: Standard | Smart.\nDecorative design on the exterior face only.\nSmart lock excluded from the documented base offer; separate availability/pricing is not recorded.',
    };
    const html = buildQuotationHtml(
      {
        ...quotation,
        documentDetails: {
          itemOptions: {
            [shutter.id]: {
              selections: { operation: 'Motor with remote', box: 'Square' },
            },
            [pivot.id]: {
              selections: {
                leaves: 'Single',
                design: 'Plain',
                lock: 'Smart',
                thickness: '8 cm',
              },
            },
          },
        },
      },
      [shutter, pivot]
    );
    for (const chosen of [
      'Motor with remote',
      'محرك مع ريموت',
      'مربع',
      'سماكة الباب',
      '٨ سم',
      'ذكي',
      'Custom fixture note.',
    ])
      expect(html).toContain(chosen);
    for (const unchosen of [
      'Manual crank',
      'Angled',
      'Single | Double',
      'Standard | Smart',
      'Decorative design on the exterior',
      'Smart lock excluded',
    ])
      expect(html).not.toContain(unchosen);
  });

  it('substitutes the reference and total into the template', () => {
    const html = buildQuotationHtml(quotation, items);
    expect(html).toContain('HT-26-RSD-015');
    expect(html).toContain('Al Sulaiti Villas');
    expect(html).toContain('Electric roll-up door');
  });

  it('includes the bilingual amount in words for the total', () => {
    const html = buildQuotationHtml(quotation, items);
    expect(html).toContain('Three Thousand Six Hundred Qatari Riyals only');
    // Brief's original assertion here was 'ثلاثة آلاف وستمئة ريال قطري فقط لا غير'
    // (فقط moved to just before لا غير). That string does not match what
    // amountInWordsBilingual actually produces — number-to-words.test.ts
    // (Task 2's own test) asserts amountInWordsBilingual(3600).ar ===
    // 'فقط ثلاثة آلاف وستمئة ريال قطري لا غير' (فقط at the front). Asserting
    // the brief's original ordering here would require reimplementing
    // word-order logic outside of Task 2 just to satisfy a typo. Corrected
    // to match Task 2's actual, already-tested contract. See task-8-report.md.
    expect(html).toContain('فقط ثلاثة آلاف وستمئة ريال قطري لا غير');
  });

  it('does not leave any unfilled template placeholder in the output', () => {
    const html = buildQuotationHtml(quotation, items);
    expect(html).not.toContain('________________');
  });

  it('inserts a "$"-containing value literally, without JS replace() pattern reinterpretation', () => {
    // .replace()/.replaceAll() treat $1, $&, $`, $', $$ in a STRING
    // replacement specially — even when the search side is a plain string,
    // not a regex. A CRM free-text field containing a literal "$" followed
    // by a digit or "&" is plausible, not adversarial, and must come out
    // exactly as typed rather than have $& re-insert the whole (still
    // unfilled) matched placeholder chunk, or $1 pull in a capture group.
    const dollarQuotation: Quotation = {
      ...quotation,
      clientCompany: 'Acme $& Co',
      projectName: 'Villa $1 Retrofit',
    };
    const dollarItems: QuotationItem[] = [
      { ...items[0], description: 'Door $1 Signage' },
    ];
    const html = buildQuotationHtml(dollarQuotation, dollarItems);
    // esc() HTML-escapes "&" to "&amp;" but must leave "$" untouched.
    expect(html).toContain('Acme $&amp; Co');
    expect(html).toContain('Villa $1 Retrofit');
    expect(html).toContain('Door $1 Signage');
    // The corruption reviewer reproduced: $& re-inserting the unfilled
    // <dt>Company</dt><dd>________________</dd> placeholder chunk, which
    // would show up as a stray "________________" surviving in the output.
    expect(html).not.toContain('________________');
  });

  it('clears payment-schedule percentages and lead-time placeholders, without leaving raw text or the "todo" flagging class', () => {
    // These have no corresponding field on Quotation/QuotationItem (a
    // disclosed schema gap — see task-8-report.md), and don't use the
    // 16-underscore pattern the previous test checks, so they need their
    // own assertions.
    const html = buildQuotationHtml(quotation, items);
    expect(html).not.toContain('__ %');
    expect(html).not.toContain('<span class="todo">__</span>');
  });

  it('strips the "todo" flagging class from every placeholder it fills or clears', () => {
    const html = buildQuotationHtml(quotation, items);
    // No element anywhere in the output should still carry a "todo" class
    // — not the (now-filled) reference fields, not the (now-cleared)
    // payment percentages or lead-time figures.
    expect(html).not.toMatch(/class="[^"]*\btodo\b[^"]*"/);
  });

  it('fills the issue-date field from quotation.createdAt, on both page 1 and the page 2 continuation header', () => {
    // createdAt is a full ISO timestamp; the template shows a bare
    // DD / MM / YYYY date with no time component. quotation.createdAt is
    // '2026-03-01T10:00:00Z' (fixture above) -> '01 / 03 / 2026'.
    const html = buildQuotationHtml(quotation, items);
    expect(html).toContain(
      '<div class="ref-k">DATE · التاريخ</div>\n        <div class="ref-v">01 / 03 / 2026</div>'
    );
    expect(html).toContain('01 / 03 / 2026 &nbsp;·&nbsp; REV 00');
    // The old "no data to fill this from" gap is fully closed — no raw
    // date placeholder should survive anywhere in the output.
    expect(html).not.toContain('__ / __ / ____');
  });

  it('no longer references the external Typekit stylesheet — fonts are self-hosted', () => {
    // Final-review fix wave 3: the template's only font source used to be
    // a live network call to Adobe Typekit at render time, with no
    // offline fallback. Fonts are now embedded directly in the template as
    // base64 @font-face declarations, so PDF generation has zero external
    // dependency. This locks in that the external reference is really gone
    // — a regression here would silently reintroduce the offline/blocked-
    // network PDF failure mode this fix closed.
    const html = buildQuotationHtml(quotation, items);
    expect(html).not.toContain('use.typekit.net');
    expect(html).not.toContain('<link rel="stylesheet"');
    expect(html).toContain('@font-face');
  });
});

it('escapes untrusted numeric JSON at the HTML sink even if validation was bypassed', () => {
  const poisoned = {
    ...quotation,
    documentDetails: {
      shopDrawingDays:
        '</span><iframe src="http://127.0.0.1/marker"></iframe>' as unknown as number,
    },
  };
  const html = buildQuotationHtml(poisoned, items);
  expect(html).not.toContain('<iframe');
  expect(html).toContain('&lt;iframe');
});

it('prints the escaped offer preparer beside a dedicated sales seal and a sales-only signoff', () => {
  const html = buildQuotationHtml(
    {
      ...quotation,
      documentDetails: { preparedBy: 'Maya <Sales>', repPhone: '+97450000000' },
    },
    items
  );
  expect(html).toContain('Maya &lt;Sales&gt;');
  expect(html).toContain('SALES DEPARTMENT');
  expect(html).toContain('قسم المبيعات');
  expect(html).toContain('For High Tech Hub Trading');
  expect(html).not.toContain('Customer acceptance');
  expect(html).not.toContain('Acceptance confirms');
  expect(html).toContain('class="sig-value stamp-slot"');
  expect(html).not.toContain('class="offer-authorization"');
  expect(html).not.toContain('<Sales>');
});

it('automatically fills the bottom name, sales seal and current Qatar date instead of the draft creation date', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-11-02T22:30:00Z'));
    const html = buildQuotationHtml(
      { ...quotation, documentDetails: { preparedBy: 'Sales Person' } },
      items
    );
    expect(html).toContain(
      'class="sig-value sales-name" dir="auto">Sales Person</div>'
    );
    expect(html).toContain('class="sig-value stamp-slot"><svg');
    expect(html).toContain(
      'class="sig-value signed-date">03 / 11 / 2026</div>'
    );
  } finally {
    vi.useRealTimers();
  }
});

describe('optional reference picture in quotation HTML', () => {
  const image = {
    storagePath:
      '10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg',
    mimeType: 'image/jpeg' as const,
    width: 600,
    height: 800,
    bytes: 123,
  };
  it('omits the image section entirely when no picture is attached', () => {
    expect(buildQuotationHtml(quotation, items)).not.toContain(
      '<section class="reference-image">'
    );
  });
  it('includes exactly one embedded image after the item totals with intrinsic proportions', () => {
    const html = buildQuotationHtml(
      { ...quotation, documentDetails: { referenceImage: image } },
      items,
      'data:image/jpeg;base64,YWJj'
    );
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(html).toContain('width="600" height="800"');
    expect(html.indexOf('<section class="reference-image">')).toBeGreaterThan(
      html.indexOf('<div class="totals-wrap">')
    );
    expect(html).toContain('صورة مرجعية');
  });
  it('refuses to silently omit an attached picture or accept an external URL', () => {
    const q = { ...quotation, documentDetails: { referenceImage: image } };
    expect(() => buildQuotationHtml(q, items)).toThrow(
      'referenceImageUnavailable'
    );
    expect(() =>
      buildQuotationHtml(q, items, 'https://example.com/photo.jpg')
    ).toThrow('referenceImageUnavailable');
  });
});
