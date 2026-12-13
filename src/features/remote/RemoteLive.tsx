import { useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

import { useMachineControl } from '@/features/machineControl/useMachineControl';
import { FilesPanel } from './FilesPanel';
import { NO_ZOOM } from './geometry';
import { reconnectRemote, stopRemote } from './lifecycle';
import { toggleMic } from './media';
import { toggleRecording } from './recording/controller';
import { RemoteHeader } from './RemoteHeader';
import { RemoteKeyboard } from './RemoteKeyboard';
import { RemoteSurface } from './RemoteSurface';
import type { RemoteState } from './store';
import { styles } from './styles';

/** The tablet's screen with the session's controls. */
export function RemoteLive(props: { state: RemoteState; machineId: string; label: string }) {
  const { state } = props;
  const may = useMachineControl();
  const [zoom, setZoom] = useState(NO_ZOOM);
  const [keyboard, setKeyboard] = useState(false);
  const [files, setFiles] = useState(false);
  const control = state.controlAllowed;
  const typing = keyboard && control;

  return (
    <KeyboardAvoidingView
      style={[styles.fill, state.recording === 'on' && styles.recordingBorder]}
      behavior="padding"
    >
      {/* Hidden while typing: a landscape keyboard leaves little room. */}
      {!typing && (
        <RemoteHeader
          title={`Remote session · ${props.label}`}
          status={control ? 'Live · you can tap, type and scroll' : 'Live · view only'}
          startedAt={state.startedAt}
          recording={state.recording}
          onRecord={
            state.session?.scope?.record && state.recording !== 'unavailable'
              ? toggleRecording
              : undefined
          }
          micOn={state.micOn}
          onMic={() => void toggleMic()}
          onKeyboard={control ? () => setKeyboard(true) : undefined}
          onFiles={may.sendFiles ? () => setFiles((open) => !open) : undefined}
          filesOpen={files}
          onResetZoom={zoom.scale > 1 ? () => setZoom(NO_ZOOM) : undefined}
          onReconnect={reconnectRemote}
          onEnd={() => void stopRemote('You ended the session.')}
        />
      )}
      <View style={styles.row}>
        <RemoteSurface streamUrl={state.streamUrl!} zoom={zoom} onZoom={setZoom} />
        {may.sendFiles && (
          <FilesPanel machineId={props.machineId} open={files} onClose={() => setFiles(false)} />
        )}
      </View>
      {typing && <RemoteKeyboard onClose={() => setKeyboard(false)} />}
    </KeyboardAvoidingView>
  );
}
