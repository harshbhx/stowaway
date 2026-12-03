// Label colours: the categorical colours (Linear's own label set). One per species group and one per method
// in a chart. They never carry status: arrived, passed and caution have their own colours.
export type Paint = "orange" | "teal" | "purple" | "blue" | "yellow" | "grey";
/** One colour per route group, used wherever a species' group is shown. */
export const GROUP_PAINT: Record<string, Paint> = { insects: "orange", plants: "teal", other: "purple" };
