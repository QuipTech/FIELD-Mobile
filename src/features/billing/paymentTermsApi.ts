import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, http } from '@/lib/http';
import {
  paymentTerms,
  promoPreview,
  type AccountApplication,
  type PaymentType,
} from './paymentTermsTypes';
import { billingKeys } from './types';

/**
 * How the organisation pays, and the org admin actions on it (`billing.manage`). Every change
 * re-reads the summary, the payment terms and the invoices.
 */

export function usePaymentTerms(enabled: boolean) {
  return useQuery({
    queryKey: billingKeys.paymentTerms,
    enabled,
    staleTime: 0,
    queryFn: async () => paymentTerms.parse(await http.get('/organisation/billing/payment-terms')),
  });
}

const PROMO_MESSAGES: Record<string, string> = {
  invalid: "That promo code isn't valid.",
  expired: 'That promo code has expired.',
  fully_used: 'That promo code has been fully used.',
  new_customers_only: 'That promo code is for new customers only.',
  already_used: 'Your organisation has already used that promo code.',
  promo_already_active: 'Your organisation already has a promo code active.',
};

/** A 422 from the promo endpoints carries `{ code, message }`: show the API's message. */
export function promoErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 422) {
    return error.message || PROMO_MESSAGES[error.code ?? ''] || PROMO_MESSAGES.invalid!;
  }
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

export const APPLICATION_CONFLICT =
  'An application is already pending, on hold or approved for your organisation.';

/** 409 on apply: one is already pending, on hold or approved. */
export function applicationErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) return APPLICATION_CONFLICT;
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

const encode = encodeURIComponent;

export function usePaymentTermsActions() {
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: billingKeys.organisation, exact: true }),
      client.invalidateQueries({ queryKey: billingKeys.paymentTerms }),
      client.invalidateQueries({ queryKey: billingKeys.organisationInvoices }),
    ]);
  return {
    apply: useMutation({
      mutationFn: (body: AccountApplication) =>
        http.post('/organisation/billing/account-application', body),
      onSuccess: refresh,
    }),
    setPaymentType: useMutation({
      mutationFn: (paymentType: PaymentType) =>
        http.put('/organisation/billing/payment-type', { paymentType }),
      onSuccess: refresh,
    }),
    setStandingPo: useMutation({
      mutationFn: (poNumber: string | null) =>
        http.put('/organisation/billing/po-number', { poNumber }),
      onSuccess: refresh,
    }),
    setInvoicePo: useMutation({
      mutationFn: ({ invoiceId, poNumber }: { invoiceId: string; poNumber: string | null }) =>
        http.put(`/organisation/billing/invoices/${encode(invoiceId)}/po-number`, { poNumber }),
      // A 409 means the draft has just gone out: re-read so the field disappears.
      onSettled: refresh,
    }),
    validatePromo: useMutation({
      mutationFn: async (code: string) =>
        promoPreview.parse(
          await http.post('/organisation/billing/promo-code/validate', { code: code.trim() }),
        ),
    }),
    redeemPromo: useMutation({
      mutationFn: (code: string) =>
        http.post('/organisation/billing/promo-code', { code: code.trim() }),
      onSuccess: refresh,
    }),
  };
}
