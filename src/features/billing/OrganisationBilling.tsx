import { useState } from 'react';

import { toast } from '@/components';
import { HowYouPay } from './HowYouPay';
import { Loaded } from './Loaded';
import { OrganisationSection, SectionTitle } from './OrganisationSection';
import { useOrganisationBilling, useOrganisationInvoices, usePlanChanges } from './organisationApi';
import { usePaymentTerms } from './paymentTermsApi';
import { useBillingPortal, useOpenInvoicePdf, usePayInvoice } from './personalApi';
import { AnnualSheet, CancelSheet } from './PlanSheets';
import { billingErrorMessage } from './stripeBrowser';

const onError = (e: unknown) => toast.error(billingErrorMessage(e));

/** Billing admins (`billing.manage`): plan, this month, how you pay and invoices. */
export function OrganisationBilling() {
  const summary = useOrganisationBilling(true);
  const invoices = useOrganisationInvoices(true);
  const terms = usePaymentTerms(true);
  const changes = usePlanChanges();
  const openPdf = useOpenInvoicePdf('organisation');
  const payInvoice = usePayInvoice('organisation');
  const portal = useBillingPortal('organisation');
  const [sheet, setSheet] = useState<'annual' | 'cancel' | null>(null);
  const close = () => setSheet(null);
  const busy = changes.nextTerm.isPending || changes.cancel.isPending || changes.keep.isPending;

  return (
    <>
      <SectionTitle>Organisation billing</SectionTitle>
      <Loaded query={summary}>
        {(data) => (
          <>
            <OrganisationSection
              summary={data}
              invoices={invoices.data ?? []}
              busy={busy}
              accountTerms={!!terms.data?.usesAccountTerms}
              howYouPay={
                <HowYouPay
                  cardPortalDisabled={data.account.hasStripeCustomer === false}
                  onManageCard={() => portal.mutate(undefined, { onError })}
                />
              }
              onChooseNextTerm={(choice) => changes.nextTerm.mutate(choice, { onError })}
              onSwitchToAnnual={() => setSheet('annual')}
              onCancel={() => setSheet('cancel')}
              onKeep={() => changes.keep.mutate(undefined, { onError })}
              onOpenInvoice={(invoice) => openPdf.mutate(invoice, { onError })}
              onPayInvoice={(invoice) => payInvoice.mutate(invoice, { onError })}
            />
            {data.plan && (
              <>
                <AnnualSheet
                  visible={sheet === 'annual'}
                  busy={changes.nextTerm.isPending}
                  onClose={close}
                  suggestedQty={data.thisMonth.activeToday}
                  startsOn={data.plan.currentPeriodEnd}
                  onConfirm={(committedQty) =>
                    changes.nextTerm.mutate(
                      { term: 'annual', committedQty },
                      { onSuccess: close, onError },
                    )
                  }
                />
                <CancelSheet
                  visible={sheet === 'cancel'}
                  busy={changes.cancel.isPending}
                  onClose={close}
                  endsOn={data.plan.currentPeriodEnd}
                  onConfirm={(reason) =>
                    changes.cancel.mutate(reason, { onSuccess: close, onError })
                  }
                />
              </>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}
