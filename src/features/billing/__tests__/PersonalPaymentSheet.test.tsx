import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { initPaymentSheet, presentPaymentSheet } from '@stripe/stripe-react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { TurboModuleRegistry } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BillingScreen } from '../BillingScreen';
import {
  billingApi as mockApi,
  billingCalls as mockCalls,
  resetBillingApi,
} from '@/test/fakeBillingHttp';
import { DUE, PAID } from '@/test/fixtures/billing';

jest.mock('@/lib/http', () => ({
  ...jest.requireActual('@/lib/http'),
  http: jest.requireActual('@/test/fakeBillingHttp').fakeHttp,
}));
jest.mock('aws-amplify/auth', () => ({}));
jest.mock('aws-amplify/utils', () => ({ Hub: { listen: jest.fn() } }));
jest.mock('@/auth/useRole', () => ({
  useRole: () => ({ canManageBilling: false, capabilities: { canUseAi: false } }),
}));
jest.mock('../stripeBrowser', () => ({
  ...jest.requireActual('../stripeBrowser'),
  personalCheckoutMode: () => 'in-app',
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]), router: {} };
});

const openAuthSession = WebBrowser.openAuthSessionAsync as jest.Mock;
const present = presentPaymentSheet as jest.Mock;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const PAY_URL = 'https://invoice.stripe.com/i/acct_test/inv_1';
const SHEET = {
  publishableKey: 'pk_test_1',
  paymentIntentClientSecret: 'pi_1_secret_2',
  customerId: 'cus_1',
  customerEphemeralKeySecret: 'ek_test_1',
  merchantDisplayName: 'FIELD',
};

async function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={client}>
        <BottomSheetModalProvider>
          <BillingScreen />
        </BottomSheetModalProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

async function enterAddress() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Pay now' }));
  await fireEvent.changeText(screen.getByLabelText('Street address'), '1 Pit Rd');
  await fireEvent.changeText(screen.getByLabelText('Suburb or city'), 'Kalgoorlie');
  await fireEvent.press(screen.getByRole('togglebutton', { name: 'WA' }));
  await fireEvent.changeText(screen.getByLabelText('Postcode'), '6430');
  await fireEvent.press(screen.getByRole('button', { name: 'Continue to payment' }));
}

/** Whether this binary includes Stripe's native module. */
const withNativeSheet = (available: boolean) =>
  jest
    .spyOn(TurboModuleRegistry, 'get')
    .mockImplementation((name: string) => (name === 'StripeSdk' && available ? {} : null) as never);

const checked = () => mockCalls.some((c) => c.path === '/me/billing/payment/check');

beforeEach(() => {
  resetBillingApi();
  withNativeSheet(true);
  openAuthSession.mockReset().mockResolvedValue({ type: 'cancel' });
  present.mockReset().mockResolvedValue({});
  (initPaymentSheet as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe('Billing — personal fee in the native Payment Sheet', () => {
  it('takes the payment in the sheet, then confirms with the API', async () => {
    let paid = false;
    mockApi['GET /me/billing'] = () => (paid ? PAID : DUE);
    mockApi['POST /me/billing/payment'] = { ...DUE, paymentUrl: PAY_URL, paymentSheet: SHEET };
    present.mockImplementation(async () => {
      paid = true;
      return {};
    });
    await setup();
    await enterAddress();

    expect(await screen.findByText('Paid for this month')).toBeTruthy();
    expect(initPaymentSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentIntentClientSecret: SHEET.paymentIntentClientSecret,
        customerId: SHEET.customerId,
        customerEphemeralKeySecret: SHEET.customerEphemeralKeySecret,
        returnURL: 'quiptechfield://stripe-redirect',
      }),
    );
    expect(openAuthSession).not.toHaveBeenCalled();
    expect(checked()).toBe(true);
  });

  it('stays unpaid when the sheet is closed', async () => {
    mockApi['GET /me/billing'] = DUE;
    mockApi['POST /me/billing/payment'] = { ...DUE, paymentUrl: PAY_URL, paymentSheet: SHEET };
    present.mockResolvedValue({ error: { code: 'Canceled', message: 'Canceled' } });
    await setup();
    await enterAddress();
    await waitFor(() => expect(checked()).toBe(true));
    expect(screen.getByText('Due')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pay now' })).toBeTruthy();
    expect(openAuthSession).not.toHaveBeenCalled();
  });

  it("shows Stripe's message when the card is declined", async () => {
    mockApi['GET /me/billing'] = DUE;
    mockApi['POST /me/billing/payment'] = { ...DUE, paymentUrl: PAY_URL, paymentSheet: SHEET };
    present.mockResolvedValue({
      error: { code: 'Failed', message: 'x', localizedMessage: 'Your card was declined.' },
    });
    await setup();
    await enterAddress();
    expect(await screen.findByText('Your card was declined.')).toBeTruthy();
    expect(checked()).toBe(true);
  });

  it('uses the hosted page in builds without the native sheet', async () => {
    withNativeSheet(false);
    mockApi['GET /me/billing'] = DUE;
    mockApi['POST /me/billing/payment'] = { ...DUE, paymentUrl: PAY_URL, paymentSheet: SHEET };
    await setup();
    await enterAddress();
    await waitFor(() =>
      expect(openAuthSession).toHaveBeenCalledWith(PAY_URL, 'quiptechfield://billing-return'),
    );
    expect(present).not.toHaveBeenCalled();
  });

  it('uses the hosted page when the API sends no sheet', async () => {
    mockApi['GET /me/billing'] = DUE;
    mockApi['POST /me/billing/payment'] = { ...DUE, paymentUrl: PAY_URL, paymentSheet: null };
    await setup();
    await enterAddress();
    await waitFor(() => expect(openAuthSession).toHaveBeenCalledTimes(1));
    expect(present).not.toHaveBeenCalled();
  });
});
