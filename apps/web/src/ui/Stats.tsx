// A row of numbers, each with what it counts: Astryx cards in a grid that reflows on small screens.
import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CountUp } from "../fx/CountUp";

export interface StatProps {
  label: ReactNode;
  /** a number to count up to, or … */
  to?: number;
  decimals?: number;
  suffix?: string;
  /** … anything else to show as the figure */
  value?: ReactNode;
  /** an outcome that came true (arrived, passed): the figure turns green */
  good?: boolean;
}

export function Stat({ label, to, decimals, suffix, value, good, i = 0 }: StatProps & { i?: number }) {
  return (
    <Card height="100%">
      <VStack gap={1}>
        <span className={good ? "stat-n good" : "stat-n"}>{to != null ? <CountUp to={to} decimals={decimals} suffix={suffix} delay={0.15 + i * 0.08} /> : value}</span>
        <Text type="supporting">{label}</Text>
      </VStack>
    </Card>
  );
}

export function Stats({ items }: { items: StatProps[] }) {
  return <Grid columns={{ minWidth: 180, max: items.length }} gap={3}>{items.map((s, i) => <Stat key={i} {...s} i={i} />)}</Grid>;
}
