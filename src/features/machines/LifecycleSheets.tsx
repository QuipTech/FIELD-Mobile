import { useState } from 'react';

import { Button } from '@/components/Button/Button';
import { Input } from '@/components/Input/Input';
import { ModalSheet } from '@/components/ModalSheet/ModalSheet';
import { Text } from '@/components/Text/Text';
import { toast } from '@/components/Toast/store';
import { ApiError, errorMessage } from '@/lib/http';
import { useLifecycleAction, type LifecycleAction } from './lifecycleApi';

const COPY: Record<
  Exclude<LifecycleAction, 'activate'>,
  { title: string; body: string; confirm: string; done: string; danger?: boolean }
> = {
  deactivate: {
    title: 'Deactivate this machine?',
    body: "History stays but full features are hidden until it's activated again.",
    confirm: 'Deactivate',
    done: 'Machine deactivated.',
    danger: true,
  },
  archive: {
    title: 'Archive this machine?',
    body: 'It leaves your active fleet. Its records are kept.',
    confirm: 'Archive',
    done: 'Machine archived.',
    danger: true,
  },
  reactivate: {
    title: 'Reactivate this machine?',
    body: 'It comes back to your fleet. Activate it again for full features.',
    confirm: 'Reactivate',
    done: 'Machine reactivated.',
  },
  sell: {
    title: 'Mark as sold?',
    body: 'It leaves your fleet. Its records stay read-only.',
    confirm: 'Mark as sold',
    done: 'Machine marked as sold.',
    danger: true,
  },
};

function ActivateSheet(props: {
  visible: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalSheet
      visible={props.visible}
      title="Activate this machine?"
      onClose={props.onClose}
      busy={props.busy}
      footer={<Button label="Activate" onPress={props.onConfirm} loading={props.busy} />}
    >
      <Text color="muted">Active machines get full history, configuration, photos and AI.</Text>
    </ModalSheet>
  );
}

/**
 * Lifecycle buttons' confirmations: Activate asks for confirmation, the others ask for an
 * optional reason. `run(action)` opens the right sheet; render `sheets` once in the screen.
 */
export function useLifecycleActions(machineId: string) {
  const [open, setOpen] = useState<LifecycleAction | null>(null);
  const [reason, setReason] = useState('');
  const change = useLifecycleAction(machineId);
  const close = () => setOpen(null);

  const submit = (action: LifecycleAction, done: string) =>
    change.mutate(
      { action, ...(action !== 'activate' && { reason }) },
      {
        onSuccess: () => {
          close();
          setReason('');
          toast.show(done);
        },
        onError: (e) => {
          // 409: the state changed elsewhere; the lifecycle reloads either way.
          if (e instanceof ApiError && e.status === 409) close();
          toast.show(errorMessage(e));
        },
      },
    );

  const copy = open && open !== 'activate' ? COPY[open] : undefined;
  const busy = change.isPending;

  const sheets = (
    <>
      <ActivateSheet
        visible={open === 'activate'}
        busy={busy}
        onClose={close}
        onConfirm={() => submit('activate', 'Machine activated.')}
      />
      <ModalSheet
        visible={!!copy}
        title={copy?.title ?? ''}
        onClose={close}
        busy={busy}
        footer={
          copy && (
            <Button
              label={copy.confirm}
              variant={copy.danger ? 'danger' : 'primary'}
              onPress={() => submit(open!, copy.done)}
              loading={busy}
            />
          )
        }
      >
        <Text color="muted">{copy?.body}</Text>
        <Input
          label="Reason (optional)"
          value={reason}
          onChangeText={setReason}
          maxLength={500}
          multiline
          editable={!busy}
        />
      </ModalSheet>
    </>
  );

  return { run: setOpen, sheets, busy };
}
