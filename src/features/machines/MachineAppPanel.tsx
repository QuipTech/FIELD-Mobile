import { CheckCircle2, Tablet } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { Input } from '@/components/Input/Input';
import { PasswordInput } from '@/components/Input/PasswordInput';
import { ModalSheet } from '@/components/ModalSheet/ModalSheet';
import { Skeleton } from '@/components/Skeleton/Skeleton';
import { Text } from '@/components/Text/Text';
import { toast } from '@/components/Toast/store';
import { ErrorState } from '@/components/ErrorState/ErrorState';
import { formatDateTime } from '@/lib/date';
import { ApiError, errorMessage } from '@/lib/http';
import { formatFieldId, isFieldId, normaliseFieldId } from '@/features/remote/fieldId';
import { colors, fontFamily } from '@/theme';
import {
  useAddTablet,
  useAppConnection,
  useDisconnectApp,
  type AppConnection,
} from './appConnectionApi';

/** Machine app tab: the paired tablet, or a form to add one by FIELD ID and password (`machine.manage`). */
export function MachineAppPanel({
  machineId,
  canManage,
}: {
  machineId: string;
  canManage: boolean;
}) {
  const connection = useAppConnection(machineId);
  const disconnect = useDisconnectApp(machineId);
  const connected = connection.data?.connected;

  const confirmDisconnect = () =>
    Alert.alert(
      'Disconnect the tablet?',
      'It stops syncing with this machine until it is added again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () =>
            disconnect.mutate(undefined, {
              onSuccess: () => toast.show('Tablet disconnected.'),
              onError: (e) => toast.show(errorMessage(e)),
            }),
        },
      ],
    );

  if (connection.isPending) return <Skeleton height={120} />;
  if (connection.error && !connection.data) {
    return (
      <ErrorState
        error={connection.error}
        onRetry={() => void connection.refetch()}
        retrying={connection.isRefetching}
      />
    );
  }
  if (connected) {
    return (
      <Connected
        info={connection.data!}
        onDisconnect={canManage ? confirmDisconnect : undefined}
        busy={disconnect.isPending}
      />
    );
  }
  return <AddTabletCard machineId={machineId} canManage={canManage} />;
}

function addTabletError(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 403) return "You don't have permission to add a tablet.";
    if (e.status === 429) return 'Too many tries. Wait a moment and try again.';
    // The backend's own wording (wrong FIELD ID or password, already added) is the accurate one.
    if (e.status >= 400 && e.status < 500) return e.message;
  }
  return errorMessage(e);
}

function AddTabletCard(props: { machineId: string; canManage: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ gap: 12, alignItems: 'center' }}>
      <Tablet size={28} color={colors.brand} strokeWidth={1.8} />
      <Text style={{ fontFamily: fontFamily.medium }}>No tablet on this machine</Text>
      <Text variant="caption" color="muted" style={{ textAlign: 'center' }}>
        {props.canManage
          ? "Add this machine's tablet with the FIELD ID and password the FIELD machine app shows."
          : "Ask an admin to add this machine's tablet."}
      </Text>
      {props.canManage && <Button label="Add tablet" onPress={() => setOpen(true)} />}
      {open && <AddTabletSheet machineId={props.machineId} onClose={() => setOpen(false)} />}
    </Card>
  );
}

/** Takes the tablet's FIELD ID and password. Mounted only while open. */
function AddTabletSheet(props: { machineId: string; onClose: () => void }) {
  const add = useAddTablet(props.machineId);
  const [fieldId, setFieldId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const valid = isFieldId(fieldId) && password.length > 0;
  const submit = () => {
    if (!valid || add.isPending) return;
    setError(undefined);
    add.mutate(
      { fieldId: normaliseFieldId(fieldId), password },
      {
        onSuccess: () => {
          toast.show('Tablet added.');
          props.onClose();
        },
        onError: (e) => setError(addTabletError(e)),
      },
    );
  };
  return (
    <ModalSheet
      visible
      title="Add tablet"
      onClose={props.onClose}
      busy={add.isPending}
      footer={
        <Button
          label={add.isPending ? 'Adding…' : 'Add tablet'}
          onPress={submit}
          disabled={!valid}
          loading={add.isPending}
        />
      }
    >
      <Input
        label="FIELD ID"
        placeholder="482 915 307"
        value={fieldId}
        onChangeText={(v) => setFieldId(formatFieldId(v))}
        keyboardType="number-pad"
        autoComplete="off"
        editable={!add.isPending}
        autoFocus
      />
      <PasswordInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        editable={!add.isPending}
      />
      {!!error && <Text color="danger">{error}</Text>}
    </ModalSheet>
  );
}

function Connected(props: { info: AppConnection; onDisconnect?: () => void; busy: boolean }) {
  const d = props.info.device;
  const online = props.info.session?.tabletOnline;
  const rows = [
    ['FIELD ID', d?.fieldId?.replace(/(\d{3})(?=\d)/g, '$1 ')],
    ['Status', online === undefined ? 'Unavailable' : online ? 'Online' : 'Offline'],
    ['Serial', d?.serialNumber],
    ['Platform', d?.platform],
    ['App version', d?.appVersion],
    ['Paired', d?.pairedAt ? formatDateTime(d.pairedAt) : null],
  ] as const;
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <CheckCircle2 size={20} color={colors.success} strokeWidth={2} />
        <Text style={{ fontFamily: fontFamily.medium }}>Tablet connected</Text>
      </View>
      {rows.map(([label, value]) => (
        <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text color="muted">{label}</Text>
          <Text>{value || '—'}</Text>
        </View>
      ))}
      {props.onDisconnect && (
        <Button
          label="Disconnect"
          variant="danger"
          size="small"
          onPress={props.onDisconnect}
          loading={props.busy}
        />
      )}
    </Card>
  );
}
