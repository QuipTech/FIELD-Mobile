import type { CameraView as CameraViewType } from 'expo-camera';
import { Camera, CameraOff } from 'lucide-react-native';
import type { ReactNode, Ref } from 'react';
import { router } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';

import { BrandButton } from '@/components/BrandButton/BrandButton';
import { Text } from '@/components/Text/Text';
import { colors } from '@/theme';
import { expoCamera } from './nativeCamera';
import { styles } from './styles';

export type CameraHandle = CameraViewType;

export type CameraSurfaceProps = {
  /** "scan" reads QR / barcodes; "photo" is a plain preview for the shutter. */
  mode: 'scan' | 'photo';
  onBarcode?: (data: string) => void;
  cameraRef?: Ref<CameraHandle>;
  onReady?: () => void;
  /** Overlay drawn above the preview (scan frame, hint). */
  children?: ReactNode;
};

const BARCODE_TYPES = ['qr', 'code128', 'code39', 'datamatrix'] as const;

/** Rounded camera viewfinder with permission handling and a fallback when there's no camera. */
export function CameraSurface(props: CameraSurfaceProps) {
  return (
    <View style={styles.viewfinder}>
      {expoCamera ? (
        <LiveCamera {...props} />
      ) : (
        <Message
          icon={<CameraOff size={28} color={colors.onBrandMuted} strokeWidth={1.75} />}
          title="Camera not available"
          body="This build doesn't include the camera yet. Rebuild the app to use it."
        />
      )}
    </View>
  );
}

/** Closes the camera screen without answering the permission question. */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

function LiveCamera({ mode, onBarcode, cameraRef, onReady, children }: CameraSurfaceProps) {
  const { CameraView, useCameraPermissions } = expoCamera!;
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission) return null;
  if (!permission.granted) {
    const icon = <Camera size={28} color={colors.onBrandMuted} strokeWidth={1.75} />;
    // Not asked yet: explain why, then "Continue" opens the system prompt.
    if (permission.status === 'undetermined' && permission.canAskAgain) {
      return (
        <Message
          icon={icon}
          title="Camera"
          body={
            mode === 'scan'
              ? 'FIELD uses the camera to read asset tags.'
              : 'FIELD uses the camera to photograph machines for the log.'
          }
          action={{ label: 'Continue', onPress: () => void requestPermission() }}
          secondary={{ label: 'Not now', onPress: leave }}
        />
      );
    }
    // Refused or restricted: say so and point to Settings. Everything else in the app still works.
    return (
      <Message
        icon={icon}
        title="Camera access is off"
        body={
          mode === 'scan'
            ? 'To scan asset tags, turn on the camera for FIELD in Settings. You can also type the fleet number.'
            : 'To photograph machines, turn on the camera for FIELD in Settings.'
        }
        action={{ label: 'Open Settings', onPress: () => void Linking.openSettings() }}
        secondary={{ label: 'Not now', onPress: leave }}
      />
    );
  }

  return (
    <>
      <CameraView
        ref={cameraRef}
        style={styles.fill}
        facing="back"
        onCameraReady={onReady}
        barcodeScannerSettings={mode === 'scan' ? { barcodeTypes: [...BARCODE_TYPES] } : undefined}
        onBarcodeScanned={mode === 'scan' && onBarcode ? (r) => onBarcode(r.data) : undefined}
      />
      {children}
    </>
  );
}

function Message({
  icon,
  title,
  body,
  action,
  secondary,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.center}>
      {icon}
      <Text color="onAccent" style={styles.centerTitle}>
        {title}
      </Text>
      <Text variant="caption" color="onBrandMuted" style={styles.centerText}>
        {body}
      </Text>
      {action && (
        <BrandButton
          label={action.label}
          onPress={action.onPress}
          style={styles.permissionButton}
        />
      )}
      {secondary && (
        <Pressable
          onPress={secondary.onPress}
          accessibilityRole="button"
          accessibilityLabel={secondary.label}
          hitSlop={8}
          style={styles.secondaryAction}
        >
          <Text variant="caption" color="onBrandMuted">
            {secondary.label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
