import { useIsFocused } from 'expo-router';

import { Text } from '@/components/Text/Text';
import { useAppConnection } from '@/features/machines/appConnectionApi';
import { ReceivedFiles } from '@/features/tabletFiles/ReceivedFiles';
import { SendFiles } from '@/features/tabletFiles/SendFiles';
import { SendList } from '@/features/tabletFiles/SendList';
import { Card } from '@/components/Card/Card';
import { RemoteAccessCard } from './RemoteAccessCard';
import { useMachineControl } from './useMachineControl';

/** Machine app tab, once a tablet is on the machine: remote access and files. */
export function MachineControlSection({ machineId, label }: { machineId: string; label: string }) {
  const may = useMachineControl();
  const focused = useIsFocused();
  const enabled = may.remote || may.sendFiles || may.viewFiles;
  // Presence changes often: keep checking while the tab is on screen.
  const connection = useAppConnection(machineId, focused && may.remote);
  if (!enabled || !connection.data?.connected) return null;
  // After a failed refresh the last answer may be stale, so don't claim "online".
  const online = !connection.error && connection.data.session?.tabletOnline === true;

  return (
    <>
      {may.remote && (
        <RemoteAccessCard
          machine={{ id: machineId, label }}
          online={online}
          hasFieldId={!!connection.data.device?.fieldId}
        />
      )}
      {may.sendFiles && (
        <Card>
          <Text variant="section">Send to tablet</Text>
          <SendFiles machineId={machineId} />
        </Card>
      )}
      {may.viewFiles && (
        <>
          <Text variant="label" color="muted">
            Sent to tablet
          </Text>
          <SendList machineId={machineId} active={focused} />
          <Text variant="label" color="muted">
            From tablet
          </Text>
          <ReceivedFiles machineId={machineId} />
        </>
      )}
    </>
  );
}
