import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';
import { LIFECYCLE, type MachineLifecycle } from './data';
import { LogoPlaceholder } from './LogoPlaceholder';

/**
 * The machine's cover photo (our logo if it has none, or the signed URL has expired), with a
 * lifecycle dot on the corner: green when active, amber before activation, grey when archived.
 */
export function MachineThumb({
  photoUrl,
  lifecycle,
  size = 56,
}: {
  photoUrl?: string;
  lifecycle?: MachineLifecycle;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const showPhoto = !!photoUrl && !failed;
  const dimmed = (lifecycle === 'archived' || lifecycle === 'sold') && styles.dimmed;
  const dot = lifecycle ? LIFECYCLE[lifecycle].dot : undefined;
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {showPhoto ? (
        <Image
          testID="machine-photo"
          source={{ uri: photoUrl }}
          style={[styles.photo, { width: size, height: size }, dimmed]}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <LogoPlaceholder width={size - 8} style={[{ width: size, height: size }, dimmed]} />
      )}
      {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: 12, backgroundColor: colors.fill },
  dimmed: { opacity: 0.5 },
  dot: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: colors.surface,
  },
});
