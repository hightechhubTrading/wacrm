'use client';

import { useLocale } from 'next-intl';
import {
  cataloguePriceList,
  type CatalogueProduct,
} from '@/lib/quotations/catalogue';

export function PriceListReference({ product }: { product: CatalogueProduct }) {
  const ar = useLocale() === 'ar';
  const rows = cataloguePriceList(product);
  if (!rows.length) return null;
  return (
    <details className="qp-secondary" data-section-tone="pricing">
      <summary>
        {ar ? 'أسعار استرشادية داخلية (ر.ق)' : 'Internal starting prices (QAR)'}
      </summary>
      <p className="qp-subtle">
        {ar
          ? 'للاستخدام الداخلي. أدخل السعر النهائي حسب المقاس والمواصفات والموقع ومتطلبات العميل.'
          : 'Staff reference only. Enter the final rate based on the dimensions, configuration, site and customer requirements.'}
      </p>
      <ul className="qp-price-list">
        {rows.map(({ id, data }) => (
          <li key={id}>
            <div dir="auto">
              <strong>
                {ar ? data.item_ar || data.item_en : data.item_en}
              </strong>
              {(ar ? data.condition_ar : data.condition_en) && (
                <small>{ar ? data.condition_ar : data.condition_en}</small>
              )}
            </div>
            <bdi>{data.amount_qar}</bdi>
          </li>
        ))}
      </ul>
    </details>
  );
}
