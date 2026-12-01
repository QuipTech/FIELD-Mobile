import { act, renderHook, screen, waitFor } from '@testing-library/react-native';

import { useToastStore } from '@/components/Toast/store';
import { ApiError } from '@/lib/http';
import { billingApi as mockApi, billingCalls, resetBillingApi } from '@/test/fakeBillingHttp';
import { DUE, NOT_REQUIRED, ORG_SUMMARY, PAYMENT_TERMS } from '@/test/fixtures/billing';
import { queryWrapper, renderBilling } from '@/test/renderBilling';
import { BillingScreen, HANDLED_BY_ORGANISATION } from '../BillingScreen';
import { usePayNow } from '../personalApi';

// The session modules load Amplify, which can't run in Jest.
jest.mock('aws-amplify/auth', () => ({ fetchAuthSession: jest.fn() }));
jest.mock('aws-amplify/utils', () => ({ Hub: { listen: () => () => undefined } }));
jest.mock('@/lib/http', () => ({
  ...jest.requireActual('@/lib/http'),
  http: jest.requireActual('@/test/fakeBillingHttp').fakeHttp,
}));
const mockRole = { canManageBilling: false, capabilities: { canUseAi: false } };
jest.mock('@/auth/useRole', () => ({ useRole: () => mockRole }));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]), router: {} };
});

const ADDRESS = { line1: '1 Hay St', city: 'Perth', state: 'WA' as const, postalCode: '6000' };

beforeEach(() => {
  resetBillingApi();
  mockRole.canManageBilling = false;
  useToastStore.getState().dismiss();
});

describe('no per-user paywall by default', () => {
  it('tells non-admins billing is handled by their organisation, with nothing to pay', async () => {
    mockApi['GET /me/billing'] = NOT_REQUIRED;
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText(HANDLED_BY_ORGANISATION)).toBeTruthy();
    expect(screen.queryByText('Your subscription')).toBeNull();
    expect(screen.queryByText('Your invoices')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pay now' })).toBeNull();
    expect(billingCalls.some((c) => c.path === '/me/billing/invoices')).toBe(false);
    expect(billingCalls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('hides the personal subscription from billing admins too', async () => {
    mockRole.canManageBilling = true;
    mockApi['GET /me/billing'] = NOT_REQUIRED;
    mockApi['GET /organisation/billing'] = ORG_SUMMARY;
    mockApi['GET /organisation/billing/invoices'] = [];
    mockApi['GET /organisation/billing/payment-terms'] = PAYMENT_TERMS;
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('Organisation billing')).toBeTruthy();
    expect(screen.queryByText('Your subscription')).toBeNull();
    expect(screen.queryByText(HANDLED_BY_ORGANISATION)).toBeNull();
  });

  it('still shows the personal fee when the setting is switched back on', async () => {
    mockApi['GET /me/billing'] = DUE;
    await renderBilling(<BillingScreen />);
    expect(await screen.findByText('Your subscription')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pay now' })).toBeTruthy();
    expect(screen.queryByText(HANDLED_BY_ORGANISATION)).toBeNull();
  });

  it('treats 409 user_subscription_not_required as nothing to pay, without an error', async () => {
    mockApi['GET /me/billing'] = NOT_REQUIRED;
    mockApi['POST /me/billing/payment'] = () => {
      throw new ApiError(409, 'Not required', 'user_subscription_not_required');
    };
    const { result } = await renderHook(() => usePayNow(), { wrapper: queryWrapper() });
    await act(() => result.current.mutateAsync(ADDRESS));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.error).toBeNull();
    expect(useToastStore.getState().current).toBeNull();
  });
});
