import { z } from 'zod';

/**
 * `GET /organisation/billing/payment-terms` (FIELD-Portal docs/billing/PAYMENT_TERMS.md): how the
 * organisation pays (card, or an approved 30-day account), its free period, promo and the month's
 * draft invoice. `billing.manage` only.
 */

const str = z.string().nullish();

export const PAYMENT_TYPES = ['card', 'account'] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];
export const ACCOUNT_STATUSES = ['none', 'pending', 'approved', 'rejected', 'on_hold'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

const application = z
  .object({
    legalName: str,
    abn: str,
    accountsEmail: str,
    accountsPhone: str,
    notes: str,
    appliedAt: str,
    approvedAt: str,
    approvalNotes: str,
    rejectedAt: str,
    rejectedReason: str,
  })
  .loose();

export const freePeriod = z
  .object({
    freeUntil: z.string(),
    freePercent: z.number(),
    reason: str,
    setAt: str,
    active: z.boolean(),
  })
  .loose();
export type FreePeriod = z.infer<typeof freePeriod>;

export const activePromo = z
  .object({
    code: z.string(),
    description: str,
    summary: str,
    discountType: str,
    discountValue: z.number().nullish(),
    startsMonth: str,
    endsMonth: str,
  })
  .loose();
export type ActivePromo = z.infer<typeof activePromo>;

export const paymentTerms = z
  .object({
    billingAccountId: str,
    timezone: str,
    // An unknown value from a newer API reads as the safe default: card, no application.
    paymentType: z.enum(PAYMENT_TYPES).catch('card'),
    accountStatus: z.enum(ACCOUNT_STATUSES).catch('none'),
    usesAccountTerms: z.boolean().default(false),
    termsDays: z.number().default(30),
    creditLimitCents: z.number().nullish(),
    poRequired: z.boolean().default(false),
    defaultPoNumber: str,
    application: application.nullish(),
    freePeriod: freePeriod.nullish(),
    promo: activePromo.nullish(),
    draftInvoice: z
      .object({ id: z.string(), periodStart: str, reviewUntil: str, poNumber: str })
      .loose()
      .nullish(),
  })
  .loose();
export type PaymentTerms = z.infer<typeof paymentTerms>;

/** `POST /organisation/billing/promo-code/validate`: what the code would give. */
export const promoPreview = z
  .object({ code: z.string().nullish(), summary: str, description: str })
  .loose();
export type PromoPreview = z.infer<typeof promoPreview>;

export type AccountApplication = {
  legalName: string;
  abn: string;
  accountsEmail: string;
  accountsPhone: string;
  poRequired: boolean;
  notes: string | null;
};
