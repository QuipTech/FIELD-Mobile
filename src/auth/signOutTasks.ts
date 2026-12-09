/**
 * Work that needs the API token, run before sign-out clears it. Features register here so the
 * auth module doesn't import them (and their native modules).
 */
type Task = () => Promise<unknown>;

const tasks = new Set<Task>();

export function onBeforeSignOut(task: Task) {
  tasks.add(task);
}

/** Never blocks sign-out: failures are ignored. */
export async function runBeforeSignOut() {
  await Promise.allSettled([...tasks].map((task) => task()));
}
