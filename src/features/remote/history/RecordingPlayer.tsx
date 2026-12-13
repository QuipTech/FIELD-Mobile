import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react-native';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text/Text';
import { errorMessage } from '@/lib/http';
import { getRecordingUrl } from './api';

/** Red cross in the top corner, over the video. */
function CloseCross({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={onClose}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Close"
      style={{
        position: 'absolute',
        top: Math.max(insets.top, 12),
        right: Math.max(insets.right, 12),
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#E5322D',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <X size={24} color="#fff" strokeWidth={2.5} />
    </Pressable>
  );
}

function Player({ url, onClose }: { url: string; onClose: () => void }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />
      <CloseCross onClose={onClose} />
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
          <CloseCross onClose={props.onClose} />
        </View>
      )}
    </Modal>
  );
}
