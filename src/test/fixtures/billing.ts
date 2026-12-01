/** `/me/billing` and `/organisation/billing` answers shaped like the staging API's. */

export const DUE = {
  userSubscriptionRequired: true,
  exempt: false,
  coveredByOrganisation: false,
  paymentRequired: true,
  monthlyCents: 2900,
  priceBookId: 'pb-1',
  currency: 'AUD',
  timezone: 'Australia/Perth',
  periodStart: '2026-10-01',
  periodEnd: '2026-11-01',
  invoiceId: null,
  invoiceStatus: null,
  gstCents: null,
  totalCents: null,
  hostedInvoiceUrl: null,
};

export const PAID = {
  ...DUE,
  paymentRequired: false,
  invoiceId: 'inv-1',
  invoiceStatus: 'paid',
  gstCents: 290,
  totalCents: 3190,
};

export const ORG_SUMMARY = {
  account: {
    id: 'ba-1',
    name: 'Mintek',
    billingEmail: 'accounts@mintek.com.au',
    suspendedAt: null,
    hasStripeCustomer: true,
  },
  plan: {
    id: 'sub-1',
    planCode: 'ASSET_PRO',
    planName: 'Asset Pro',
    term: 'monthly',
    status: 'active',
    committedQty: null,
    currentPeriodStart: '2026-10-01',
    currentPeriodEnd: '2026-11-01',
    cancelAt: null,
    exportUntil: null,
    nextTerm: null,
    nextCommittedQty: null,
    unitCents: 4900,
    bands: [],
  },
  thisMonth: {
    periodStart: '2026-10-01',
    invoicedOn: '2026-11-01',
    activeToday: 24,
    peakSoFar: 26,
    rateCents: 4900,
    estimateCents: 123400,
  },
  overdue: { count: 0, amountCents: 0, firstDueOn: null },
  allowance: [{ metric: 'ai_turns', allowance: 5000, used: 3820, thresholdState: 'ok' }],
};

/** The default since migrations 0131/0132: organisations pay for machines, not users. */
export const NOT_REQUIRED = {
  ...PAID,
  userSubscriptionRequired: false,
  paymentRequired: false,
  invoiceId: null,
  invoiceStatus: null,
};

const NO_APPLICATION = {
  legalName: null,
  abn: null,
  accountsEmail: null,
  accountsPhone: null,
  notes: null,
  appliedAt: null,
  approvedAt: null,
  approvalNotes: null,
  rejectedAt: null,
  rejectedReason: null,
};

/** `GET /organisation/billing/payment-terms` for an organisation paying by card. */
export const PAYMENT_TERMS = {
  billingAccountId: 'ba-1',
  timezone: 'Australia/Perth',
  paymentType: 'card',
  accountStatus: 'none',
  usesAccountTerms: false,
  termsDays: 30,
  creditLimitCents: null,
  poRequired: false,
  defaultPoNumber: null,
  application: NO_APPLICATION,
  freePeriod: null,
  promo: null,
  draftInvoice: null,
};

export const APPLIED = {
  ...NO_APPLICATION,
  legalName: 'Mintek Pty Ltd',
  abn: '51824753556',
  accountsEmail: 'accounts@mintek.com.au',
  accountsPhone: '08 9000 0000',
  appliedAt: '2026-11-02T01:00:00Z',
};
