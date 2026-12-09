import { useState } from 'react';

import { Button } from '@/components/Button/Button';
import { Checkbox } from '@/components/Checkbox/Checkbox';
import { Input } from '@/components/Input/Input';
import { PasswordInput } from '@/components/Input/PasswordInput';
import { ModalSheet } from '@/components/ModalSheet/ModalSheet';
import { Text } from '@/components/Text/Text';
import { formatFieldId, isFieldId, normaliseFieldId } from './fieldId';
import { connectByFieldId, connectToMachine } from './lifecycle';
import { remoteErrorMessage } from './messages';

type Props = {
  /** Omit to ask for the tablet's FIELD ID as well. */
  machine?: { id: string; label: string };
  onClose: () => void;
  onConnected: (machineId: string) => void;
};

export const START_NOTE =
  "The session starts at once, without the operator accepting. Sessions started from the app aren't recorded.";

/** The small window that takes the password (and FIELD ID). Mounted only while open. */
export function ConnectSheet({ machine, onClose, onConnected }: Props) {
  const [fieldId, setFieldId] = useState('');
  const [password, setPassword] = useState('');
  const [viewOnly, setViewOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const valid = password.length > 0 && (!!machine || isFieldId(fieldId));

  const connect = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const session = machine
        ? await connectToMachine(machine.id, password, !viewOnly)
        : await connectByFieldId(normaliseFieldId(fieldId), password, !viewOnly);
      if (session) onConnected(session.machineId);
    } catch (e) {
      setError(remoteErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <ModalSheet
      visible
      title={machine ? `Connect to ${machine.label}` : 'Connect by FIELD ID'}
      onClose={onClose}
      busy={busy}
      footer={
        <Button
          label={busy ? 'Connecting…' : 'Connect'}
          onPress={() => void connect()}
          disabled={!valid}
          loading={busy}
        />
      }
    >
      {!machine && (
        <Input
          label="FIELD ID"
          placeholder="482 915 307"
          value={fieldId}
          onChangeText={(v) => setFieldId(formatFieldId(v))}
          keyboardType="number-pad"
          autoComplete="off"
          editable={!busy}
          autoFocus
        />
      )}
      <PasswordInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => void connect()}
        editable={!busy}
        autoFocus={!!machine}
      />
      <Checkbox
        label="View only"
        description="No tapping or typing on the tablet."
        checked={viewOnly}
        onChange={setViewOnly}
        disabled={busy}
      />
      <Text variant="caption" color="muted">
        {START_NOTE}
      </Text>
      {!!error && <Text color="danger">{error}</Text>}
    </ModalSheet>
  );
}
