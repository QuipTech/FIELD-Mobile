import { View } from 'react-native';

import { Card } from '@/components/Card/Card';
import { ErrorState } from '@/components/ErrorState/ErrorState';
import { Pill } from '@/components/Pill/Pill';
import { Skeleton } from '@/components/Skeleton/Skeleton';
import { Text } from '@/components/Text/Text';
import { formatRelative } from '@/lib/date';
import { useTabletSends, type TabletSend } from './api';

const STATUS = {
  waiting: { label: 'Waiting', tone: 'neutral' },
  downloading: { label: 'Downloading', tone: 'amber' },
  arrived: { label: 'Arrived', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
} as const;

/** Recent sends and whether the tablet has them (`mc.view`). */
export function SendList({ machineId, active }: { machineId: string; active: boolean }) {
  const sends = useTabletSends(machineId, active);
  if (sends.isPending) return <Skeleton height={64} />;
  if (sends.error && !sends.data) {
    return <ErrorState error={sends.error} onRetry={() => void sends.refetch()} />;
  }
  if (!sends.data?.length) {
    return (
      <Text variant="caption" color="muted">
        Nothing has been sent yet.
      </Text>
    );
  }
  return (
    <>
      {sends.data.map((s) => (
        <SendCard key={s.id} send={s} />
      ))}
    </>
  );
}

function SendCard({ send }: { send: TabletSend }) {
  const status = STATUS[send.status];
  const by = [send.senderName, formatRelative(send.createdAt)].filter(Boolean).join(' · ');
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1 }} numberOfLines={2}>
          {send.files.map((f) => f.name).join(', ')}
        </Text>
        <Pill label={status.label} tone={status.tone} />
      </View>
      <Text variant="caption" color="muted">
        {by}
      </Text>
      {send.status === 'failed' && !!send.error && (
        <Text variant="caption" color="danger">
          {send.error}
        </Text>
      )}
    </Card>
  );
}
