import { FolderOpen, Image as ImageIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Meter } from '@/components/Meter/Meter';
import { Text } from '@/components/Text/Text';
import { toast } from '@/components/Toast/store';
import { formatBytes } from '@/lib/format';
import { uuid } from '@/lib/id';
import { sendErrorMessage, useSendFiles } from './api';
import { pickFiles, type PickSource } from './pickFiles';
import { sendProblem, withSafeNames, type SendFile } from './rules';

type Draft = { sendId: string; files: SendFile[] };

/** Choose files, check them, send. A failed send is kept so it can be retried. */
export function SendFiles({ machineId }: { machineId: string }) {
  const [draft, setDraft] = useState<Draft>();
  const [problem, setProblem] = useState<string>();
  const send = useSendFiles(machineId);

  const pick = async (source: PickSource) => {
    try {
      const picked = await pickFiles(source);
      if (!picked.length) return;
      const files = withSafeNames(picked);
      const why = sendProblem(files);
      setProblem(why);
      // A different selection is a different send.
      setDraft(why ? undefined : { sendId: uuid(), files });
      send.reset();
    } catch (error) {
      setProblem(sendErrorMessage(error));
    }
  };

  const upload = (next: Draft) => {
    setProblem(undefined);
    send.mutate(next, {
      onSuccess: () => {
        setDraft(undefined);
        toast.show('Sent. The tablet will download the files.');
      },
      onError: (error) => setProblem(sendErrorMessage(error)),
    });
  };

  const percent = Math.round(send.progress * 100);
  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color="muted">
        Up to 32 files, 5 MB each, 20 MB in total.
      </Text>
      {draft?.files.map((f) => (
        <Text key={f.name} numberOfLines={1}>
          {f.name} · {formatBytes(f.size)}
        </Text>
      ))}
      {send.isPending ? (
        <Meter value={percent} max={100} label="Sending" caption={`${percent}%`} />
      ) : (
        <>
          {draft && (
            <Button label={send.isError ? 'Try again' : 'Send'} onPress={() => upload(draft)} />
          )}
          <Button
            label="Choose files"
            variant="secondary"
            icon={FolderOpen}
            onPress={() => void pick('files')}
          />
          <Button
            label="Choose photos"
            variant="secondary"
            icon={ImageIcon}
            onPress={() => void pick('photos')}
          />
        </>
      )}
      {!!problem && <Text color="danger">{problem}</Text>}
    </View>
  );
}
