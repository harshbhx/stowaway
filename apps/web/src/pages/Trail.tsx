// The agent's trail: every lookup and every answer the agent has made in this browser, kept in the Relate
// graph beside the records (engine/trail.ts, queries/trail/), read back here with Cypher. The pattern is
// Relate's cookbook recipe for tool-call provenance; the person can clear it, the agent can only read it.
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { MODELS } from "../agent/claude";
import { engine, useEngine, useTrail } from "../engine/client";
import { TRAIL_WRITES, type TrailAnswerRow } from "../engine/trail";
import { longDate } from "../lib/data";
import { plural } from "../lib/names";
import { AppPage } from "../ui/app/AppPage";
import { Chat, Lock, Trail as TrailIcon } from "../ui/icons";
import { A, Loader, Note } from "../ui/kit";
import { Pip } from "../ui/pip/Pip";
import { Cypher, QueryStrip } from "../ui/query";
import { Stats } from "../ui/Stats";
import { AnswerTrail } from "../ui/Trail";

const who = (a: Pick<TrailAnswerRow, "by" | "model">) => (a.by === "claude" ? (MODELS.find((m) => m.id === a.model)?.label ?? a.model ?? "Claude") : a.by === "mcp" ? "an MCP client" : "the built-in planner");

function ClearButton({ isDisabled }: { isDisabled: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      label={armed ? "Press again to clear it" : "Clear the trail"}
      variant={armed ? "primary" : undefined}
      isDisabled={isDisabled}
      onClick={() => (armed ? void engine.trail({ op: "clear" }).then(() => setArmed(false)) : setArmed(true))}
    />
  );
}

export function Trail() {
  const { info } = useEngine();
  const summary = useTrail<{ label: string; n: number }>("summary");
  const answers = useTrail<TrailAnswerRow>("answers", { limit: 25 });
  const tools = useTrail<{ tool: string; calls: number; rows: number; refused: number; acted: number }>("by_tool");
  const most = useTrail<{ kind: "place" | "species"; id: number; name: string; common: string | null; lookups: number }>("most_touched", { limit: 10 });
  const n = Object.fromEntries((summary.result?.rows ?? []).map((r) => [r.label, r.n])) as Record<string, number>;
  const empty = !n.ToolCall;
  const refused = (tools.result?.rows ?? []).reduce((a, t) => a + t.refused, 0);

  return (
    <AppPage
      title="The agent's trail"
      description="Every lookup the agent made in this browser, and every answer, kept in the Relate graph beside the records and read back here with Cypher. It stays between visits; Claude can read it, and only you can clear it."
      context={[
        { icon: Lock, label: "Only in this browser" },
        !!info && !!summary.result && !empty && { icon: TrailIcon, label: `${plural(n.Answer ?? 0, "answer")} and ${plural(n.ToolCall ?? 0, "lookup")} kept` },
      ]}
      actions={<><Button label="Ask a question" icon={<Icon icon={Chat} size="sm" />} href="/ask" /><ClearButton isDisabled={empty} /></>}
    >
      {!info || !summary.result ? (
        <VStack padding={6}><Loader title="Opening the graph and its trail" /></VStack>
      ) : empty ? (
        <VStack padding={6}>
          <EmptyState
            title="Nothing kept yet"
            headingLevel={2}
            description="Ask the agent a question. Each lookup it makes is kept here as a node in the graph, linked to the places and species it touched, and each answer is linked to the lookups it was written from."
            icon={<Pip mood="curious" size={80} />}
            actions={<Button variant="primary" label="Ask the agent" href="/ask" />}
          />
        </VStack>
      ) : (
        <VStack gap={0}>
          <Section dividers={["bottom"]} padding={4}>
            <Stats
              items={[
                { to: n.Answer ?? 0, label: "answers kept" },
                { to: n.ToolCall ?? 0, label: "lookups kept" },
                { to: refused, label: "lookups refused, kept with the reason" },
                { to: n.Session ?? 0, label: n.Session === 1 ? "session" : "sessions" },
              ]}
            />
          </Section>

          <Section dividers={["bottom"]} padding={4}>
            <VStack gap={3}>
              <Heading level={2}>Answers, newest first</Heading>
              {(answers.result?.rows ?? []).length === 0 && <Text color="secondary">Lookups are kept, but no answer yet: an answer is kept when it is written.</Text>}
              {(answers.result?.rows ?? []).map((a) => (
                <Card key={`${a.session}-${a.turn}`}>
                  <VStack gap={2}>
                    <Heading level={3}>{a.ask}</Heading>
                    <Text type="supporting" color="secondary">
                      Answered by {who(a)} on {longDate(new Date(a.ts).toISOString())}, in {(a.ms / 1000).toFixed(1)} s, from {plural(a.calls.length, "lookup")}: {a.calls.map((c) => c.name).join(", ") || "none"}.
                    </Text>
                    <AnswerTrail session={a.session} turn={a.turn} question={a.ask} />
                  </VStack>
                </Card>
              ))}
              <QueryStrip result={answers.result} />
            </VStack>
          </Section>

          <Section dividers={["bottom"]} padding={4}>
            <VStack gap={3}>
              <Heading level={2}>Each tool</Heading>
              <Text color="secondary">The cookbook's audit question: how often each tool ran, the rows its queries returned, how often it acted and how often it was refused.</Text>
              <div className="scroll-x" tabIndex={0}>
                <Table
                  idKey="tool"
                  density="compact"
                  data={(tools.result?.rows ?? []).map((t) => ({ ...t, rows: t.rows.toLocaleString("en") }))}
                  columns={[{ key: "tool", header: "Tool" }, { key: "calls", header: "Calls" }, { key: "rows", header: "Rows read" }, { key: "acted", header: "Acted" }, { key: "refused", header: "Refused" }]}
                />
              </div>
              <QueryStrip result={tools.result} />
            </VStack>
          </Section>

          <Section dividers={["bottom"]} padding={4}>
            <VStack gap={3}>
              <Heading level={2}>Looked at most</Heading>
              <List hasDividers density="compact">
                {(most.result?.rows ?? []).map((m) => (
                  <ListItem
                    key={`${m.kind}-${m.id}`}
                    label={m.kind === "place" ? <A href={`/watch?place=${m.id}&year=2023&group=all`}>{m.name}</A> : <A href={`/species?taxon=${m.id}&year=2023`}>{m.common ?? <i>{m.name}</i>}</A>}
                    description={<Text type="supporting" color="secondary">{m.kind === "place" ? "A place" : m.common ? <i>{m.name}</i> : "A species"}, touched by {plural(m.lookups, "lookup")}</Text>}
                  />
                ))}
              </List>
              <QueryStrip result={most.result} />
            </VStack>
          </Section>

          <Section padding={4}>
            <VStack gap={3}>
              <HStack gap={2} vAlign="center"><Icon icon={TrailIcon} size="sm" /><Heading level={2}>How it is kept</Heading></HStack>
              <Text color="secondary">
                After the recipe in Relate's cookbook, <A href="https://relatedb.ai/cookbook/tool-call-provenance/">tool-call provenance</A>. Each lookup is one statement: the ToolCall node, its HAS_CALL edge from the session and a TOUCHED edge to each place and species are kept together or not at all. A refused lookup is kept as rolled back, with its reason and no edges. Constraints hold the shape: one ToolCall per session and number (a node key), a whole-number time on every HAS_CALL. The agent's own query tool is read-only, so it can read the trail but never change it; the trail is not counted in the graph's size, and it is reset with the graph when the data changes.
              </Text>
              <Cypher code={TRAIL_WRITES.record_call} title="queries/trail/record_call.cypher" />
              <Note title="Only in this browser">The trail lives in the browser's own storage with the graph. Nothing in it is sent anywhere; an API key is never kept in it.</Note>
            </VStack>
          </Section>
        </VStack>
      )}
    </AppPage>
  );
}
