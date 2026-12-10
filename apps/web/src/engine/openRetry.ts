// Opening the kept graph can fail for a moment because the page it replaces has not let go of the store yet.
// That is a lock error; it clears by itself, so try again a few times before giving up.

/** Waits between tries, in ms: about 2.5 s in all. */
export const LOCK_BACKOFF_MS = [100, 200, 400, 800, 1000];

/** True when the error says the store is held by something else (a previous page's worker, another tab). */
export function isLockError(err: unknown): boolean {
  if (!err || typeof err !== "object") return typeof err === "string" && /storage locked/i.test(err);
  const e = err as { name?: unknown; message?: unknown };
  return e.name === "RelateLocked" || (typeof e.message === "string" && /storage locked/i.test(e.message));
}

/** Run `open`; when it fails with a lock error, wait and try again per `waits`. Any other error, or the last
 *  lock error, is thrown. `sleep` is injected so a test need not wait. */
export async function openWithRetry<T>(
  open: () => Promise<T>,
  waits: readonly number[] = LOCK_BACKOFF_MS,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((go) => setTimeout(go, ms)),
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await open();
    } catch (err) {
      if (!isLockError(err) || i >= waits.length) throw err;
      await sleep(waits[i]);
    }
  }
}
