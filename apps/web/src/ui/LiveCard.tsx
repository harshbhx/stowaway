// "Live: early signals since sealing": the daily GBIF check of the sealed forecast, on the judges and scorecard pages.
// The numbers come from /live-snapshot.json first and /api/live-score after (lib/live.ts); the page never waits for them.
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { fmt, longDate } from "../lib/data";
import { useLive } from "../lib/live";
import { A } from "./kit";
import { REPO } from "./Shell";

export function LiveCard() {
  const live = useLive();
  if (live === null) return null;
  if (live === undefined) return <Card><div className="live-card" aria-hidden="true"><Skeleton height={300} /></div></Card>;
  const when = longDate(live.ranAt);
  return (
    <Card>
      <section className="live-card" aria-labelledby="live-title">
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={3} id="live-title">Live: early signals since sealing</Heading>
            <Text type="supporting" color="secondary">
              Last ran on <time dateTime={live.ranAt}>{when}</time>{live.source === "daily" ? ", and it runs again every day" : ""}.
            </Text>
          </VStack>
          <Text as="p" type="large">
            <strong>{live.signals.toLocaleString("en")} signals</strong> among {live.picksChecked.toLocaleString("en")} sealed picks checked ({fmt((100 * live.signals) / live.picksChecked, 1)}%). A signal is a pick with a GBIF record in that country dated {live.since.slice(0, 4)} or later and none before.
          </Text>
          <ol className="live-list" aria-label="The five best-ranked signals">
            {live.best.map((s) => (
              <li key={s.gbif}>
                <VStack gap={1}>
                  <Text weight="medium">{s.species}</Text>
                  <Text type="supporting" color="secondary">
                    {s.place}, rank {s.rank} on its {s.list} list, first GBIF record {longDate(s.firstDate)}
                  </Text>
                  <A href={s.gbif} target="_blank" rel="noreferrer noopener">See these records on GBIF<span className="visually-hidden"> for {s.species} in {s.place} (opens a new tab)</span></A>
                </VStack>
              </li>
            ))}
          </ol>
          <HStack gap={4} wrap="wrap">
            <A href={`${REPO}/blob/main/results/LIVE-SCORE.md`} target="_blank" rel="noreferrer noopener">All signals, on GitHub (the list from the submission)</A>
          </HStack>
          <Text as="p" type="supporting" color="secondary">
            A GBIF record is a signal, not a confirmed first record; the real grading is in the 2030s.
          </Text>
        </VStack>
      </section>
    </Card>
  );
}
