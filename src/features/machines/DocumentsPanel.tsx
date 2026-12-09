import { useFocusEffect } from 'expo-router';
import { FileText, Upload } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Chip } from '@/components/Chip/Chip';
import { Skeleton } from '@/components/Skeleton/Skeleton';
import { EmptyPanel } from '@/components/EmptyPanel/EmptyPanel';
import { ErrorState } from '@/components/ErrorState/ErrorState';
import {
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPES,
  useMachineDocuments,
  type DocumentType,
} from './documentsApi';
import { DocumentRow } from './DocumentRow';
import { styles } from './styles';
import { UploadDocumentSheet } from './UploadDocumentSheet';
import { useDocumentActions } from './useDocumentActions';

/** Documents tab. `canUpload`: `history.create` and not sold (sold machines are read-only). */
export function DocumentsPanel({
  machineId,
  canUpload,
}: {
  machineId: string;
  canUpload: boolean;
}) {
  const docs = useMachineDocuments(machineId);
  const [filter, setFilter] = useState<DocumentType | 'all'>('all');
  const [uploading, setUploading] = useState(false);
  const { refetch } = docs;

  // Signed URLs last 15 minutes: fetch fresh ones whenever the screen comes back.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const { open, share, confirmDelete } = useDocumentActions(machineId, docs.dataUpdatedAt, refetch);

  const all = docs.data ?? [];
  const shown = filter === 'all' ? all : all.filter((d) => d.documentType === filter);

  return (
    <View style={styles.panel}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {DOCUMENT_TYPES.map((t) => (
          <Chip
            key={t}
            label={DOCUMENT_TYPE_LABEL[t]}
            selected={filter === t}
            onPress={() => setFilter(t)}
          />
        ))}
      </ScrollView>
      {canUpload && (
        <Button
          label="Upload"
          icon={Upload}
          variant="secondary"
          onPress={() => setUploading(true)}
        />
      )}
      {docs.isPending ? (
        <Skeleton height={64} />
      ) : docs.error && !docs.data ? (
        <ErrorState
          error={docs.error}
          onRetry={() => void refetch()}
          retrying={docs.isRefetching}
        />
      ) : shown.length === 0 ? (
        <EmptyPanel
          icon={FileText}
          title={all.length ? 'No documents of this type' : 'No documents yet'}
        />
      ) : (
        shown.map((d) => (
          <DocumentRow
            key={d.id}
            doc={d}
            onOpen={() => open(d)}
            onShare={() => share(d)}
            onDelete={d.canDelete ? () => confirmDelete(d) : undefined}
          />
        ))
      )}
      <UploadDocumentSheet
        machineId={machineId}
        visible={uploading}
        onClose={() => setUploading(false)}
      />
    </View>
  );
}
