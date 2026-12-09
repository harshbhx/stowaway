// What to do if you think you've seen a species from a list: the one action a newcomer can take,
// modelled on New Zealand's biosecurity pages (note it, photograph it, leave it, report it).
// Used on a species' page; the wording lives here once.
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { A } from "./kit";

const STEPS = ["Note where and when you saw it.", "Take a clear photo, with something for scale.", "Leave it where it is, so you don't spread it."];

export function SeenOne({ name }: { name?: string }) {
  const id = name ? "seen-sp-h" : "seen-h";
  return (
    <Card>
      <section aria-labelledby={id}>
        <VStack gap={3}>
          <Heading level={4} accessibilityLevel={2} id={id}>{name ? `Think you've seen ${name}?` : "Think you've seen one?"}</Heading>
          <ol className="seen-steps">{STEPS.map((s) => <li key={s}><Text>{s}</Text></li>)}</ol>
          <Text color="secondary">Then tell your country's plant-protection office (find yours on the <A href="https://www.ippc.int/en/countries/">IPPC country pages</A>) or its environment agency. You can also share the photo on <A href="https://www.inaturalist.org">iNaturalist</A>, where people help name it.</Text>
        </VStack>
      </section>
    </Card>
  );
}
