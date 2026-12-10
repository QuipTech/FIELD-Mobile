/** How a growing recording is cut into upload parts (Portal rules). */

export const MIN_PART = 5 * 1024 * 1024;
export const MAX_PART = 32 * 1024 * 1024;
export const MAX_PARTS = 2000;

/**
 * Bytes to send as the next part, or 0 to wait. Every part but the last is at least 5 MiB and at
 * most 32 MiB; `final` (the recording has stopped) lets the last part be any size.
 */
export function nextPartLength(unsent: number, final: boolean) {
  if (unsent <= 0) return 0;
  if (unsent >= MIN_PART) return Math.min(unsent, MAX_PART);
  return final ? unsent : 0;
}
