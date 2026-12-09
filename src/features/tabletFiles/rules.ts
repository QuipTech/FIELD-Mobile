/** The server's limits for one send, checked before uploading. */

export const MAX_FILES = 32;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_SEND_BYTES = 20 * 1024 * 1024;
const MAX_NAME = 200;

export type SendFile = { uri: string; name: string; type: string; size: number };

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

/** A name Windows accepts. */
export function windowsName(name: string): string {
  let safe = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '');
  if (safe.length > MAX_NAME) {
    const dot = safe.lastIndexOf('.');
    const ext = dot > 0 ? safe.slice(dot).slice(0, 20) : '';
    safe = safe.slice(0, MAX_NAME - ext.length) + ext;
  }
  if (!safe) return 'file';
  return RESERVED.test(safe) ? `_${safe}` : safe;
}

/** Windows-safe names that differ from each other (Windows ignores case). */
export function withSafeNames(files: SendFile[]): SendFile[] {
  const used = new Set<string>();
  return files.map((file) => {
    const safe = windowsName(file.name);
    const dot = safe.lastIndexOf('.');
    const [stem, ext] = dot > 0 ? [safe.slice(0, dot), safe.slice(dot)] : [safe, ''];
    let name = safe;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${stem} (${n})${ext}`;
    used.add(name.toLowerCase());
    return { ...file, name };
  });
}

/** Why these files can't be sent; undefined when they can. */
export function sendProblem(files: SendFile[]): string | undefined {
  if (files.length > MAX_FILES) return `Send up to ${MAX_FILES} files at a time.`;
  const empty = files.find((f) => f.size <= 0);
  if (empty) return `${empty.name} is empty.`;
  const large = files.find((f) => f.size > MAX_FILE_BYTES);
  if (large) return `${large.name} is over 5 MB.`;
  const total = files.reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_SEND_BYTES) return 'One send can be up to 20 MB in total.';
  return undefined;
}
