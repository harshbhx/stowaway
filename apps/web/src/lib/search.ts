/** Turn what someone typed into a full-text query Relate accepts: every word must match, the last as a prefix. */
export function toFulltext(input: string): string | null {
  const words = input.toLowerCase().match(/[a-z0-9]+/g);
  if (!words) return null;
  const last = words.pop()!;
  return [...words, `${last}*`].join(" AND ");
}
