/**
 * Turn what someone typed into a full-text query Relate accepts: every word must match, the last as a prefix.
 * Words are runs of letters and digits in any script: the index keeps "dorée" and "Forsskål" whole, so splitting
 * at the accent would find nothing.
 */
export function toFulltext(input: string): string | null {
  const words = input.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!words) return null;
  const last = words.pop()!;
  return [...words, `${last}*`].join(" AND ");
}
