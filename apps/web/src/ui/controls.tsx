// The three questions every page asks: where, as of when, and which species.
import { Icon } from "@astryxdesign/core/Icon";
import { useMemo } from "react";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { YEARS, yearLabel, type PlaceRow } from "../lib/data";
import { Pin } from "./icons";

/** The place picker. As a `chip` (the question box's footer) it is a small borderless pin and the place's name. */
export function PlacePicker({ places, value, onChange, label = "Country or territory", chip }: { places: PlaceRow[]; value: number; onChange: (id: number) => void; label?: string; chip?: boolean }) {
  const options = useMemo(() => places.map((p) => ({ value: String(p.id), label: p.name, description: `${p.subregion}, ${p.records.toLocaleString()} records` })), [places]);
  return (
    <Selector
      label={label}
      options={options}
      value={String(value)}
      onChange={(v) => v && onChange(Number(v))}
      hasSearch
      searchPlaceholder="Search 267 places"
      {...(chip ? { isLabelHidden: true, variant: "ghost", size: "sm", startIcon: <Icon icon={Pin} size="sm" color="inherit" /> } as const : { width: "100%" })}
    />
  );
}

export function YearControl({ value, onChange, years = YEARS }: { value: number; onChange: (y: number) => void; years?: readonly number[] }) {
  return (
    <VStack gap={1.5}>
      <Text type="label" id="year-label">As of the end of</Text>
      <SegmentedControl label="As of the end of" value={String(value)} onChange={(v) => onChange(Number(v))} layout="fill" size="sm">
        {years.map((y) => <SegmentedControlItem key={y} value={String(y)} label={yearLabel(y)} />)}
      </SegmentedControl>
    </VStack>
  );
}

const GROUPS: [string, string][] = [["all", "All"], ["insects", "Insects"], ["plants", "Plants"], ["other", "Other"]];
export function GroupControl({ value, onChange }: { value: string | null; onChange: (g: string | null) => void }) {
  return (
    <VStack gap={1.5}>
      <Text type="label">Species</Text>
      <SegmentedControl label="Species group" value={value ?? "all"} onChange={(v) => onChange(v === "all" ? null : v)} layout="fill" size="sm">
        {GROUPS.map(([v, l]) => <SegmentedControlItem key={v} value={v} label={l} />)}
      </SegmentedControl>
    </VStack>
  );
}

/** A place picker's outline while the places load (a moment: index.html asks for them first): the same label and
 *  height, an empty field rather than a shimmer, so nothing moves or flickers when it arrives. */
export function PickerWait({ label }: { label: string }) {
  return (
    <div className="picker-wait" aria-hidden="true">
      <span className="picker-wait-label">{label}</span>
      <span className="picker-wait-field" />
    </div>
  );
}
