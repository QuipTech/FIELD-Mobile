// Native permissions and their prompts, read by app.config.js. Plain JS for the same reason.

/** @typedef {import('./app.environments').AppEnv} AppEnv */

const FACE_ID_PERMISSION = 'Allow $(PRODUCT_NAME) to use Face ID to sign you in.';
const MICROPHONE_PERMISSION =
  'Allow $(PRODUCT_NAME) to use the microphone so you can ask AI by voice and talk during a remote session.';
const CAMERA_PERMISSION =
  'Allow $(PRODUCT_NAME) to use the camera to scan asset tags and photograph machines.';

/** Native permissions and their prompts (the same in every environment). */
const PERMISSION_PLUGINS = [
  // Both set NSFaceIDUsageDescription; keep the wording identical.
  ['expo-secure-store', { faceIDPermission: FACE_ID_PERMISSION }],
  ['expo-local-authentication', { faceIDPermission: FACE_ID_PERMISSION }],
  'expo-font',
  [
    'expo-camera',
    {
      cameraPermission: CAMERA_PERMISSION,
      // Photos only; no video recording. (Voice questions add the microphone themselves.)
      recordAudioAndroid: false,
    },
  ],
  [
    'expo-image-picker',
    {
      photosPermission:
        'Allow $(PRODUCT_NAME) to attach photos to your Ask AI questions and set your profile photo.',
      cameraPermission: CAMERA_PERMISSION,
      // Not `false`: that blocks RECORD_AUDIO on Android, which voice questions need.
      microphonePermission: MICROPHONE_PERMISSION,
    },
  ],
  // Remote sessions: video from the tablet, and the microphone when the user turns it on.
  [
    '@config-plugins/react-native-webrtc',
    { cameraPermission: CAMERA_PERMISSION, microphonePermission: MICROPHONE_PERMISSION },
  ],
  [
    'expo-speech-recognition',
    {
      microphonePermission: MICROPHONE_PERMISSION,
      speechRecognitionPermission:
        'Allow $(PRODUCT_NAME) to turn your speech into text for Ask AI questions.',
    },
  ],
];

/**
 * Added by the WebRTC plugin but unused. Development builds keep it for the dev overlay.
 * @param {AppEnv} appEnv
 */
const blockedPermissions = (appEnv) =>
  appEnv === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW'];

module.exports = { PERMISSION_PLUGINS, blockedPermissions };
