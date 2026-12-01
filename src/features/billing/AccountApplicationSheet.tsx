import { useState } from 'react';
import { View } from 'react-native';

import { BrandButton } from '@/components/BrandButton/BrandButton';
import { Checkbox } from '@/components/Checkbox/Checkbox';
import { Sheet } from '@/components/Sheet/Sheet';
import { Text } from '@/components/Text/Text';
import {
  applicationBody,
  EMPTY_APPLICATION,
  validateApplication,
  type ApplicationForm,
} from './accountApplication';
import type { AccountApplication } from './paymentTermsTypes';
import { SheetField } from './PlanSheets';
import { billingStyles } from './styles';

type Props = {
  visible: boolean;
  busy: boolean;
  /** Why the last submit failed (e.g. one is already pending). */
  error?: string;
  /** Prefilled from a rejected or withdrawn application. */
  initial?: Partial<ApplicationForm>;
  onClose: () => void;
  onSubmit: (body: AccountApplication) => void;
};

/**
 * Apply for a 30-day account. QuipTech approves it; until then invoices keep the card flow.
 * Errors show once the user has tried to submit.
 */
export function AccountApplicationSheet({
  visible,
  busy,
  error,
  initial,
  onClose,
  onSubmit,
}: Props) {
  const [form, setForm] = useState<ApplicationForm>({ ...EMPTY_APPLICATION, ...initial });
  const [tried, setTried] = useState(false);
  const errors = tried ? validateApplication(form) : {};
  const set = (key: keyof ApplicationForm) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  const submit = () => {
    setTried(true);
    if (Object.keys(validateApplication(form)).length === 0) onSubmit(applicationBody(form));
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Apply for a 30-day account"
      footer={<BrandButton label="Submit application" onPress={submit} loading={busy} />}
    >
      <View style={billingStyles.sheetBody}>
        <Text variant="caption" color="inkMuted">
          With an approved account, invoices are emailed and paid by bank transfer within 30 days,
          and your card is never charged. QuipTech reviews each application; until then, invoices
          keep using your card.
        </Text>
        <SheetField
          label="Legal name"
          value={form.legalName}
          onChangeText={set('legalName')}
          error={errors.legalName}
        />
        <SheetField
          label="ABN"
          value={form.abn}
          onChangeText={set('abn')}
          keyboardType="number-pad"
          error={errors.abn}
        />
        <SheetField
          label="Accounts email"
          value={form.accountsEmail}
          onChangeText={set('accountsEmail')}
          keyboardType="email-address"
          autoCapitalize="none"
          error={errors.accountsEmail}
        />
        <SheetField
          label="Accounts phone"
          value={form.accountsPhone}
          onChangeText={set('accountsPhone')}
          keyboardType="phone-pad"
          error={errors.accountsPhone}
        />
        <Checkbox
          label="We need a PO number on every invoice"
          checked={form.poRequired}
          onChange={(poRequired) => setForm((f) => ({ ...f, poRequired }))}
        />
        <SheetField
          label="Notes (optional)"
          value={form.notes}
          onChangeText={set('notes')}
          multiline
          maxLength={1000}
        />
        {error && (
          <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
      </View>
    </Sheet>
  );
}
