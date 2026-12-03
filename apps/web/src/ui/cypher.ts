// Cypher highlighting for Astryx's CodeBlock, which ships no Cypher grammar.
import { createCodeLanguage, type CodeLanguageToken } from "@astryxdesign/core/CodeBlock";

const RULES: [string, RegExp][] = [
  ["comment", /\/\/[^\n]*/y],
  ["string", /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/y],
  ["variable", /\$[A-Za-z_][A-Za-z0-9_]*/y],
  ["number", /\b\d+(?:\.\d+)?\b/y],
  ["keyword", /\b(?:OPTIONAL MATCH|ORDER BY|MATCH|WHERE|WITH|RETURN|LIMIT|UNWIND|CREATE|MERGE|DELETE|DETACH|SET|REMOVE|CALL|YIELD|AS|AND|OR|NOT|EXISTS|IS|NULL|IN|CASE|WHEN|THEN|ELSE|END|DISTINCT|DESC|ASC|SEARCH|SCORE|FOR|VECTOR|INDEX|FULLTEXT|POINT|CONSTRAINT|REQUIRE|UNIQUE|ON|EACH|OPTIONS)\b/y],
  ["function", /\b[a-z][A-Za-z0-9_.]*(?=\()/y],
  ["type", /(?<=:)[A-Z][A-Za-z_]*/y],
];

function tokenize(code: string): CodeLanguageToken[] {
  const out: CodeLanguageToken[] = [];
  let i = 0;
  scan: while (i < code.length) {
    for (const [type, re] of RULES) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m[0].length) {
        out.push({ type, start: i, end: i + m[0].length });
        i += m[0].length;
        continue scan;
      }
    }
    i += 1;
  }
  return out;
}

export const cypher = createCodeLanguage({ name: "Cypher", identifiers: ["cypher"], fileExtensions: ["cypher"], tokenize });
