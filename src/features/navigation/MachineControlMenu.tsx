import type { Href } from 'expo-router';
import { RadioTower } from 'lucide-react-native';

import { useMachineControl } from '@/features/machineControl/useMachineControl';
import { DrawerRow, DrawerSection } from './DrawerParts';

/** Drawer: Machine Control → Devices, for accounts that have it. */
export function MachineControlMenu(props: { pathname: string; go: (href: Href) => () => void }) {
  const may = useMachineControl();
  if (!may.remote && !may.viewFiles) return null;
  return (
    <DrawerSection title="Machine Control">
      <DrawerRow
        icon={RadioTower}
        label="Devices"
        selected={props.pathname.startsWith('/machine-control')}
        onPress={props.go('/machine-control/devices')}
      />
    </DrawerSection>
  );
}
