import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { ErrorState } from '@/components/ErrorState/ErrorState';
import { Skeleton } from '@/components/Skeleton/Skeleton';
import { Text } from '@/components/Text/Text';
import { useMachineDocuments } from '@/features/machines/documentsApi';
import { DocumentRow } from '@/features/machines/DocumentRow';
import { useDocumentActions } from '@/features/machines/useDocumentActions';

/** Documents the tablet sent up. */
export function ReceivedFiles({ machineId }: { machineId: string }) {
  const docs = useMachineDocuments(machineId);
  const { refetch } = docs;
  // Links last 15 minutes: fetch fresh ones whenever the screen comes back.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  const { open, share } = useDocumentActions(machineId, docs.dataUpdatedAt, refetch);

  if (docs.isPending) return <Skeleton height={64} />;
  if (docs.error && !docs.data) {
    return <ErrorState error={docs.error} onRetry={() => void refetch()} />;
  }
  const received = (docs.data ?? []).filter((d) => d.fromTablet);
  if (!received.length) {
    return (
      <Text variant="caption" color="muted">
        The tablet hasn&apos;t sent any files.
      </Text>
    );
  }
  return (
    <>
      {received.map((d) => (
        <DocumentRow key={d.id} doc={d} onOpen={() => open(d)} onShare={() => share(d)} />
      ))}
    </>
  );
}
