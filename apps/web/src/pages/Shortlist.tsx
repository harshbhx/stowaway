// The shortlist: the species a visitor decided to watch for, by place. It lives in this browser; it can be
// printed as a one-page briefing or downloaded as CSV, and each entry links back to its list and to the agent.
import { useMemo, useSyncExternalStore } from "react";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { localShortlist } from "../agent/shortlist";
import { download, shortlistCsv } from "../lib/csv";
import { plural, the } from "../lib/names";
import { AppPage } from "../ui/app/AppPage";
import { Bookmark, Download, Lock, Printer } from "../ui/icons";
import { Pip } from "../ui/pip/Pip";

export function Shortlist() {
  const items = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  const byPlace = useMemo(() => {
    const m = new Map<string, typeof items>();
    for (const it of items) m.set(it.place, [...(m.get(it.place) ?? []), it]);
    return [...m];
  }, [items]);
  return (
    <AppPage
      title="Your shortlist"
      description={
        <>
          <span className="screen-only">The species you chose to watch for, by place. Print it as a one-page briefing or download it to share it.</span>
          <span className="print-only">From STOWAWAY (stowaway.byharsh.cv), printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Each species is ranked by the routes into its place learned from first records up to 2023; most ranked species are never recorded within ten years. To report a sighting, contact your country's plant-protection office or environment agency.</span>
        </>
      }
      context={[
        { icon: Lock, label: "Kept in this browser only" },
        items.length > 0 && { icon: Bookmark, label: `${plural(items.length, "species", "species")} in ${plural(byPlace.length, "place")}` },
      ]}
      actions={
        <>
          <Button label="Print a briefing" icon={<Icon icon={Printer} size="sm" />} isDisabled={!items.length} onClick={() => window.print()} />
          <Button label="Download CSV" icon={<Icon icon={Download} size="sm" />} isDisabled={!items.length} onClick={() => download("stowaway-shortlist.csv", shortlistCsv(items))} />
        </>
      }
    >
      {items.length === 0 ? (
        <VStack padding={6}>
          <EmptyState
            title="Nothing saved yet"
            headingLevel={2}
            description={'Press the bookmark beside a species on your overview or any watch list, or ask the agent: "add the top three for India to my shortlist".'}
            icon={<Pip mood="curious" size={80} />}
            actions={<><Button variant="primary" label="Open your overview" href="/dashboard" /><Button label="Ask the agent" href="/ask" /></>}
          />
        </VStack>
      ) : (
        <VStack gap={0} className="short-page">
          {byPlace.map(([place, list]) => (
            <Section key={place} dividers={["bottom"]} padding={4}>
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                  <HStack gap={2} vAlign="center"><Heading level={2}>{place}</Heading><Text type="supporting" color="secondary" hasTabularNumbers>{plural(list.length, "species", "species")}</Text></HStack>
                  <span className="screen-only"><Link href={`/watch?place=${list[0].place_id}&year=2023&group=all`}>Open {the(place)}'s list</Link></span>
                </HStack>
                <div className="short-list">
                  <List hasDividers>
                    {list.map((it) => (
                      <ListItem
                        key={`${it.species_id}-${it.place_id}-${it.as_of}`}
                        label={it.common ?? <i>{it.name}</i>}
                        description={
                          <Text type="supporting" color="secondary">
                            {it.common && <><i>{it.name}</i>. </>}
                            {it.as_of === 2023 ? "On today's list" : `On the list as of ${it.as_of}`}{it.note ? `. ${it.note}` : ""}
                          </Text>
                        }
                        endContent={
                          <span className="row-actions">
                            <HStack gap={1}>
                              <Button size="sm" variant="ghost" label={`Ask why ${it.common ?? it.name} is on the list`} href={`/ask?q=${encodeURIComponent(`Why is ${it.common ? `the ${it.common}` : it.name} on ${the(place)}'s list?`)}`}>Why?</Button>
                              <Button size="sm" variant="ghost" label={`Remove ${it.name} for ${place}`} onClick={() => localShortlist.remove(it.species_id, it.place_id, it.as_of)}>Remove</Button>
                            </HStack>
                          </span>
                        }
                      />
                    ))}
                  </List>
                </div>
              </VStack>
            </Section>
          ))}
        </VStack>
      )}
    </AppPage>
  );
}
