import { View } from 'react-native';

import { Card } from '@/components/Card/Card';
import { Pill } from '@/components/Pill/Pill';
import { Text } from '@/components/Text/Text';
import { formatFieldId } from '@/features/remote/fieldId';
import type { McDevice } from './devicesApi';

export function DeviceCard({ device, onPress }: { device: McDevice; onPress: () => void }) {
  const { machine } = device;
  const about = [[machine.manufacturer, machine.model].filter(Boolean).join(' '), machine.site]
    .filter(Boolean)
    .join(' · ');
  const state = device.online ? 'Online' : 'Offline';
  return (
    <Card onPress={onPress} accessibilityLabel={`${machine.label}, ${state}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text variant="row" style={{ flex: 1 }} numberOfLines={1}>
          {machine.label}
        </Text>
        <Pill label={state} tone={device.online ? 'success' : 'muted'} />
      </View>
      {!!about && (
        <Text variant="caption" color="muted">
          {about}
        </Text>
      )}
      {!!device.fieldId && (
        <Text variant="caption" color="muted">
          FIELD ID {formatFieldId(device.fieldId)}
        </Text>
      )}
    </Card>
  );
}
