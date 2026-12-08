import { useState } from 'react';
import { Image, View } from 'react-native';

import { Text } from '@/components/Text/Text';
import type { Machine } from './data';
import { LogoPlaceholder } from './LogoPlaceholder';
import { styles } from './styles';

/** Machine photo, or our logo if there is none (or its signed URL has expired). */
export function MachineHero({ machine }: { machine: Machine }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (machine.photoUrl && machine.photoUrl !== failedUrl) {
    return (
      <Image
        source={{ uri: machine.photoUrl }}
        style={styles.heroImage}
        resizeMode="cover"
        accessibilityLabel={`Photo of ${machine.label}`}
        onError={() => setFailedUrl(machine.photoUrl)}
      />
    );
  }
  return (
    <View style={styles.hero}>
      <LogoPlaceholder width={190} style={styles.heroLogo} />
      <Text style={styles.heroTitle}>{machine.model}</Text>
      <Text variant="caption" color="inkMuted">
        No photo yet
      </Text>
    </View>
  );
}
