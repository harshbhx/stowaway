// The headline numbers, read at build time from results/facts.json, which `python -m stowaway.facts` writes from the
// committed results and the store. Nothing here is typed by hand, so the docs home can't drift from the files.
import data from '../../../results/facts.json';

export type FactKey = keyof typeof data.facts;
export const facts = data.facts;
/** A fact as the docs show it (8.17, 79,621, PASS). */
export const shown = (k: FactKey): string => String(data.facts[k].shown);
/** A fact's value, for drawing. */
export const value = (k: FactKey): number => Number(data.facts[k].value);
