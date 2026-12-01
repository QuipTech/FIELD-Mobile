import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '@/lib/http';
import { billingApi as mockApi, billingCalls, resetBillingApi } from '@/test/fakeBillingHttp';
import { APPLIED, NOT_REQUIRED, ORG_SUMMARY, PAYMENT_TERMS } from '@/test/fixtures/billing';
import { renderBilling } from '@/test/renderBilling';
import { BillingScreen } from '../BillingScreen';
import { PO_MISSING_HINT } from '../PoNumberCard';
import { APPLICATION_CONFLICT } from '../paymentTermsApi';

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

const terms = (over: Record<string, unknown> = {}) => {
  mockApi['GET /organisation/billing/payment-terms'] = { ...PAYMENT_TERMS, ...over };
};
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  resetBillingApi();
  mockApi['GET /me/billing'] = NOT_REQUIRED;
  mockApi['GET /organisation/billing'] = ORG_SUMMARY;
  mockApi['GET /organisation/billing/invoices'] = [];
  terms();
});

describe('How you pay: states', () => {
  it('card: manage the card or apply for a 30-day account', async () => {
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('Paying by card')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manage card' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Apply for a 30-day account' })).toBeTruthy();
  });

  it('pending: nothing blocked, invoices keep the card flow, can withdraw', async () => {
    terms({ paymentType: 'account', accountStatus: 'pending', application: APPLIED });
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('Application under review')).toBeTruthy();
    expect(screen.getByText(/Nothing is blocked/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Withdraw and pay by card' })).toBeTruthy();
  });

  it('on hold: shows what QuipTech needs, can withdraw', async () => {
    const application = { ...APPLIED, approvalNotes: 'Please send a trade reference.' };
    terms({ paymentType: 'account', accountStatus: 'on_hold', application });
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('QuipTech needs more information')).toBeTruthy();
    expect(screen.getByText('Please send a trade reference.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Withdraw and pay by card' })).toBeTruthy();
  });

  it('approved: bank transfer within the terms, credit limit, no card prompts', async () => {
    terms({
      paymentType: 'account',
      accountStatus: 'approved',
      usesAccountTerms: true,
      termsDays: 30,
      creditLimitCents: 500000,
    });
    mockApi['GET /organisation/billing/invoices'] = [
      {
        id: 'o1',
        status: 'open',
        totalCents: 5390,
        hostedInvoiceUrl: 'https://invoice.stripe.com/i/x',
      },
    ];
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('30-day account')).toBeTruthy();
    expect(screen.getByText(/pay by bank transfer within 30 days/i)).toBeTruthy();
    expect(screen.getByText('Credit limit: A$5,000.00')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Manage card' })).toBeNull();
    expect(await screen.findByText('Bank details')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Pay invoice/ })).toBeNull();
  });

  it('rejected: shows the reason, asks for a card, can apply again', async () => {
    const application = { ...APPLIED, rejectedReason: 'ABN does not match the legal name.' };
    terms({ paymentType: 'card', accountStatus: 'rejected', application });
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('Application not approved')).toBeTruthy();
    expect(screen.getByText('ABN does not match the legal name.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manage card' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Apply again' })).toBeTruthy();
  });
});

describe('How you pay: actions', () => {
  it('withdraws an application and goes back to card', async () => {
    terms({ paymentType: 'account', accountStatus: 'pending', application: APPLIED });
    mockApi['PUT /organisation/billing/payment-type'] = {};
    await renderBilling(<BillingScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Withdraw and pay by card' }));
    await waitFor(() =>
      expect(billingCalls).toContainEqual({
        method: 'PUT',
        path: '/organisation/billing/payment-type',
        body: { paymentType: 'card' },
      }),
    );
  });

  it('validates the application and sends the portal-shaped body', async () => {
    mockApi['POST /organisation/billing/account-application'] = {};
    await renderBilling(<BillingScreen />);
    await screen.findByText('Paying by card');
    await press('Apply for a 30-day account');
    await type('ABN', '1234');
    await type('Accounts email', 'accounts@');
    await type('Accounts phone', '12ab');
    await press('Submit application');
    expect(screen.getByText('Enter the legal name')).toBeTruthy();
    expect(screen.getByText('Enter an 11-digit ABN')).toBeTruthy();
    expect(screen.getByText('Enter a valid email')).toBeTruthy();
    expect(screen.getByText('Enter 8–20 digits, spaces, +, ( ) or -')).toBeTruthy();
    expect(billingCalls.some((c) => c.method === 'POST')).toBe(false);

    await type('Legal name', ' Mintek Pty Ltd ');
    await type('ABN', '51 824 753 556');
    await type('Accounts email', 'accounts@mintek.com.au');
    await type('Accounts phone', '+61 (8) 9000-0000');
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'We need a PO number on every invoice' }),
    );
    await press('Submit application');
    await waitFor(() =>
      expect(billingCalls).toContainEqual({
        method: 'POST',
        path: '/organisation/billing/account-application',
        body: {
          legalName: 'Mintek Pty Ltd',
          abn: '51824753556',
          accountsEmail: 'accounts@mintek.com.au',
          accountsPhone: '+61 (8) 9000-0000',
          poRequired: true,
          notes: null,
        },
      }),
    );
  });

  it('explains a 409 when an application already exists', async () => {
    mockApi['POST /organisation/billing/account-application'] = () => {
      throw new ApiError(409, 'Conflict');
    };
    terms({ application: APPLIED });
    await renderBilling(<BillingScreen />);
    await screen.findByText('Paying by card');
    await type('Legal name', 'Mintek Pty Ltd');
    await press('Submit application');
    expect(await screen.findByText(APPLICATION_CONFLICT)).toBeTruthy();
  });

  it('sets the PO for the draft invoice and warns when a required PO is missing', async () => {
    terms({
      poRequired: true,
      draftInvoice: {
        id: 'inv 7',
        periodStart: '2026-11-01',
        reviewUntil: '2026-12-03',
        poNumber: null,
      },
    });
    mockApi['PUT /organisation/billing/invoices/inv%207/po-number'] = {};
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText(PO_MISSING_HINT)).toBeTruthy();
    await type('PO for November 2026 invoice', 'PO-4471');
    await press('Save PO for this invoice');
    await waitFor(() =>
      expect(billingCalls).toContainEqual({
        method: 'PUT',
        path: '/organisation/billing/invoices/inv%207/po-number',
        body: { poNumber: 'PO-4471' },
      }),
    );
  });
});
