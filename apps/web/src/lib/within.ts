// A wait with an end. Relate answers in a few seconds, but a question asked while the tab's graph is busy (opening,
// or loading a year's routes) can wait behind that work; past a limit the visitor gets a plain line and can ask again.
// The work itself goes on in the worker, and its answer is kept for the next ask.

/** `p`, or after `ms` an Error with `message`. */
export function within<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    t = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(t));
}
