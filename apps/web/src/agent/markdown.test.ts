// Answers render as React elements, with bold that holds italics, and only safe links.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createElement } from "react";
import { Markdown } from "./Markdown";

const html = (text: string) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Markdown, { text })));

describe("answer markdown", () => {
  it("keeps an italic name inside bold", () => {
    expect(html("**_x_ *Aedes albopictus* (Asian tiger mosquito) is number 1** of the insects")).toContain("<strong>_x_ <em>Aedes albopictus</em> (Asian tiger mosquito) is number 1</strong>");
    expect(html("***Aedes albopictus***")).toContain("<strong><em>Aedes albopictus</em></strong>");
  });
  it("renders lists with their numbering", () => {
    const out = html("Top:\n\n3. one\n4. two\n\n- a\n- b");
    expect(out).toContain('<ol start="3">');
    expect(out).toContain("<ul><li>a</li><li>b</li></ul>");
  });
  it("never renders HTML from the text, and drops unsafe links", () => {
    const out = html('<img src=x onerror=alert(1)> [click](javascript:alert(1)) [site](/watch?place=80) [gbif](https://www.gbif.org)');
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;img");
    expect(out).not.toContain("javascript:");
    expect(out).toContain('href="/watch?place=80"');
    expect(out).toContain('href="https://www.gbif.org/"');
  });
  it("renders a table, even right after a line of text", () => {
    const out = html("Four beetles stand out.\n| Rank | Beetle |\n|---|---|\n| 1 | Red palm weevil (*Rhynchophorus ferrugineus*) |\n| 8 | Sisal weevil |");
    expect(out).toContain("<p><span>Four beetles stand out.</span></p>");
    expect(out).toContain('<th scope="col">Rank</th>');
    expect(out).toContain("<td>Red palm weevil (<em>Rhynchophorus ferrugineus</em>)</td>");
    expect(out).not.toContain("|---|");
  });
  it("renders a list that follows a heading line in the same block", () => {
    const out = html("**What the routes show**\n- Almost every route is European.\n- Rates were low.");
    expect(out).toContain("<p><span><strong>What the routes show</strong></span></p>");
    expect(out).toContain("<ul><li>Almost every route is European.</li><li>Rates were low.</li></ul>");
  });
  it("keeps a pipe in ordinary text as text", () => {
    expect(html("a | b")).toContain("<p><span>a | b</span></p>");
  });
});
