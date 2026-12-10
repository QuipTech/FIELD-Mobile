import { useMemo, useState } from 'react';

import { ModalSheet } from '@/components/ModalSheet/ModalSheet';
import { Input } from '@/components/Input/Input';
import { Text } from '@/components/Text/Text';
import { errorMessage } from '@/lib/http';
import { useTranscript } from './api';

/** The text lines that contain the search, or all of them. */
export function filterLines(text: string, query: string) {
  const lines = text.split(/\n+/).filter((l) => l.trim());
  const q = query.trim().toLowerCase();
  return q ? lines.filter((l) => l.toLowerCase().includes(q)) : lines;
}

/** A session's transcript, searchable. */
export function TranscriptSheet(props: {
  machineId: string;
  sessionId: string;
  onClose: () => void;
}) {
  const transcript = useTranscript(props.machineId, props.sessionId);
  const [query, setQuery] = useState('');
  const data = transcript.data;
  const lines = useMemo(() => filterLines(data?.text ?? '', query), [data?.text, query]);
  return (
    <ModalSheet visible title="Transcript" onClose={props.onClose}>
      {transcript.isPending && <Text color="muted">Loading…</Text>}
      {transcript.error && <Text color="danger">{errorMessage(transcript.error)}</Text>}
      {data && data.status !== 'completed' && (
        <Text color="muted">
          {data.status === 'failed'
            ? (data.error ?? 'The transcript could not be made.')
            : 'The transcript is not ready yet.'}
        </Text>
      )}
      {data?.status === 'completed' && (
        <>
          <Input
            label="Search"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {lines.length === 0 ? (
            <Text color="muted">Nothing matches.</Text>
          ) : (
            lines.map((l, i) => <Text key={i}>{l}</Text>)
          )}
        </>
      )}
    </ModalSheet>
  );
}
