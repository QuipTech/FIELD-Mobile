import { View } from 'react-native';

import { Text } from '@/components/Text/Text';
import { styles } from '@/features/me/styles';
import { formatBytes, formatNumber } from '@/lib/format';
import { formatBillingDay, formatCents } from './format';
import { InvoiceList } from './InvoiceList';
import { OrganisationPlanCard, type PlanActions } from './OrganisationPlanCard';
import { billingStyles } from './styles';
import type { InvoiceItem, OrganisationSummary } from './types';

export type OrganisationSectionProps = PlanActions & {
  summary: OrganisationSummary;
  invoices: InvoiceItem[];
  /** "How you pay" (card or 30-day account), rendered before the invoices. */
  howYouPay: React.ReactNode;
  /** An approved 30-day account: invoices are paid by bank transfer, never by card. */
  accountTerms: boolean;
  onOpenInvoice: (invoice: InvoiceItem) => void;
  onPayInvoice: (invoice: InvoiceItem) => void;
};

/** Overdue invoices get email reminders; suspension is only ever a manual QuipTech decision. */
export const SUSPENSION_NOTE =
  'Reminders are emailed. Nothing is suspended automatically, but QuipTech may suspend an ' +
  'account with overdue invoices.';

const METRICS: Record<string, string> = {
  ai_turns: 'AI questions',
  storage_bytes: 'Storage',
  ingest_pages: 'Document pages added',
};

/** Billing admins: suspension, plan, this month, fair use, payment method and invoices. */
export function OrganisationSection({
  summary,
  invoices,
  howYouPay,
  accountTerms,
  onOpenInvoice,
  onPayInvoice,
  ...actions
}: OrganisationSectionProps) {
  const { account, overdue, plan } = summary;
  return (
    <>
      {account.suspendedAt ? (
        <Notice danger title="Account suspended">
          QuipTech has suspended the account, so new machine activations and new AI sessions are
          blocked. Everything else still works. Pay the overdue invoices and contact QuipTech to
          lift it.
        </Notice>
      ) : overdue.count > 0 ? (
        <Notice title={`${overdue.count} overdue invoice${overdue.count === 1 ? '' : 's'}`}>
          {formatCents(overdue.amountCents)} is overdue
          {overdue.firstDueOn
            ? `, the oldest since ${formatBillingDay(overdue.firstDueOn)}`
            : ''}. {SUSPENSION_NOTE}
        </Notice>
      ) : null}

      {plan ? (
        <OrganisationPlanCard plan={plan} {...actions} />
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No plan yet</Text>
          <Text variant="caption" color="inkMuted">
            Choose a plan on the FIELD website.
          </Text>
        </View>
      )}

      <ThisMonth summary={summary} />

      {summary.allowance.length > 0 && (
        <>
          <SectionTitle>Fair use this month</SectionTitle>
          <View style={styles.card}>
            {summary.allowance.map((row) => (
              <View key={row.metric} style={styles.baselineRow}>
                <Text variant="caption">{METRICS[row.metric] ?? row.metric}</Text>
                <Text variant="caption" color={row.thresholdState === 'ok' ? 'inkMuted' : 'amber'}>
                  {row.metric === 'storage_bytes'
                    ? `${formatBytes(row.used)} of ${formatBytes(row.allowance)}`
                    : `${formatNumber(row.used)} of ${formatNumber(row.allowance)}`}
                </Text>
              </View>
            ))}
            <Text variant="caption" color="inkMuted">
              Reaching an allowance never blocks or charges anything.
            </Text>
          </View>
        </>
      )}

      {howYouPay}

      <SectionTitle>Invoices</SectionTitle>
      <InvoiceList
        invoices={invoices}
        onOpen={onOpenInvoice}
        onPay={onPayInvoice}
        accountTerms={accountTerms}
      />
      {account.billingEmail && (
        <Text variant="caption" color="inkMuted">
          Invoices for {account.name ?? 'your organisation'} go to {account.billingEmail}.
        </Text>
      )}
    </>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {children}
    </Text>
  );
}

function Notice({
  title,
  danger,
  children,
}: {
  title: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[billingStyles.notice, danger && billingStyles.noticeDanger]}
      accessibilityRole="alert"
    >
      <Text style={styles.cardTitle}>{title}</Text>
      <Text variant="caption">{children}</Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={billingStyles.stat}>
      <Text style={billingStyles.statValue}>{value}</Text>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
    </View>
  );
}

function ThisMonth({ summary }: { summary: OrganisationSummary }) {
  const { thisMonth, plan } = summary;
  return (
    <>
      <SectionTitle>This month</SectionTitle>
      <View style={styles.card}>
        <View style={billingStyles.stats}>
          <Stat label="Active machines today" value={formatNumber(thisMonth.activeToday)} />
          <Stat label="Peak so far" value={formatNumber(thisMonth.peakSoFar)} />
          {thisMonth.rateCents != null && (
            <Stat label="Per machine" value={formatCents(thisMonth.rateCents)} />
          )}
          {thisMonth.estimateCents != null && (
            <Stat
              // Annual plans are prepaid: only machines above the commitment are added monthly.
              label={
                plan?.term === 'annual'
                  ? 'Above your commitment so far, ex GST'
                  : 'Charge so far, ex GST'
              }
              value={formatCents(thisMonth.estimateCents)}
            />
          )}
        </View>
        <Text variant="caption" color="inkMuted">
          Invoiced on {formatBillingDay(thisMonth.invoicedOn)}.
        </Text>
      </View>
    </>
  );
}
