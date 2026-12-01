import { screen } from '@testing-library/react-native';

import { billingApi as mockApi, resetBillingApi } from '@/test/fakeBillingHttp';
import { NOT_REQUIRED, ORG_SUMMARY, PAYMENT_TERMS } from '@/test/fixtures/billing';
import { renderBilling } from '@/test/renderBilling';
import { BillingScreen } from '../BillingScreen';
import { discountsOf, formatDiscount } from '../invoiceLines';
import { SUSPENSION_NOTE } from '../OrganisationSection';
import { organisationInvoices, organisationSummary } from '../types';

// The session modules load Amplify, which can't run in Jest.
jest.mock('aws-amplify/auth', () => ({ fetchAuthSession: jest.fn() }));
jest.mock('aws-amplify/utils', () => ({ Hub: { listen: () => () => undefined } }));
jest.mock('@/lib/http', () => ({
  ...jest.requireActual('@/lib/http'),
  http: jest.requireActual('@/test/fakeBillingHttp').fakeHttp,
}));
jest.mock('@/auth/useRole', () => ({
  useRole: () => ({ canManageBilling: true, capabilities: { canUseAi: false } }),
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]), router: {} };
});

const URL = 'https://invoice.stripe.com/i/acct_test/inv_9';
const line = (code: string, amountCents: number, description = code) => ({
  code,
  description,
  amountCents,
});

beforeEach(() => {
  resetBillingApi();
  mockApi['GET /me/billing'] = NOT_REQUIRED;
  mockApi['GET /organisation/billing'] = ORG_SUMMARY;
  mockApi['GET /organisation/billing/payment-terms'] = PAYMENT_TERMS;
  mockApi['GET /organisation/billing/invoices'] = [];
});

describe('discount lines', () => {
  it('reads free period and promo lines as amounts taken off, never charges', () => {
    const discounts = discountsOf([
      line('MACHINES', 98000, '20 machines'),
      line('FREE_PERIOD_DISCOUNT', -49000),
      { type: 'PROMO_DISCOUNT', totalCents: -9800 },
    ]);
    expect(discounts).toEqual([
      { code: 'FREE_PERIOD_DISCOUNT', label: 'Free period', cents: 49000 },
      { code: 'PROMO_DISCOUNT', label: 'Promo code', cents: 9800 },
    ]);
    expect(formatDiscount(49000)).toBe('−A$490.00');
    expect(formatDiscount(-49000)).toBe('−A$490.00');
  });

  it('shows discounts as negatives, and a fully discounted month as paid at A$0', async () => {
    mockApi['GET /organisation/billing/invoices'] = [
      {
        id: 'o2',
        status: 'open',
        totalCents: 43120,
        hostedInvoiceUrl: URL,
        periodStart: '2026-10-01',
        lines: [
          line('MACHINES', 98000),
          line('FREE_PERIOD_DISCOUNT', -49000),
          line('PROMO_DISCOUNT', -9800),
        ],
      },
      {
        id: 'o1',
        status: 'paid',
        totalCents: 0,
        periodStart: '2026-09-01',
        lines: [line('MACHINES', 98000), line('FREE_PERIOD_DISCOUNT', -98000)],
      },
    ];
    await renderBilling(<BillingScreen />);
    expect(
      await screen.findByText('A$431.20 · Free period −A$490.00 · Promo code −A$98.00'),
    ).toBeTruthy();
    expect(screen.getByText('A$0.00 · Free period −A$980.00')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pay invoice, September 2026' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Pay invoice, October 2026' })).toBeTruthy();
  });

  it('sends account-terms invoices to bank transfer, never card payment', async () => {
    mockApi['GET /organisation/billing/invoices'] = [
      {
        id: 'o3',
        status: 'open',
        totalCents: 5390,
        hostedInvoiceUrl: URL,
        collectionMethod: 'send_invoice',
        periodStart: '2026-10-01',
      },
    ];
    const [invoice] = organisationInvoices.parse(mockApi['GET /organisation/billing/invoices']);
    expect(invoice?.accountTerms).toBe(true);
    await renderBilling(<BillingScreen />);
    expect(
      await screen.findByRole('button', { name: 'Bank transfer details, October 2026' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Pay invoice/ })).toBeNull();
  });
});

describe('overdue', () => {
  it('reads firstDueOn (renamed from firstNoticeAt)', () => {
    const overdue = { count: 1, amountCents: 5390, firstDueOn: '2026-10-15' };
    expect(organisationSummary.parse({ ...ORG_SUMMARY, overdue }).overdue.firstDueOn).toBe(
      '2026-10-15',
    );
    expect(ORG_SUMMARY.overdue).toHaveProperty('firstDueOn');
    expect(ORG_SUMMARY.overdue).not.toHaveProperty('firstNoticeAt');
  });

  it('shows the oldest due date, and that suspension is a manual decision', async () => {
    mockApi['GET /organisation/billing'] = {
      ...ORG_SUMMARY,
      overdue: { count: 2, amountCents: 10780, firstDueOn: '2026-10-15' },
    };
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('2 overdue invoices')).toBeTruthy();
    expect(screen.getByText(/A\$107\.80 is overdue, the oldest since 15 Oct 2026\./)).toBeTruthy();
    expect(screen.getByText(new RegExp(SUSPENSION_NOTE.slice(0, 40)))).toBeTruthy();
    expect(screen.queryByText(/can be suspended from/)).toBeNull();
  });
});
