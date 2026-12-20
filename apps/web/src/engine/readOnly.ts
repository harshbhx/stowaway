// Is a Cypher statement a read? The engine room's console, the agent's run_cypher (in the tab, and on the hosted
// MCP server, where every client shares one graph) and profiling run only statements that pass this.
//
// The text is read the way Relate's lexer reads it: strings, quoted names and comments are set aside first, so a
// URL in a string ('https://…') can't hide a CREATE after it, and a word inside a string or a comment can't refuse
// a read. A procedure call must name a procedure Relate lists as a read; anything else is refused.

const WRITE = /\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|LOAD\s+CSV|FOREACH)\b/i;

/** The procedures Relate lists with mode READ (SHOW PROCEDURES), and two that only describe the database.
 *  parity.test.ts checks this against Relate: every READ one is here, and no WRITE one is. */
export const READ_PROCEDURES: ReadonlySet<string> = new Set([
  "db.awaitIndex", "db.awaitIndexes", "db.index.fulltext.awaitEventuallyConsistentIndexRefresh", "db.index.fulltext.listAvailableAnalyzers",
  "db.index.fulltext.queryNodes", "db.index.fulltext.queryRelationships", "db.index.vector.queryNodes", "db.index.vector.queryRelationships",
  "db.info", "db.labels", "db.ping", "db.prepareForReplanning", "db.propertyKeys", "db.relationshipTypes",
  "db.schema.nodeTypeProperties", "db.schema.relTypeProperties", "db.schema.visualization", "db.stats.retrieve",
  "dbms.components", "dbms.info",
].map((n) => n.toLowerCase()));

/** A quoted name (`like this`) in the code: a word character can't follow CALL as a procedure name through it. */
const QUOTED_NAME = "\u00a7";

/** The statement with its strings and comments blanked and its quoted names replaced by a marker, or null when a
 *  string, name or comment never closes (Relate refuses those anyway; so does this). */
export function codeOnly(text: string): string | null {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === "/" && next === "/") {
      const end = text.indexOf("\n", i);
      i = end < 0 ? text.length : end;
      out += " ";
    } else if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return null;
      i = end + 2;
      out += " ";
    } else if (c === "'" || c === '"' || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" && c !== "`" ? 2 : 1;
      if (j >= text.length) return null;
      i = j + 1;
      out += c === "`" ? QUOTED_NAME : " ";
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

const CALL = /(?<![.\w])CALL\b\s*([A-Za-z_]\w*(?:\s*\.\s*[A-Za-z_]\w*)*|\{)?/gi;

export function isReadOnly(text: string): boolean {
  const code = codeOnly(text);
  if (code === null || WRITE.test(code)) return false;
  for (const m of code.matchAll(CALL)) {
    const target = m[1];
    if (target === "{") continue; // a subquery: its body is checked with the rest
    if (!target || !READ_PROCEDURES.has(target.replace(/\s+/g, "").toLowerCase())) return false;
  }
  return true;
}
