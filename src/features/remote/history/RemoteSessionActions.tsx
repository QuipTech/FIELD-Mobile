import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Text } from '@/components/Text/Text';
import { formatClock } from '../messages';
import type { RemoteHistoryItem } from './api';
import { RecordingPlayer } from './RecordingPlayer';
import { TranscriptSheet } from './TranscriptSheet';

const RECORDING_LABEL: Record<RemoteHistoryItem['recordingStatus'], string> = {
  pending: 'Recording pending',
  recording: 'Recording…',
  completed: 'Recorded',
  failed: 'Recording failed',
  none: 'No recording',
};

/** Under a remote-session history row: duration, recording status, Play and Transcript. */
export function RemoteSessionActions({
  machineId,
  session,
}: {
  machineId: string;
  session: RemoteHistoryItem;
}) {
  const [playing, setPlaying] = useState(false);
  const [reading, setReading] = useState(false);
  const info = [
    session.durationSeconds != null ? formatClock(session.durationSeconds) : undefined,
    RECORDING_LABEL[session.recordingStatus],
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color="inkMuted">
        {info}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {session.recordingStatus === 'completed' && (
          <Button label="Play" size="small" onPress={() => setPlaying(true)} />
        )}
        {session.transcriptStatus === 'completed' && (
          <Button
            label="Transcript"
            size="small"
            variant="secondary"
            onPress={() => setReading(true)}
          />
        )}
      </View>
      {playing && (
        <RecordingPlayer
          machineId={machineId}
          sessionId={session.id}
          onClose={() => setPlaying(false)}
        />
      )}
      {reading && (
        <TranscriptSheet
          machineId={machineId}
          sessionId={session.id}
          onClose={() => setReading(false)}
        />
      )}
    </View>
  );
}
