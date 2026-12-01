import { defaultStorage } from 'aws-amplify/utils';

import { env } from '@/lib/env';

/**
 * Call just before `signOut()`. Amplify opens Cognito's hosted-UI logout page whenever it recorded
 * a Google / Apple sign-in. With private browser sessions (signInWithProvider) there are no
 * browser cookies for that page to clear, and opening it shows iOS's "Wants to Use … to Sign In"
 * prompt and, when the app client's sign-out URL is wrong, Cognito's "Invalid request".
 * Forgetting that record makes `signOut()` revoke the refresh token and clear the tokens without
 * opening a browser. The key is Amplify v6's own: `CognitoIdentityServiceProvider.<clientId>.oauthSignIn`.
 */
export async function skipHostedUiSignOut(): Promise<void> {
  try {
    await defaultStorage.removeItem(
      `CognitoIdentityServiceProvider.${env.cognito.userPoolClientId}.oauthSignIn`,
    );
  } catch {
    // Worst case Amplify opens the logout page as before; signing out still works.
  }
}
