import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { refreshAccess, useAccess } from '@/auth/access';
import { getApiSession, updateApiUser } from '@/auth/apiSession';
import type { CurrentUser } from '@/auth/useCurrentUser';
import { queryClient } from '@/lib/queryClient';
import { http } from '@/lib/http';
import type { AvatarFile } from './pickAvatar';

/** Team size (Backend API Reference §5). */

export const meKeys = {
  team: ['team', 'summary'] as const,
};

const page = z.object({ total: z.number() });

/** Organisation admins: how many people are on the account. */
export function useTeamSummary(enabled: boolean) {
  return useQuery({
    queryKey: meKeys.team,
    enabled,
    queryFn: async () => ({
      users: page.parse(await http.get('/team', { query: { pageSize: 1 } })).total,
    }),
  });
}

export type ProfilePatch = Partial<{
  firstName: string;
  lastName: string;
  phoneNumber: string;
  site: string;
  /** e.g. `en` or `en-AU`. */
  language: string;
}>;

const avatarResponse = z
  .union([
    z.object({ avatarUrl: z.string() }).loose(),
    z.object({ user: z.object({ avatarUrl: z.string() }).loose() }).transform((r) => r.user),
    z.object({ data: z.object({ avatarUrl: z.string() }).loose() }).transform((r) => r.data),
  ])
  .transform((r) => r.avatarUrl);

function setAvatarUrl(avatarUrl: string) {
  queryClient.setQueryData<CurrentUser>(['currentUser'], (user) =>
    user ? { ...user, avatarUrl } : user,
  );
  useAccess.setState((state) => ({
    profile: state.profile ? { ...state.profile, avatarUrl } : null,
  }));
}

/**
 * Replaces the profile photo (`POST /users/me/avatar`, multipart `file`).
 * TODO(api): confirm the field name and response; we read `avatarUrl` if it is returned and
 * otherwise pick it up from `/auth/me`.
 */
export function useUploadAvatar() {
  return useMutation({
    mutationFn: (file: AvatarFile) => {
      const form = new FormData();
      // React Native's FormData takes a file descriptor object for local files.
      form.append('file', file as never);
      return http.post('/users/me/avatar', form, { retry: false });
    },
    onSuccess: async (response) => {
      const parsed = avatarResponse.safeParse(response);
      if (parsed.success) {
        setAvatarUrl(parsed.data);
        const session = await getApiSession();
        if (session) await updateApiUser({ ...session.user, avatarUrl: parsed.data });
      }
      // Also stores the new avatarUrl in the API session (shown by Home, Me and the drawer).
      await refreshAccess();
    },
  });
}

/** Updates the profile (`PATCH /users/me`); only the fields sent change. */
export function useUpdateProfile(onSaved?: () => void) {
  return useMutation({
    mutationFn: (patch: ProfilePatch) => http.patch('/users/me', patch),
    onSuccess: async (_, patch) => {
      // Keep the displayed name current even when Cognito still has the sign-up name.
      const names = {
        ...(patch.firstName !== undefined ? { firstName: patch.firstName } : {}),
        ...(patch.lastName !== undefined ? { lastName: patch.lastName } : {}),
      };
      queryClient.setQueryData<CurrentUser>(['currentUser'], (user) =>
        user ? { ...user, ...names } : user,
      );
      useAccess.setState((state) => ({
        profile: state.profile ? { ...state.profile, ...patch } : null,
      }));
      const session = await getApiSession();
      if (session) await updateApiUser({ ...session.user, ...names });
      await refreshAccess();
      onSaved?.();
    },
  });
}
