import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Text } from '@/components/Text/Text';
import { errorMessage } from '@/lib/http';
import { getRecordingUrl } from './api';

function Player({ url, onClose }: { url: string; onClose: () => void }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />
      <View style={{ padding: 12 }}>
        <Button label="Close" variant="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

/** Plays a session's recording. The link is fetched when this opens and never kept. */
export function RecordingPlayer(props: {
  machineId: string;
  sessionId: string;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    getRecordingUrl(props.machineId, props.sessionId).then(setUrl, (e: unknown) =>
      setError(
        (e as { code?: string })?.code === 'remote_recording_unavailable'
          ? 'There is no recording to play.'
          : errorMessage(e),
      ),
    );
  }, [props.machineId, props.sessionId]);

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={props.onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      {url ? (
        <Player url={url} onClose={props.onClose} />
      ) : (
        <View
          style={{
            flex: 1,
            backgroundColor: '#000',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            padding: 24,
          }}
        >
          {error ? (
            <Text style={{ color: '#fff' }}>{error}</Text>
          ) : (
            <ActivityIndicator color="#fff" />
          )}
          <Button label="Close" variant="secondary" onPress={props.onClose} />
        </View>
      )}
    </Modal>
  );
}
