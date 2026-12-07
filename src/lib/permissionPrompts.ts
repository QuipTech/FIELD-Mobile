import { Alert, Linking } from 'react-native';

export type PermissionKind = 'camera' | 'photos' | 'microphone' | 'notifications' | 'biometrics';

const COPY: Record<PermissionKind, { title: string; body: string }> = {
  camera: {
    title: 'Camera access is off',
    body: 'FIELD needs the camera to scan asset tags and photograph machines. You can turn it on in Settings.',
  },
  photos: {
    title: 'Photo access is off',
    body: 'FIELD needs your photos to attach them. You can turn it on in Settings.',
  },
  microphone: {
    title: 'Microphone access is off',
    body: 'FIELD needs the microphone and speech recognition to type what you say. You can turn them on in Settings.',
  },
  notifications: {
    title: 'Notifications are off',
    body: 'Turn on notifications for FIELD in Settings to get alerts about your cases and machines.',
  },
  biometrics: {
    title: 'Face ID or fingerprint is off for FIELD',
    body: 'Allow FIELD to use Face ID or your fingerprint in Settings to sign in with it.',
  },
};

/**
 * Shown after the system has refused (or can't ask again for) a permission: a short explanation
 * and a way to Settings. Never blocks anything else: "Not now" just closes it.
 */
export function explainPermissionDenied(kind: PermissionKind) {
  const { title, body } = COPY[kind];
  Alert.alert(title, body, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => void Linking.openSettings() },
  ]);
}

/** Face ID / biometric failures that mean the person (or their device policy) said no. */
export const isBiometricPermissionError = (error: unknown) =>
  error instanceof Error &&
  /denied|not.?allowed|permission|not authorized|restricted/i.test(error.message);
