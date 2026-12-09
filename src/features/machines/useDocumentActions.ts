import { Alert } from 'react-native';

import { toast } from '@/components/Toast/store';
import { downloadAndShare, openInAppBrowser } from '@/lib/files';
import { errorMessage } from '@/lib/http';
import { linksExpired, useDeleteDocument, type MachineDocument } from './documentsApi';

/** Open, share and delete a row; links older than ~15 minutes are re-fetched first. */
export function useDocumentActions(
  machineId: string,
  fetchedAt: number,
  refetch: () => Promise<{ data?: MachineDocument[] }>,
) {
  const remove = useDeleteDocument(machineId);
  /** The row with links fresh enough to use, re-fetching the list when they may have expired. */
  const fresh = async (doc: MachineDocument) => {
    if (!linksExpired(fetchedAt)) return doc;
    const res = await refetch();
    const next = res.data?.find((d) => d.id === doc.id);
    if (!next) throw new Error('This document was removed.');
    return next;
  };
  const run = (task: () => Promise<unknown>) =>
    void task().catch((e) => toast.show(errorMessage(e)));
  const open = (doc: MachineDocument) =>
    run(async () => openInAppBrowser((await fresh(doc)).signedUrl));
  const share = (doc: MachineDocument) =>
    run(async () => {
      const d = await fresh(doc);
      await downloadAndShare(d.downloadUrl, { fileName: d.fileName, mimeType: d.contentType });
    });
  const confirmDelete = (doc: MachineDocument) =>
    Alert.alert('Delete this document?', doc.fileName, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          remove.mutate(doc.id, {
            onSuccess: () => toast.show('Document deleted.'),
            onError: (e) => toast.show(errorMessage(e)),
          }),
      },
    ]);

  return { open, share, confirmDelete };
}
