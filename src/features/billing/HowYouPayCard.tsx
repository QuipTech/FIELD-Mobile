import { View } from 'react-native';

import { BrandButton } from '@/components/BrandButton/BrandButton';
import { Pill, type PillTone } from '@/components/Pill/Pill';
import { Text } from '@/components/Text/Text';
import { styles } from '@/features/me/styles';
import { formatCents } from './format';
import type { PaymentTerms } from './paymentTermsTypes';
import { billingStyles } from './styles';

export type HowYouPayState = 'card' | 'pending' | 'on_hold' | 'approved' | 'rejected';

/** Account terms apply only once approved; any other status keeps the card flow. */
export function howYouPayState(terms: PaymentTerms): HowYouPayState {
  if (terms.usesAccountTerms) return 'approved';
  const { accountStatus } = terms;
  if (accountStatus === 'pending' || accountStatus === 'on_hold' || accountStatus === 'rejected')
    return accountStatus;
  return 'card';
}

export type HowYouPayCardProps = {
  terms: PaymentTerms;
  busy: boolean;
  /** Before Stripe knows the organisation, the Customer Portal can't open. */
  cardPortalDisabled?: boolean;
  onManageCard: () => void;
  onApply: () => void;
  onWithdraw: () => void;
};

export const PORTAL_NOT_READY = 'Payment methods open once your first invoice has been issued.';

const PILL: Record<HowYouPayState, { label: string; tone: PillTone }> = {
  card: { label: 'Card', tone: 'neutral' },
  pending: { label: 'Under review', tone: 'brand' },
  on_hold: { label: 'On hold', tone: 'amber' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Not approved', tone: 'danger' },
};

/** The card's title and explanation for each state. */
export function howYouPayContent(terms: PaymentTerms): { title: string; lines: string[] } {
  const app = terms.application;
  switch (howYouPayState(terms)) {
    case 'approved':
      return {
        title: '30-day account',
        lines: [
          `Invoices are emailed. Pay by bank transfer within ${terms.termsDays} days; the bank ` +
            "details are on each invoice. Your card isn't charged.",
          ...(terms.creditLimitCents != null
            ? [`Credit limit: ${formatCents(terms.creditLimitCents)}`]
            : []),
        ],
      };
    case 'pending':
      return {
        title: 'Application under review',
        lines: [
          'QuipTech is reviewing your 30-day account application. Nothing is blocked: until ' +
            "it's approved, invoices keep using your card.",
        ],
      };
    case 'on_hold':
      return {
        title: 'QuipTech needs more information',
        lines: [
          app?.approvalNotes ?? 'QuipTech will contact you about your application.',
          'Until your account is approved, invoices keep using your card.',
        ],
      };
    case 'rejected':
      return {
        title: 'Application not approved',
        lines: [
          app?.rejectedReason ?? 'QuipTech could not approve your 30-day account application.',
          'Add a card so invoices can be paid, or apply again.',
        ],
      };
    default:
      return {
        title: 'Paying by card',
        lines: [
          'Stripe charges your saved card for each invoice. With no saved card, Stripe emails ' +
            'the invoice instead.',
        ],
      };
  }
}

/** Billing admins: card (default) or an approved 30-day account, and the application's progress. */
export function HowYouPayCard(props: HowYouPayCardProps) {
  const state = howYouPayState(props.terms);
  const { title, lines } = howYouPayContent(props.terms);
  return (
    <View style={styles.card}>
      <View style={styles.splitRow}>
        <Text style={styles.planTitle} accessibilityRole="header">
          {title}
        </Text>
        <Pill {...PILL[state]} />
      </View>
      {lines.map((line) => (
        <Text key={line} variant="caption" color="inkMuted">
          {line}
        </Text>
      ))}
      {props.cardPortalDisabled && (state === 'card' || state === 'rejected') && (
        <Text variant="caption" color="inkMuted">
          {PORTAL_NOT_READY}
        </Text>
      )}
      {state !== 'approved' && (
        <View style={billingStyles.actions}>
          <Actions state={state} {...props} />
        </View>
      )}
    </View>
  );
}

/** No card prompts once approved; withdraw while under review; card or reapply otherwise. */
function Actions({
  state,
  busy,
  cardPortalDisabled,
  onManageCard,
  onApply,
  onWithdraw,
}: HowYouPayCardProps & { state: HowYouPayState }) {
  if (state === 'pending' || state === 'on_hold')
    return (
      <BrandButton
        label="Withdraw and pay by card"
        variant="outline"
        onPress={onWithdraw}
        loading={busy}
      />
    );
  return (
    <>
      <BrandButton
        label="Manage card"
        variant="outline"
        onPress={onManageCard}
        disabled={busy || cardPortalDisabled}
      />
      <BrandButton
        label={state === 'rejected' ? 'Apply again' : 'Apply for a 30-day account'}
        variant="outline"
        onPress={onApply}
        disabled={busy}
      />
    </>
  );
}
