import { View } from 'react-native';

import { useRole } from '@/auth/useRole';
import { toast } from '@/components';
import { DetailScreen } from '@/components/DetailScreen/DetailScreen';
import { Text } from '@/components/Text/Text';
import { useAiUsageReport } from '@/features/assistant/usage';
import { AllowanceCard, ManagedPlanCard, PaymentCard } from '@/features/me/BillingCards';
import { useSubscription } from '@/features/me/api';
import { styles } from '@/features/me/styles';
import { InvoiceList } from './InvoiceList';
import { OrganisationBilling } from './OrganisationBilling';
import { SectionTitle } from './OrganisationSection';
import {
  useBillingPortal,
  useConfirmOnForeground,
  useOpenInvoicePdf,
  usePayInvoice,
  usePayNow,
  usePersonalBilling,
  usePersonalInvoices,
} from './personalApi';
import { PersonalSection } from './PersonalSection';
import { billingErrorMessage, personalCheckoutMode, WEB_BILLING_URL } from './stripeBrowser';
import type { PersonalStatus } from './types';

const NONE = { used: 0, limit: 0 };
const onError = (e: unknown) => toast.error(billingErrorMessage(e));

export const HANDLED_BY_ORGANISATION = 'Billing is handled by your organisation';

/**
 * Settings → Billing. Organisations pay for active machines, so by default there is no personal
 * fee: the user's own subscription only shows while `/me/billing` says `userSubscriptionRequired`.
 * Billing admins see the organisation's billing; everyone else sees its plan.
 */
export function BillingScreen() {
  const { canManageBilling, capabilities } = useRole();
  const personal = usePersonalBilling();
  const usage = useAiUsageReport(capabilities.canUseAi);
  const required = personal.data?.userSubscriptionRequired === true;

  return (
    <DetailScreen>
      {required && personal.data && <PersonalBilling status={personal.data} />}
      {!canManageBilling && !required && <HandledByOrganisation />}

      {capabilities.canUseAi && (
        <>
          <SectionTitle>Your AI queries</SectionTitle>
          <AllowanceCard {...(usage.data?.personal ?? NONE)} label="Your AI queries this period" />
        </>
      )}

      {canManageBilling ? <OrganisationBilling /> : <OrganisationPlan />}
    </DetailScreen>
  );
}

function HandledByOrganisation() {
  return (
    <View style={styles.card}>
      <Text style={styles.planTitle} accessibilityRole="header">
        {HANDLED_BY_ORGANISATION}
      </Text>
      <Text variant="caption" color="inkMuted">
        There&apos;s nothing for you to pay. Your organisation admin manages its plan and invoices.
      </Text>
    </View>
  );
}

/** The user's own monthly fee: only while the platform requires one (`userSubscriptionRequired`). */
function PersonalBilling({ status }: { status: PersonalStatus }) {
  const paysPersonally = !status.exempt && !status.coveredByOrganisation;
  const invoices = usePersonalInvoices(paysPersonally);
  const payNow = usePayNow();
  const openPdf = useOpenInvoicePdf('personal');
  const payInvoice = usePayInvoice('personal');
  const portal = useBillingPortal('personal');
  const checkout = personalCheckoutMode();
  useConfirmOnForeground(status.paymentRequired);

  return (
    <>
      <SectionTitle>Your subscription</SectionTitle>
      <PersonalSection
        status={status}
        checkout={checkout}
        webBillingUrl={WEB_BILLING_URL}
        paying={payNow.isPending}
        payError={payNow.error ? billingErrorMessage(payNow.error) : undefined}
        onPay={(address) => payNow.mutate(address)}
      />

      {paysPersonally && (
        <>
          <SectionTitle>Your invoices</SectionTitle>
          <InvoiceList
            invoices={invoices.data ?? []}
            onOpen={(invoice) => openPdf.mutate(invoice, { onError })}
            // Where personal payments are taken on the web portal, so are invoice payments.
            onPay={
              checkout === 'in-app'
                ? (invoice) => payInvoice.mutate(invoice, { onError })
                : undefined
            }
          />
          {!!invoices.data?.length && (
            <PaymentCard
              payment={{ processor: 'Stripe' }}
              onManage={() => portal.mutate(undefined, { onError })}
            />
          )}
        </>
      )}
    </>
  );
}

/** Everyone sees the organisation's current plan. */
function OrganisationPlan() {
  const plan = useSubscription();
  if (!plan.data) return null;
  return (
    <>
      <SectionTitle>Your organisation</SectionTitle>
      <ManagedPlanCard plan={plan.data} />
    </>
  );
}
