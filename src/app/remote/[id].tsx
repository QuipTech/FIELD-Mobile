import { router, useLocalSearchParams } from 'expo-router';

import { NoAccess } from '@/components/NoAccess/NoAccess';
import { useMachineControl } from '@/features/machineControl/useMachineControl';
import { useMachine } from '@/features/machines/api';
import { RemoteScreen } from '@/features/remote/RemoteScreen';

export default function RemoteRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { remote } = useMachineControl();
  const machine = useMachine(id).data;
  if (!remote) return <NoAccess />;
  return (
    <RemoteScreen
      machineId={id}
      label={machine?.label ?? 'Machine'}
      onClose={() => router.back()}
    />
  );
}
