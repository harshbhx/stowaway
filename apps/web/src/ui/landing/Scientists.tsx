// Checked by invasion scientists: two researchers' own words, a short list of what they found and what changed,
// and a link to the full text. Quiet on purpose: two pull quotes, no cards, no faces, no logos.
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { A, SiteHead } from "../kit";

const QUOTES = [
  { quote: "This is indeed an impressive visualisation tool.", who: "Dr Hanno Seebens, Justus-Liebig University Giessen, co-author of FirstRecords, the data STOWAWAY learns from" },
  { quote: "STOWAWAY looks a very interesting tool.", who: "Prof. Cang Hui, Stellenbosch University" },
];

const FOUND = [
  { found: "The map lit up countries that are not real sources for Germany.", changed: "The map now shades the places that feed each list.", by: "Found by Dr Seebens" },
  { found: "Species already recorded in Belgium were still on its list, under another name.", changed: "Every species is now looked up under its accepted name, and each country's GRIIS checklist is checked too.", by: "Found by Dr Tim Adriaens, INBO" },
  { found: "A forecast can only be checked once the years have passed.", changed: "So today's lists are sealed with a hash now and graded later.", by: "Prof. Hui's point" },
];

export function Scientists() {
  return (
    <section className="lsci" id="scientists" aria-labelledby="sci-h">
      <SiteHead split id="sci-h" title="Checked by invasion scientists">
        Seven researchers in six countries looked at the list for their own country and wrote back. Two let us quote them.
      </SiteHead>

      <div className="sci-quotes">
        {QUOTES.map((q) => (
          <figure key={q.quote} className="sci-fig">
            <blockquote className="sci-q"><p>{q.quote}</p></blockquote>
            <figcaption className="sci-by">{q.who}</figcaption>
          </figure>
        ))}
      </div>

      <div className="sci-found">
        <Heading level={3} id="sci-found-h">What they found, and what changed</Heading>
        <ul className="sci-list" aria-labelledby="sci-found-h">
          {FOUND.map((f) => (
            <li key={f.found}>
              <Text color="secondary">{f.found}</Text>
              <Text weight="medium">{f.changed}</Text>
              <Text type="supporting" color="secondary">{f.by}</Text>
            </li>
          ))}
        </ul>
      </div>

      <Text><A href="https://github.com/harshbhx/stowaway#what-invasion-scientists-said">Read what they said</A></Text>
    </section>
  );
}
