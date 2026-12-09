// One of the two simple rules' top lists, shown on the watch list beside the route graph's (queries/size_rule.cypher,
// queries/neighbour_rule.cypher): rank, species (everyday name first), group, and what the rule ranks it by, with a
// bar against number 1; once a past list is revealed, whether each was recorded in the ten years after.
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { RuleRow } from "../../lib/views";
import { Compare, GroupToken, Outcome, SpeciesName } from "./SpeciesList";

export function RuleList({ rows, rule, outcome }: {
  rows: RuleRow[];
  rule: "size" | "neighbour";
  /** after Reveal: the year each species arrived (absent = not recorded) and the window's last year */
  outcome?: { arrived: Map<number, number>; by: number };
}) {
  const max = rows[0]?.count || 1;
  const places = (n: number) => `${n} ${n === 1 ? "place" : "places"}`;
  return (
    <List hasDividers density="spacious">
      {rows.map((r, i) => (
        <ListItem
          key={r.id}
          itemKey={r.id}
          align="first-line"
          startContent={<span className={i < 3 ? "rank top" : "rank"}>{i + 1}</span>}
          label={<SpeciesName name={r.name} common={r.common} />}
          description={
            <VStack gap={1}>
              {r.common && <Text type="supporting" color="secondary"><i>{r.name}</i></Text>}
              <HStack gap={1.5} vAlign="center" wrap="wrap">
                <GroupToken group={r.group} fine={r.fine} />
                <Text type="supporting" color="secondary">{rule === "size" ? `in ${places(r.count)}` : `in ${places(r.count)} of the same region`}</Text>
              </HStack>
            </VStack>
          }
          endContent={outcome ? <Outcome year={outcome.arrived.get(r.id) ?? null} by={outcome.by} /> : <Compare score={r.count} max={max} rank={i + 1} />}
        />
      ))}
    </List>
  );
}
