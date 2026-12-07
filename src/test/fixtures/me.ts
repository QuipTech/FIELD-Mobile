import type { MeData, TeamSummary } from '@/features/me/data';

/** The M9 design's profile, for tests and previews. */
export const SAMPLE_ME: MeData = {
  site: 'Pit 4',
  offlineDocs: 12,
  pendingSync: 2,
  language: 'English',
};

export const SAMPLE_TEAM: TeamSummary = { users: 42, sites: 3 };
