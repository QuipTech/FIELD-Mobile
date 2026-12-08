import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

const wordmark = require('../../../assets/logo-wordmark.png');

/** Stands in for a machine photo: the QuipTech FIELD wordmark on white (the artwork's ground). */
export function LogoPlaceholder({
  width,
  style,
}: {
  /** Drawn width of the logo; its height follows the artwork. */
  width: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      testID="logo-placeholder"
      style={[styles.tile, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image
        source={wordmark}
        style={{ width, height: (width * 145) / 427 }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.onAccent, // white in every theme, like the logo's own background
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderRadius: 12,
  },
});
