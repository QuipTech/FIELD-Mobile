import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Checkbox } from '@/components/Checkbox/Checkbox';
import { PasswordInput } from '@/components/Input/PasswordInput';
import { Text } from '@/components/Text/Text';
import { startOnMachine } from './lifecycle';
import type { RemoteState } from './store';
import { styles } from './styles';

const BUSY_TEXT = {
  idle: 'Starting…',
  starting: 'Starting…',
  waiting: 'Waiting for the operator to allow',
  connecting: "Connecting to the tablet's screen…",
};

/** Everything shown instead of the video. `onClose` leaves the screen, which ends the session. */
export function RemoteStatus({ state, onClose }: { state: RemoteState; onClose: () => void }) {
  const { phase, message, machineId } = state;
  if (phase === 'password' && machineId) {
    return <PasswordForm machineId={machineId} message={message} onCancel={onClose} />;
  }
  if (phase === 'ended' || phase === 'error') {
    return (
      <View style={styles.status}>
        <Text variant="section" style={styles.statusText}>
          {phase === 'ended' ? 'Remote session ended' : "Couldn't start a remote session"}
        </Text>
        <Text style={styles.statusText} accessibilityLiveRegion="polite">
          {message}
        </Text>
        <View style={styles.statusActions}>
          {machineId && <Button label="Try again" onPress={() => void startOnMachine(machineId)} />}
          <Button label="Close" variant="secondary" onPress={onClose} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.status}>
      <ActivityIndicator color="#fff" />
      <Text style={styles.statusText} accessibilityLiveRegion="polite">
        {BUSY_TEXT[phase as keyof typeof BUSY_TEXT] ?? 'Connecting…'}
      </Text>
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </View>
  );
}

function PasswordForm(props: { machineId: string; message: string | null; onCancel: () => void }) {
  const [password, setPassword] = useState('');
  const [viewOnly, setViewOnly] = useState(false);
  const submit = () => {
    if (password) void startOnMachine(props.machineId, password, !viewOnly);
  };
  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.formWrap} keyboardShouldPersistTaps="handled">
        <View style={styles.form}>
          <PasswordInput
            label="Tablet password"
            hint={props.message ?? undefined}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            autoFocus
          />
          <Checkbox label="View only" checked={viewOnly} onChange={setViewOnly} />
          <Button label="Connect" onPress={submit} disabled={!password} />
          <Button label="Cancel" variant="ghost" onPress={props.onCancel} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
