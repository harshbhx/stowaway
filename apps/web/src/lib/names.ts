// Place names as they read inside a sentence. Titles, lists and menus show the bare name ("United
// Kingdom"); a sentence needs the article some names take in English ("species reach the United Kingdom").

/** Names in the graph that take "the" without following one of the patterns below. */
const TAKES_THE = new Set([
  "Aegean", "Azores", "Bahamas", "Chagos Archipelago", "Comoros", "Galapagos", "Gambia", "Isle of Man", "Maldives", "Netherlands",
  "Philippines", "Seychelles",
]);

/** "1 place", "3 places", "1,204 rows": a count and its noun. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** "the United Kingdom", "the Canary Islands", "the Czech Republic"; "India" and "Christmas Island" stay as they are. */
export function the(name: string): string {
  const takes =
    TAKES_THE.has(name) ||
    name.startsWith("United ") ||
    name.includes("Republic") ||
    (/Islands( \(.+\))?$/.test(name) && !name.startsWith("South Georgia"));
  return takes ? `the ${name}` : name;
}

/** "the Netherlands'", "Spain's", "the United Kingdom's": the possessive of a place as it reads in a sentence. */
export function possessive(name: string): string {
  const x = the(name);
  return x.endsWith("s") ? `${x}'` : `${x}'s`;
}
