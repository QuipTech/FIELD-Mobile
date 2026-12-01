import { useFocusEffect } from 'expo-router';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { AppState } from 'react-native';

import { toast } from '@/components/Toast/store';
import { ApiError, http } from '@/lib/http';
import type { BillingAddress } from './address';
import {
  paymentSheetAvailable,
  paymentSheetFrom,
  payWithPaymentSheet,
  type PaymentSheetOutcome,
} from './paymentSheet';
import {
  openDocument,
  openHostedPage,
  openStripePage,
  RETURN_TO_APP,
  type StripeReturn,
} from './stripeBrowser';
import {
  billingKeys,
  paymentResponse,
  personalInvoices,
  personalStatus,
  urlResponse,
  type InvoiceItem,
  type PersonalStatus,
} from './types';

/** A technician's own monthly fee (`/me/billing`). Owners are exempt; org seats are covered. */

// While payment is due, re-read this often (in the foreground only), as the portal does: a
// payment made on the website, or a webhook arriving late, then shows up without a tap.
const DUE_POLL_MS = 15_000;

export function usePersonalBilling() {
  return useQuery({
    queryKey: billingKeys.personal,
    // Always re-read on focus: payment can land while the user is in the browser.
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.userSubscriptionRequired && query.state.data.paymentRequired
        ? DUE_POLL_MS
        : false,
    queryFn: async () => personalStatus.parse(await http.get('/me/billing')),
  });
}

export function usePersonalInvoices(enabled: boolean) {
  return useQuery({
    queryKey: billingKeys.personalInvoices,
    enabled,
    staleTime: 0,
    queryFn: async () => personalInvoices.parse(await http.get('/me/billing/invoices')),
  });
}

/**
 * Asks the API to check Stripe directly (it records a payment whose webhook hasn't arrived), then
 * re-reads the status and invoices. Run whenever the user may have just paid.
 */
export async function confirmPayment(client: QueryClient): Promise<void> {
  try {
    await http.post('/me/billing/payment/check');
  } catch {
    // The fresh read below still shows the best-known status.
  }
  await client.invalidateQueries({ queryKey: billingKeys.personal });
}

/**
 * Pay now: saves the address (for GST), then takes the payment in Stripe's native Payment Sheet
 * when the API sends one (the month's invoice PaymentIntent), else on the hosted Stripe invoice.
 * However it ends, it then confirms with the API. Safe to call again after a failure: the API
 * reuses the month's invoice and never charges twice.
 */
export function usePayNow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (address: BillingAddress) => {
      let raw: Record<string, unknown>;
      try {
        raw = await http.post<Record<string, unknown>>('/me/billing/payment', {
          ...address,
          ...RETURN_TO_APP,
        });
      } catch (error) {
        // Personal fees are switched off: there's nothing to pay, so re-read and say nothing.
        if (!isSubscriptionNotRequired(error)) throw error;
        await client.invalidateQueries({ queryKey: billingKeys.personal });
        return;
      }
      const res = paymentResponse.parse(raw);
      // A malformed sheet is ignored, so the hosted page still works.
      const sheet = paymentSheetFrom(raw, 'me/billing/payment');

      // Builds without the native sheet (older binaries on an OTA update) use the hosted page.
      if (sheet && (paymentSheetAvailable() || !res.paymentUrl)) {
        let outcome: PaymentSheetOutcome | null = null;
        try {
          outcome = await payWithPaymentSheet(sheet);
        } finally {
          await confirmPayment(client);
        }
        announce(client, outcome === 'paid' ? 'complete' : 'cancelled');
        return;
      }

      let returned: StripeReturn = null;
      try {
        if (res.paymentUrl) returned = await openStripePage(res.paymentUrl);
      } finally {
        await confirmPayment(client);
      }
      if (res.paymentUrl) announce(client, returned);
    },
  });
}

/** `POST /me/billing/payment` while personal fees are off: 409 `user_subscription_not_required`. */
export function isSubscriptionNotRequired(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'user_subscription_not_required';
}

/**
 * Tells the user how it went once the API has answered. Only the API's status says "received";
 * Stripe's return link just picks the message while that isn't in yet.
 */
function announce(client: QueryClient, returned: StripeReturn) {
  const status = client.getQueryData<PersonalStatus>(billingKeys.personal);
  if (status && !status.paymentRequired) toast.success('Payment received. Thank you!');
  else if (returned === 'cancelled') toast.show('Payment cancelled. You have not been charged.');
  else if (returned === 'complete')
    toast.show("We couldn't confirm your payment with Stripe yet. It will update shortly.");
}

/** Pay on an invoice's Stripe page (one still due), then refresh what it changed. */
export function usePayInvoice(scope: Scope) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (invoice: InvoiceItem) => {
      if (!invoice.payUrl) return;
      try {
        await openHostedPage(invoice.payUrl);
      } finally {
        if (scope === 'personal') await confirmPayment(client);
        else await client.invalidateQueries({ queryKey: billingKeys.all });
      }
    },
  });
}

/** While the screen is open, confirm again whenever the app returns to the foreground. */
export function useConfirmOnForeground(enabled: boolean) {
  const client = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void confirmPayment(client);
      });
      return () => sub.remove();
    }, [enabled, client]),
  );
}

type Scope = 'personal' | 'organisation';
const BASE: Record<Scope, string> = {
  personal: '/me/billing',
  organisation: '/organisation/billing',
};

/** Fetches the invoice's signed PDF URL and opens it. */
export function useOpenInvoicePdf(scope: Scope) {
  return useMutation({
    mutationFn: async (invoice: InvoiceItem) => {
      const path = `${BASE[scope]}/invoices/${encodeURIComponent(invoice.id)}/pdf`;
      await openDocument(urlResponse.parse(await http.get(path)).url);
    },
  });
}

/**
 * Stripe Customer Portal (card, direct debit). The URL is single-use, so it's fetched on every
 * tap and opened straight away; the screen refreshes when the user comes back.
 */
export function useBillingPortal(scope: Scope) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const session = await http.post(`${BASE[scope]}/portal-session`, RETURN_TO_APP);
      await openStripePage(urlResponse.parse(session).url);
    },
    onSettled: () => client.invalidateQueries({ queryKey: billingKeys.all }),
  });
}
