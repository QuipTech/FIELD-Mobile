import { z } from 'zod';

import { formatCents } from './format';

/**
 * Organisation invoice lines. Free periods and promo codes arrive as negative lines
 * (`FREE_PERIOD_DISCOUNT`, `PROMO_DISCOUNT`); they are shown as discounts, never as charges.
 * The line shape is read loosely: the code may be `code`, `type` or `lineType`, the amount
 * `amountCents` or `totalCents`.
 */

export type InvoiceDiscount = { code: string; label: string; cents: number };

export const DISCOUNT_LABELS: Record<string, string> = {
  FREE_PERIOD_DISCOUNT: 'Free period',
  PROMO_DISCOUNT: 'Promo code',
};

export const invoiceLine = z
  .object({
    code: z.string().nullish(),
    type: z.string().nullish(),
    lineType: z.string().nullish(),
    description: z.string().nullish(),
    amountCents: z.number().nullish(),
    totalCents: z.number().nullish(),
  })
  .loose();
type InvoiceLine = z.infer<typeof invoiceLine>;

/** The invoice's discount lines, each as a positive amount taken off. */
export function discountsOf(lines: InvoiceLine[] | null | undefined): InvoiceDiscount[] {
  return (lines ?? []).flatMap((line) => {
    const code = line.code ?? line.type ?? line.lineType ?? '';
    const cents = line.amountCents ?? line.totalCents ?? 0;
    if (!(code in DISCOUNT_LABELS) && !(code.endsWith('_DISCOUNT') && cents < 0)) return [];
    return [
      {
        code,
        label: DISCOUNT_LABELS[code] ?? line.description ?? 'Discount',
        cents: Math.abs(cents),
      },
    ];
  });
}

/** 1250 → "−A$12.50": a discount, shown as money taken off. */
export function formatDiscount(cents: number): string {
  return `−${formatCents(Math.abs(cents))}`;
}
