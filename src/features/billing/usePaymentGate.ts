import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { ApiError } from '@/lib/http';
import { usePersonalBilling } from './personalApi';
import type { PersonalStatus } from './types';

/**
 * The API answered with a server error, so whether payment is due can't be known. That blocks
 * only when the last status this session read said a personal subscription is required: by
 * default organisations pay for machines, not users, and then a server error never blocks.
 * Being offline never blocks either: the app is used where there's no signal.
 */
export function isBlockingStatusError(
  error: unknown,
  lastKnown: PersonalStatus | undefined,
): boolean {
  return (
    error instanceof ApiError && error.status >= 500 && lastKnown?.userSubscriptionRequired === true
  );
}

/** Whether the Payment required popup should be showing. */
export function isPaymentDue(data: PersonalStatus | undefined, error: unknown): boolean {
  if (isBlockingStatusError(error, data)) return true;
  return !!data && data.userSubscriptionRequired && data.paymentRequired;
}

/**
 * Home calls this: while a personal subscription is required and the user's own monthly fee is
 * unpaid (or its status can't be read), it opens the Payment required popup, every time Home
 * comes back into view. Owners (exempt) and members on an organisation seat (covered) never see
 * it, nor does anyone while `userSubscriptionRequired` is false (the default).
 */
export function usePaymentGate(enabled: boolean) {
  const { data, error } = usePersonalBilling();
  const due = enabled && isPaymentDue(data, error);
  useFocusEffect(
    useCallback(() => {
      if (due) router.push('/payment-required');
    }, [due]),
  );
}
