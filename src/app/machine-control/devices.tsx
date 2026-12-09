import { NoAccess } from '@/components/NoAccess/NoAccess';
import { DevicesScreen } from '@/features/machineControl/DevicesScreen';
import { useMachineControl } from '@/features/machineControl/useMachineControl';

export default function DevicesRoute() {
  const may = useMachineControl();
  if (!may.remote && !may.viewFiles) return <NoAccess />;
  return <DevicesScreen />;
}
