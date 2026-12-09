import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';

import { startAccessSync } from '@/auth/access';
import { configureAmplify } from '@/auth/amplify';
import { registerApiTokenProvider } from '@/auth/apiSession';
import { startBiometricSync } from '@/auth/biometrics';
import { signOutUser } from '@/auth/flows';
import { runAuth } from '@/auth/runAuth';
import { hydrateSession, listenForAuthEvents, useSession } from '@/auth/session';
import { startPushSync } from '@/features/notifications/push';
import { configureForegroundPush, usePushResponses } from '@/features/notifications/pushResponses';
import { hydrateOnboarding, useOnboarding } from '@/features/onboarding/onboardingStorage';
import { BrandSplash } from '@/features/splash/BrandSplash';
import { startOutboxSync } from '@/offline/sync';
import { AppProviders } from '@/providers/AppProviders';
import { hydrateThemePreference, useAppFonts, useNavigationOptions } from '@/theme';

/** Signed-in screens pushed over the tabs (header with back button, no tab bar). */
const DETAIL_SCREENS = {
  'edit-profile': 'Edit profile',
  faq: 'Frequently asked questions',
  'privacy-policy': 'Privacy policy',
  terms: 'Terms of service',
  cases: 'Cases',
  'offline-sync': 'Offline & sync',
  'ai-history': 'AI history',
  'ai-review/[id]': 'Flagged answer',
  'case/[id]': 'Case', // the screen sets "#1042 …"
  'new-case': 'New case',
  'add-machine': 'Add machine',
  team: 'Team & roles',
  'delete-account': 'Delete account',
  'team-invite': 'Invite',
  'machine-control/devices': 'Devices',
  'notifications/index': 'Notifications',
  // Platform admin (QuipTech staff).
  'admin/users': 'Users',
  'admin/roles/index': 'Roles & permissions',
  'admin/roles/[id]': 'Role',
  'admin/audit-log': 'Audit log',
  'admin/demo-requests/index': 'Demo requests',
  'admin/demo-requests/[id]': 'Demo request',
  'admin/ai-configuration': 'AI configuration',
  'admin/machine-library/index': 'Machine library',
  'admin/machine-library/[id]': 'Machine model',
  'admin/machine-groups/index': 'Machine groups',
  'admin/machine-groups/[id]/index': 'Machine group',
  'admin/machine-groups/[id]/add-machines': 'Add machines',
  // The machine screens set their own titles.
  'machine/[id]/index': 'Machine',
  'machine/[id]/history': 'History',
  'machine/[id]/configuration': 'Configuration',
  'machine/[id]/manuals': 'Manuals',
  'document/[id]': 'Document',
  'knowledge/brand/[id]': 'Knowledge',
  'knowledge/category/[id]': 'Category',
  'knowledge/read/[id]': 'Document',
  'machine/[id]/compare': 'Compare snapshots',
  'machine/[id]/edit': 'Edit machine',
  'machine/[id]/delete': 'Delete machine',
  'machine/[id]/system/[systemId]': 'Components',
};

/** Camera screens cover the whole app and draw their own top bar. */
const CAMERA_SCREEN = {
  headerShown: false,
  presentation: 'fullScreenModal',
  animation: 'slide_from_bottom',
} as const;
const BARE = { headerShown: false } as const;
/** Landscape, and no swipe-back: swipes belong to the tablet's screen. */
const REMOTE_SCREEN = {
  headerShown: false,
  orientation: 'landscape',
  gestureEnabled: false,
} as const;
const FADE = { headerShown: false, animation: 'fade' } as const;

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureAmplify();
configureForegroundPush();

export default function RootLayout() {
  return (
    <AppProviders>
      <RootStack />
    </AppProviders>
  );
}

function RootStack() {
  const { loaded, error } = useAppFonts();
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  const status = useSession((s) => s.status);
  const onboardingSeen = useOnboarding((s) => s.seen);
  const nav = useNavigationOptions();
  // Wait for fonts, the theme setting, the onboarding flag and the stored session, so the first
  // screen is right.
  const ready =
    (loaded || !!error) && themeLoaded && onboardingSeen !== null && status !== 'unknown';
  // A tapped push opens its screen once the signed-in app is showing.
  usePushResponses(ready && status === 'signedIn');

  useEffect(() => {
    // API requests carry the API session's token; if it can't be renewed, sign out.
    registerApiTokenProvider(() => runAuth(signOutUser));
    hydrateThemePreference().finally(() => setThemeLoaded(true));
    hydrateOnboarding();
    hydrateSession();
    const stopAccess = startAccessSync();
    const stopBiometrics = startBiometricSync();
    const stopOutbox = startOutboxSync();
    const stopPush = startPushSync();
    const stopAuth = listenForAuthEvents();
    return () => {
      stopAccess();
      stopBiometrics();
      stopOutbox();
      stopPush();
      stopAuth();
    };
  }, []);

  // BrandSplash hides the native splash once laid out, then fades when ready.
  // Signed-out users land on onboarding the first time, then on sign-in (the first available
  // screen when `index` is guarded).
  return (
    <>
      {ready && (
        <Stack screenOptions={{ ...nav.stack, orientation: 'portrait_up' }}>
          <Stack.Protected guard={status === 'signedIn'}>
            <Stack.Screen name="(tabs)" options={BARE} />
            {Object.entries(DETAIL_SCREENS).map(([name, title]) => (
              <Stack.Screen key={name} name={name} options={nav.header(title)} />
            ))}
            <Stack.Screen name="scan" options={CAMERA_SCREEN} />
            <Stack.Screen name="capture" options={CAMERA_SCREEN} />
            <Stack.Screen name="capture-photo" options={CAMERA_SCREEN} />
            <Stack.Screen name="knowledge/search" options={FADE} />
            <Stack.Screen name="remote/[id]" options={REMOTE_SCREEN} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'profileRequired'}>
            <Stack.Screen name="complete-profile" options={BARE} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'}>
            <Stack.Protected guard={!onboardingSeen}>
              <Stack.Screen name="onboarding" options={FADE} />
            </Stack.Protected>
            <Stack.Screen name="sign-in" options={FADE} />
            <Stack.Screen name="register" options={nav.authHeader('Create account')} />
            <Stack.Screen name="forgot-password" options={nav.backOnly} />
            <Stack.Screen name="reset-code" options={BARE} />
            <Stack.Screen name="new-password" options={BARE} />
            <Stack.Screen name="verify-email" options={BARE} />
            <Stack.Screen name="two-factor" options={nav.authHeader('Verify it’s you')} />
          </Stack.Protected>
          {/* Google/Apple return links (Android delivers them as deep links). Must stay after the
              guarded groups: a signed-out launch redirects to the FIRST available screen. */}
          <Stack.Screen name="auth/[step]" options={{ headerShown: false, animation: 'none' }} />
        </Stack>
      )}
      {!splashDone && <BrandSplash ready={ready} onFinish={finishSplash} />}
    </>
  );
}
