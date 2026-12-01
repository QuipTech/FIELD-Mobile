import { signOut } from 'aws-amplify/auth';

import { signOutUser } from '../flows';
import { skipHostedUiSignOut } from '../hostedUiSignOut';

const mockSteps: string[] = [];
jest.mock('aws-amplify/auth', () => ({ signOut: jest.fn(async () => mockSteps.push('signOut')) }));
jest.mock('aws-amplify/utils', () => ({
  defaultStorage: { removeItem: jest.fn(async (key: string) => mockSteps.push(`forget ${key}`)) },
}));
jest.mock('@/lib/queryClient', () => ({ queryClient: { clear: jest.fn() } }));
jest.mock('@/features/notifications/push', () => ({ unregisterPushDevice: jest.fn() }));
jest.mock('../apiSession', () => ({ endApiSession: jest.fn(), syncApiSession: jest.fn() }));

const KEY = 'CognitoIdentityServiceProvider.test-client.oauthSignIn';

beforeEach(() => {
  mockSteps.length = 0;
});

describe("sign-out without Cognito's logout page", () => {
  it("forgets Amplify's hosted-UI record before signing out", async () => {
    await signOutUser();
    // With the record gone, Amplify revokes and clears tokens without opening a browser, so no
    // iOS "Wants to Use … to Sign In" prompt and no Cognito "Invalid request" page.
    expect(mockSteps).toEqual([`forget ${KEY}`, 'signOut']);
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('never blocks sign-out if storage fails', async () => {
    const { defaultStorage } = jest.requireMock('aws-amplify/utils');
    defaultStorage.removeItem.mockRejectedValueOnce(new Error('storage unavailable'));
    await expect(skipHostedUiSignOut()).resolves.toBeUndefined();
  });
});
