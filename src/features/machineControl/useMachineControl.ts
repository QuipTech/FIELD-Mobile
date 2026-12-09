import { useAccess } from '@/auth/access';
import { useRole } from '@/auth/useRole';

/** What the user may do with a machine's tablet. All off unless the account has the feature. */
export function useMachineControl() {
  const enabled = useAccess((s) => s.machineControlEnabled);
  const { can } = useRole();
  return {
    remote: enabled && can('mc.remote'),
    sendFiles: enabled && can('mc.deliver'),
    manageDevices: enabled && can('mc.manage_devices'),
    viewFiles: enabled && can('mc.view'),
  };
}
