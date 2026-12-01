import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ApiError } from '@/lib/http';
import { billingApi as mockApi, billingCalls, resetBillingApi } from '@/test/fakeBillingHttp';
import { NOT_REQUIRED, ORG_SUMMARY, PAYMENT_TERMS } from '@/test/fixtures/billing';
import { renderBilling } from '@/test/renderBilling';
import { BillingScreen } from '../BillingScreen';
import { promoErrorMessage } from '../paymentTermsApi';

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

const VALIDATE = 'POST /organisation/billing/promo-code/validate';
const REDEEM = 'POST /organisation/billing/promo-code';
const SUMMARY = '20% off machine charges for 3 months';
const PROMO = {
  code: 'FIELD20',
  description: 'Launch offer',
  summary: SUMMARY,
  discountType: 'percent',
  discountValue: 20,
  startsMonth: '2026-11-01',
  endsMonth: '2027-01-01',
};

async function enter(code: string) {
  await renderBilling(<BillingScreen />);
  await fireEvent.changeText(await screen.findByLabelText('Promo code'), code);
  await fireEvent.press(screen.getByRole('button', { name: 'Check code' }));
}

beforeEach(() => {
  resetBillingApi();
  mockApi['GET /me/billing'] = NOT_REQUIRED;
  mockApi['GET /organisation/billing'] = ORG_SUMMARY;
  mockApi['GET /organisation/billing/invoices'] = [];
  mockApi['GET /organisation/billing/payment-terms'] = PAYMENT_TERMS;
});

describe('free period and promo codes', () => {
  it('previews a code, then redeems it and shows the active promo', async () => {
    mockApi[VALIDATE] = { code: 'FIELD20', summary: SUMMARY };
    mockApi[REDEEM] = {};
    await enter(' field20 ');
    expect(await screen.findByText(SUMMARY)).toBeTruthy();
    expect(billingCalls).toContainEqual({
      method: 'POST',
      path: '/organisation/billing/promo-code/validate',
      body: { code: 'field20' },
    });

    // The server now reports the promo as active.
    mockApi['GET /organisation/billing/payment-terms'] = { ...PAYMENT_TERMS, promo: PROMO };
    await fireEvent.press(screen.getByRole('button', { name: 'Redeem' }));
    await waitFor(() =>
      expect(billingCalls).toContainEqual({
        method: 'POST',
        path: '/organisation/billing/promo-code',
        body: { code: 'field20' },
      }),
    );
    expect(await screen.findByText('Promo code FIELD20')).toBeTruthy();
    expect(screen.getByText('Ends after January 2027')).toBeTruthy();
    expect(screen.queryByLabelText('Promo code')).toBeNull();
  });

  it('shows an ongoing promo without an end month', async () => {
    mockApi['GET /organisation/billing/payment-terms'] = {
      ...PAYMENT_TERMS,
      promo: { ...PROMO, endsMonth: null },
    };
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText(SUMMARY)).toBeTruthy();
    expect(screen.getByText('Ongoing')).toBeTruthy();
  });

  it.each([
    ['invalid', "That code doesn't exist."],
    ['expired', 'This code expired on 31 Oct 2026.'],
    ['fully_used', 'This code has reached its limit.'],
    ['new_customers_only', 'This code is for new customers only.'],
    ['already_used', 'Your organisation has already used this code.'],
    ['promo_already_active', 'You already have a promo running.'],
  ])('shows the API message for 422 %s', async (code, message) => {
    mockApi[VALIDATE] = () => {
      throw new ApiError(422, message, code);
    };
    await enter('NOPE');
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Redeem' })).toBeNull();
  });

  it('shows the API message when redeeming fails', async () => {
    mockApi[VALIDATE] = { summary: SUMMARY };
    mockApi[REDEEM] = () => {
      throw new ApiError(422, 'You already have a promo running.', 'promo_already_active');
    };
    await enter('FIELD20');
    await fireEvent.press(await screen.findByRole('button', { name: 'Redeem' }));
    expect(await screen.findByText('You already have a promo running.')).toBeTruthy();
  });

  it.each([
    [50, '50% off machine charges until 1 Mar 2027'],
    [100, 'Free until 1 Mar 2027'],
  ])('shows an active %i%% free period', async (freePercent, label) => {
    const freePeriod = {
      freeUntil: '2027-03-01',
      freePercent,
      reason: null,
      setAt: null,
      active: true,
    };
    mockApi['GET /organisation/billing/payment-terms'] = { ...PAYMENT_TERMS, freePeriod };
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText(label)).toBeTruthy();
  });

  it('falls back to its own wording when a 422 has no message', () => {
    expect(promoErrorMessage(new ApiError(422, '', 'expired'))).toBe(
      'That promo code has expired.',
    );
  });
});
