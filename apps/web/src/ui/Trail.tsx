// The agent's trail where it is used: under each answer on Ask (what it was based on, read back from the
// graph and drawn), and in Ask's side panel (how much is kept). The full view is pages/Trail.tsx.
import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useTrail } from "../engine/client";
import type { TrailCallRow } from "../engine/trail";
import { plural } from "../lib/names";
import { A } from "./kit";
import { QueryStrip } from "./query";
import { TrailGraph } from "./TrailGraph";

/** "3 places and 50 species" for a set of lookups, each place or species counted once. */
export function touchedWords(rows: TrailCallRow[]): string {
  const seen = new Set(rows.flatMap((c) => c.touched.map((t) => `${t.kind}:${t.id}`)));
  const places = [...seen].filter((k) => k.startsWith("place:")).length;
  const species = seen.size - places;
  return [places && plural(places, "place"), species && plural(species, "species", "species")].filter(Boolean).join(" and ") || "no place or species";
}

/** Under an answer: it is kept, with the lookups it came from, and here they are, read back from the graph. */
export function AnswerTrail({ session, turn, question, open: startOpen = false }: { session: string; turn: number; question: string; open?: boolean }) {
  const { result, error } = useTrail<TrailCallRow>("answer_graph", { session, turn }, [session, turn]);
  const [open, setOpen] = useState(startOpen);
  if (error) return <Text type="supporting" color="secondary">This answer couldn't be read back from the trail: {error}</Text>;
  // an answer that needed no lookup (a question the planner couldn't read) has no trail to show
  if (!result || !result.rows.length) return null;
  const rows = result.rows;
  return (
    <div className="ask-trail">
      <Card padding={3} variant="muted">
        <Collapsible
          isOpen={open}
          onOpenChange={setOpen}
          trigger={
            <HStack gap={3} vAlign="center" wrap="wrap">
              <StatusDot variant="success" label="Kept in the graph" />
              <Text type="supporting" color="secondary">
                Kept in the graph: this answer is based on {plural(rows.length, "lookup")}, which touched {touchedWords(rows)}.
              </Text>
            </HStack>
          }
        >
          <VStack gap={3} paddingBlockStart={3}>
            <TrailGraph rows={rows} question={question} />
            <QueryStrip result={result} note="read back from the graph" />
            <Text type="supporting" color="secondary"><A href="/trail">Every answer the agent has kept</A></Text>
          </VStack>
        </Collapsible>
      </Card>
    </div>
  );
}

/** How much of the trail this browser keeps: one line and a way in. */
export function TrailSummary() {
  const { result } = useTrail<{ label: string; n: number }>("summary");
  const n = Object.fromEntries((result?.rows ?? []).map((r) => [r.label, r.n])) as Record<string, number>;
  const answers = n.Answer ?? 0;
  return (
    <VStack gap={2}>
      <Heading level={4} accessibilityLevel={2}>The agent's trail</Heading>
      <Text type="supporting" color="secondary">
        {answers
          ? `${plural(answers, "answer")} and ${plural(n.ToolCall ?? 0, "lookup")} kept in this browser's graph, linked to the places and species they touched. They stay between visits, and Claude can read them back.`
          : "Every lookup and every answer is kept in this browser's graph, linked to the places and species it touched, so you can check them later and Claude can read them back."}
      </Text>
      <div><Button size="sm" label="Open the trail" href="/trail" /></div>
    </VStack>
  );
}
