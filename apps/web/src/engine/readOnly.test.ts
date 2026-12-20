import { describe, expect, it } from "vitest";
import { codeOnly, isReadOnly } from "./readOnly";

describe("isReadOnly", () => {
  it("lets reads through and refuses writes", () => {
    expect(isReadOnly("MATCH (n) RETURN n LIMIT 5")).toBe(true);
    expect(isReadOnly("MATCH (n) DETACH DELETE n")).toBe(false);
    expect(isReadOnly("match (n) set n.x = 1")).toBe(false);
    expect(isReadOnly("UNWIND [1] AS x FOREACH (y IN [x] | MERGE (:Z {y: y}))")).toBe(false);
    expect(isReadOnly("LOAD CSV FROM 'file:///x.csv' AS row RETURN row")).toBe(false);
  });

  // A string with "//" in it (any URL) used to be read as the start of a comment, hiding the rest of the line.
  it("can't be fooled by a URL or // in a string", () => {
    expect(isReadOnly("WITH '//' AS s CREATE (:X {s: s}) RETURN s")).toBe(false);
    expect(isReadOnly("WITH 'https://example.org' AS u CREATE (:X {u: u}) RETURN u")).toBe(false);
    expect(isReadOnly('WITH "a\\"//" AS s MERGE (:X {s: s})')).toBe(false);
  });

  it("doesn't refuse a read for a word in a string, a quoted name or a comment", () => {
    expect(isReadOnly("MATCH (n {name: 'CREATE'}) RETURN n")).toBe(true);
    expect(isReadOnly("/* CREATE */ MATCH (n) RETURN count(n)")).toBe(true);
    expect(isReadOnly("MATCH (n) RETURN n.`SET` AS v // DELETE later")).toBe(true);
    expect(isReadOnly("MATCH (n) RETURN n.call AS c")).toBe(true);
  });

  it("allows only procedures Relate lists as reads", () => {
    expect(isReadOnly("CALL db.labels() YIELD label RETURN label")).toBe(true);
    expect(isReadOnly("CALL db.index.fulltext.queryNodes('taxon_name', 'aedes*') YIELD node RETURN node.name")).toBe(true);
    expect(isReadOnly("CALL db . schema . visualization()")).toBe(true);
    expect(isReadOnly("CALL { MATCH (n) RETURN n } RETURN count(*)")).toBe(true);
    expect(isReadOnly("CALL db.createLabel('X')")).toBe(false);
    expect(isReadOnly("CALL db.clearQueryCaches()")).toBe(false);
    expect(isReadOnly("CALL tx.setMetaData({a: 1})")).toBe(false);
    expect(isReadOnly("CALL `db.createLabel`('X')")).toBe(false);
    expect(isReadOnly("CALL /* hidden */ db.createProperty('x')")).toBe(false);
    expect(isReadOnly("CALL { CREATE (:X) }")).toBe(false);
  });

  it("refuses text whose string, quoted name or comment never closes", () => {
    expect(isReadOnly("MATCH (n) RETURN 'open")).toBe(false);
    expect(isReadOnly("MATCH (n) RETURN n /* open")).toBe(false);
    expect(isReadOnly("MATCH (n) RETURN n.`open")).toBe(false);
  });
});

describe("codeOnly", () => {
  it("blanks strings and comments, and marks quoted names", () => {
    expect(codeOnly("RETURN 'a', \"b\" // c")).toBe("RETURN  ,    ");
    expect(codeOnly("RETURN n.`a``b` /* x */")).toBe("RETURN n.\u00a7\u00a7  ");
  });
});
