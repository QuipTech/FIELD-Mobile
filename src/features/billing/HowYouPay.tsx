import { useState } from 'react';

import { toast } from '@/components';
import { ErrorState } from '@/components/ErrorState/ErrorState';
import { errorMessage } from '@/lib/http';
import { AccountApplicationSheet } from './AccountApplicationSheet';
import { FreePeriodBadge, PromoCodeCard } from './FreePeriodPromo';
import { HowYouPayCard } from './HowYouPayCard';
import { SectionTitle } from './OrganisationSection';
import {
  applicationErrorMessage,
  promoErrorMessage,
  usePaymentTerms,
  usePaymentTermsActions,
} from './paymentTermsApi';
import type { PaymentTerms } from './paymentTermsTypes';
import { PoNumberCard } from './PoNumberCard';

const onError = (e: unknown) => toast.error(errorMessage(e));

/**
 * Billing admins: free period, how the organisation pays (card or a 30-day account), PO numbers
 * and promo codes. Only rendered for `billing.manage`.
 */
export function HowYouPay({
  cardPortalDisabled,
  onManageCard,
}: {
  cardPortalDisabled?: boolean;
  onManageCard: () => void;
}) {
  const query = usePaymentTerms(true);
  const actions = usePaymentTermsActions();
  const [applying, setApplying] = useState(false);

  if (!query.data) {
    if (!query.error) return null;
    return (
      <>
        <SectionTitle>How you pay</SectionTitle>
        <ErrorState
          error={query.error}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      </>
    );
  }
  const terms = query.data;
  const app = terms.application;

  return (
    <>
      <FreePeriodBadge freePeriod={terms.freePeriod} />
      <SectionTitle>How you pay</SectionTitle>
      <HowYouPayCard
        terms={terms}
        busy={actions.setPaymentType.isPending}
        cardPortalDisabled={cardPortalDisabled}
        onManageCard={onManageCard}
        onApply={() => {
          actions.apply.reset();
          setApplying(true);
        }}
        onWithdraw={() =>
          actions.setPaymentType.mutate('card', {
            onSuccess: () => toast.show('Application withdrawn. Invoices are paid by card.'),
            onError,
          })
        }
      />
      <PoNumbers terms={terms} />
      <PromoCode promo={terms.promo} />
      <AccountApplicationSheet
        visible={applying}
        busy={actions.apply.isPending}
        error={actions.apply.error ? applicationErrorMessage(actions.apply.error) : undefined}
        initial={{
          legalName: app?.legalName ?? '',
          abn: app?.abn ?? '',
          accountsEmail: app?.accountsEmail ?? '',
          accountsPhone: app?.accountsPhone ?? '',
          poRequired: terms.poRequired,
        }}
        onClose={() => setApplying(false)}
        onSubmit={(body) =>
          actions.apply.mutate(body, {
            onSuccess: () => {
              setApplying(false);
              toast.success('Application sent. QuipTech will review it.');
            },
          })
        }
      />
    </>
  );
}

/** Check a code (preview its summary), then redeem it. 422s show the API's message. */
function PromoCode({ promo }: { promo: PaymentTerms['promo'] }) {
  const { validatePromo, redeemPromo } = usePaymentTermsActions();
  const promoError = validatePromo.error ?? redeemPromo.error;
  return (
    <PromoCodeCard
      promo={promo}
      preview={validatePromo.data}
      checking={validatePromo.isPending}
      redeeming={redeemPromo.isPending}
      error={promoError ? promoErrorMessage(promoError) : undefined}
      onCheck={(code) => {
        redeemPromo.reset();
        validatePromo.mutate(code);
      }}
      onRedeem={(code) =>
        redeemPromo.mutate(code, {
          onSuccess: () => {
            validatePromo.reset();
            toast.success('Promo code applied');
          },
        })
      }
      onReset={() => {
        if (validatePromo.data || validatePromo.error) validatePromo.reset();
        if (redeemPromo.error) redeemPromo.reset();
      }}
    />
  );
}

/** Standing PO and this month's draft PO; re-seeded when the saved values change. */
function PoNumbers({ terms }: { terms: PaymentTerms }) {
  const { setStandingPo, setInvoicePo } = usePaymentTermsActions();
  const draft = terms.draftInvoice;
  return (
    <PoNumberCard
      key={`${terms.defaultPoNumber ?? ''}|${draft?.id ?? ''}|${draft?.poNumber ?? ''}`}
      terms={terms}
      savingStanding={setStandingPo.isPending}
      savingInvoice={setInvoicePo.isPending}
      onSaveStanding={(poNumber) =>
        setStandingPo.mutate(poNumber, {
          onSuccess: () => toast.success('PO number saved'),
          onError,
        })
      }
      onSaveInvoice={(invoiceId, poNumber) =>
        setInvoicePo.mutate(
          { invoiceId, poNumber },
          { onSuccess: () => toast.success('PO number saved'), onError },
        )
      }
    />
  );
}
