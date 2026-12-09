import { ScrollView } from 'react-native';

import { Button } from '@/components/Button/Button';
import { Text } from '@/components/Text/Text';
import { useMachineControl } from '@/features/machineControl/useMachineControl';
import { SendFiles } from '@/features/tabletFiles/SendFiles';
import { SendList } from '@/features/tabletFiles/SendList';
import { styles } from './styles';

/**
 * Send files without leaving the session (a side panel: leaving the screen would end it). Stays
 * mounted when closed, so chosen files and a running send survive.
 */
export function FilesPanel(props: { machineId: string; open: boolean; onClose: () => void }) {
  const may = useMachineControl();
  return (
    <ScrollView
      style={[styles.filesPanel, !props.open && styles.hidden]}
      contentContainerStyle={styles.filesContent}
    >
      <Text variant="section">Send to tablet</Text>
      <SendFiles machineId={props.machineId} />
      {may.viewFiles && <SendList machineId={props.machineId} active={props.open} />}
      <Button label="Close" variant="ghost" onPress={props.onClose} />
    </ScrollView>
  );
}
