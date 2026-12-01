import { useState } from 'react';
import { View } from 'react-native';

import { BrandButton } from '@/components/BrandButton/BrandButton';
import { Input } from '@/components/Input/Input';
import { Text } from '@/components/Text/Text';
import { styles } from '@/features/me/styles';
import { formatBillingDay, formatBillingMonth } from './format';
import type { PaymentTerms } from './paymentTermsTypes';
import { billingStyles } from './styles';

export type PoNumberCardProps = {
  terms: PaymentTerms;
  savingStanding: boolean;
  savingInvoice: boolean;
  onSaveStanding: (poNumber: string | null) => void;
  onSaveInvoice: (invoiceId: string, poNumber: string | null) => void;
};

export const PO_MISSING_HINT =
  'Your account needs a PO number: without one, the invoice goes out marked ' +
  '"PO number: Not provided".';

const orNull = (value: string) => value.trim() || null;

/** A standing PO number for every invoice, and one for this month's draft while it's still open. */
export function PoNumberCard({
  terms,
  savingStanding,
  savingInvoice,
  onSaveStanding,
  onSaveInvoice,
}: PoNumberCardProps) {
  const draft = terms.draftInvoice;
  const [standing, setStanding] = useState(terms.defaultPoNumber ?? '');
  const [forDraft, setForDraft] = useState(draft?.poNumber ?? '');
  const draftHasPo = !!(draft?.poNumber || terms.defaultPoNumber);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>PO number</Text>
      <Input
        label="Standing PO number"
        value={standing}
        onChangeText={setStanding}
        hint="Shown on every invoice unless you set one for a month."
        autoCapitalize="characters"
        maxLength={64}
      />
      <BrandButton
        label="Save standing PO"
        variant="outline"
        onPress={() => onSaveStanding(orNull(standing))}
        loading={savingStanding}
        disabled={orNull(standing) === (terms.defaultPoNumber ?? null)}
      />

      {draft && (
        <View style={billingStyles.form}>
          <View style={styles.hairline} />
          <Input
            label={`PO for ${formatBillingMonth(draft.periodStart)} invoice`}
            value={forDraft}
            onChangeText={setForDraft}
            hint={
              draft.reviewUntil
                ? `Can be changed until ${formatBillingDay(draft.reviewUntil)}.`
                : undefined
            }
            autoCapitalize="characters"
            maxLength={64}
          />
          <BrandButton
            label="Save PO for this invoice"
            variant="outline"
            onPress={() => onSaveInvoice(draft.id, orNull(forDraft))}
            loading={savingInvoice}
            disabled={orNull(forDraft) === (draft.poNumber ?? null)}
          />
          {terms.poRequired && !draftHasPo && (
            <Text variant="caption" color="amber">
              {PO_MISSING_HINT}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
