export type MeData = {
  site: string;
  offlineDocs: number;
  pendingSync: number;
  language: string;
};

/** Admin-only: who is on the account. */
export type TeamSummary = { users: number; sites?: number };
