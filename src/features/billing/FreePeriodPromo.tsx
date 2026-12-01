import { useState } from 'react';
import { View } from 'react-native';

import { BrandButton } from '@/components/BrandButton/BrandButton';
import { Input } from '@/components/Input/Input';
import { Pill } from '@/components/Pill/Pill';
import { Text } from '@/components/Text/Text';
import { styles } from '@/features/me/styles';
import { formatBillingDay, formatBillingMonth } from './format';
import type { ActivePromo, FreePeriod, PromoPreview } from './paymentTermsTypes';
import { billingStyles } from './styles';

/** "Free until 1 Mar 2027", or "50% off machine charges until 1 Mar 2027". */
export function freePeriodLabel(free: FreePeriod): string {
  const until = formatBillingDay(free.freeUntil);
  return free.freePercent >= 100
    ? `Free until ${until}`
    : `${free.freePercent}% off machine charges until ${until}`;
}

export function FreePeriodBadge({ freePeriod }: { freePeriod: FreePeriod | null | undefined }) {
  if (!freePeriod?.active) return null;
  return (
    <View style={[billingStyles.notice, billingStyles.noticeBrand]} accessibilityRole="text">
      <Text style={styles.cardTitle}>{freePeriodLabel(freePeriod)}</Text>
      {freePeriod.reason && <Text variant="caption">{freePeriod.reason}</Text>}
    </View>
  );
}

export type PromoCodeCardProps = {
  promo: ActivePromo | null | undefined;
  preview: PromoPreview | undefined;
  checking: boolean;
  redeeming: boolean;
  /** The API's message for the last check or redeem (422 `{ code, message }`). */
  error?: string;
  onCheck: (code: string) => void;
  onRedeem: (code: string) => void;
  /** The code was edited: drop the old preview and error. */
  onReset: () => void;
};

/** One promo at a time: the active one, or "Have a promo code?" to check and redeem one. */
export function PromoCodeCard(props: PromoCodeCardProps) {
  const { promo, preview, checking, redeeming, error, onCheck, onRedeem, onReset } = props;
  const [code, setCode] = useState('');

  if (promo)
    return (
      <View style={styles.card}>
        <View style={styles.splitRow}>
          <Text style={styles.cardTitle}>Promo code {promo.code.toUpperCase()}</Text>
          <Pill label="Active" tone="success" />
        </View>
        <Text variant="caption">{promo.summary ?? promo.description ?? 'Discount applied'}</Text>
        <Text variant="caption" color="inkMuted">
          {promo.endsMonth ? `Ends after ${formatBillingMonth(promo.endsMonth)}` : 'Ongoing'}
        </Text>
      </View>
    );

  const trimmed = code.trim();
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Have a promo code?</Text>
      <Input
        label="Promo code"
        value={code}
        onChangeText={(next) => {
          setCode(next);
          onReset();
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={64}
        error={error}
      />
      {preview ? (
        <>
          <Text variant="caption" accessibilityLiveRegion="polite">
            {preview.summary ?? preview.description ?? 'This code is valid.'}
          </Text>
          <BrandButton label="Redeem" onPress={() => onRedeem(trimmed)} loading={redeeming} />
        </>
      ) : (
        <BrandButton
          label="Check code"
          variant="outline"
          onPress={() => onCheck(trimmed)}
          loading={checking}
          disabled={!trimmed}
        />
      )}
      <Text variant="caption" color="inkMuted">
        Only one promo can be active at a time. A free period applies first; the promo applies to
        what&apos;s left.
      </Text>
    </View>
  );
}
