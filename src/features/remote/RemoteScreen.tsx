import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { resumeRemote, startOnMachine, stopRemote } from './lifecycle';
import { currentLink } from './media';
import { setMic } from './mic';
import { RemoteLive } from './RemoteLive';
import { RemoteStatus } from './RemoteStatus';
import { useRemote } from './store';
import { styles } from './styles';

/** Picks up (or starts) the session, ends it on leaving, and handles backgrounding. */
function useRemoteSession(machineId: string) {
  useEffect(() => {
    const current = useRemote.getState();
    // Already started by the connect window; a code-paired tablet starts here.
    if (current.machineId !== machineId || current.phase === 'idle') {
      void startOnMachine(machineId);
    }
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') resumeRemote();
      // Only a live mic: Android's permission prompt also counts as background.
      else if (next === 'background' && useRemote.getState().micOn) {
        void setMic(currentLink(), false);
      }
    });
    return () => {
      sub.remove();
      void stopRemote();
    };
  }, [machineId]);
}

export function RemoteScreen(props: { machineId: string; label: string; onClose: () => void }) {
  useKeepAwake();
  useRemoteSession(props.machineId);
  const state = useRemote();
  const insets = useSafeAreaInsets();
  const watching = !!state.streamUrl && (state.phase === 'live' || state.phase === 'connecting');

  return (
    <View
      style={[
        styles.screen,
        { paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: insets.bottom },
      ]}
    >
      <StatusBar hidden />
      {watching ? (
        <RemoteLive state={state} machineId={props.machineId} label={props.label} />
      ) : (
        <RemoteStatus state={state} onClose={props.onClose} />
      )}
    </View>
  );
}
