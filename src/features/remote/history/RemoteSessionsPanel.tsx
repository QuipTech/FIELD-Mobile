import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { Text } from '@/components/Text/Text';
import { useMachineControl } from '@/features/machineControl/useMachineControl';
import { formatDateTime } from '@/lib/date';
import { formatClock } from '../messages';
import { useRemoteHistory, type RemoteHistoryItem } from './api';
import { RecordingPlayer } from './RecordingPlayer';
import { TranscriptSheet } from './TranscriptSheet';

const RECORDING_LABEL: Record<RemoteHistoryItem['recordingStatus'], string> = {
  pending: 'Recording pending',
  recording: 'Recording…',
  completed: 'Recorded',
  failed: 'Recording failed',
  none: 'No recording',
};

/** A machine's remote sessions: requester, date, duration, and the recording and transcript. */
export function RemoteSessionsPanel({ machineId }: { machineId: string }) {
  const enabled = useMachineControl().remote;
  const history = useRemoteHistory(machineId, enabled);
  const [playing, setPlaying] = useState<string>();
  const [reading, setReading] = useState<string>();
  const items = history.data ?? [];
  if (!enabled || (items.length === 0 && !history.isPending)) return null;

  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ fontWeight: '600' }}>Remote sessions</Text>
      {items.map((s) => (
        <View key={s.id} style={{ gap: 6 }}>
          <Text>{s.requesterName ?? 'Remote session'}</Text>
          <Text variant="caption" color="muted">
            {[
              s.startedAt ? formatDateTime(s.startedAt) : undefined,
              s.durationSeconds != null ? formatClock(s.durationSeconds) : undefined,
              RECORDING_LABEL[s.recordingStatus],
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {s.recordingStatus === 'completed' && (
              <Button label="Play" size="small" onPress={() => setPlaying(s.id)} />
            )}
            {s.transcriptStatus === 'completed' && (
              <Button
                label="Transcript"
                size="small"
                variant="secondary"
                onPress={() => setReading(s.id)}
              />
            )}
          </View>
        </View>
      ))}
      {playing && (
        <RecordingPlayer
          machineId={machineId}
          sessionId={playing}
          onClose={() => setPlaying(undefined)}
        />
      )}
      {reading && (
        <TranscriptSheet
          machineId={machineId}
          sessionId={reading}
          onClose={() => setReading(undefined)}
        />
      )}
    </Card>
  );
}
