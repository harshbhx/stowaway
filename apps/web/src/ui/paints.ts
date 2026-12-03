// Container paints: the categorical colours. One per species group, one per method in a chart, and the
// colours of every scene. They never carry status: arrived, passed and caution have their own colours.
export type Paint = "cobalt" | "kelp" | "signal" | "mustard" | "magenta" | "sky" | "oxide" | "reefer";
/** Paints light enough that markings on them are painted in ink, not chalk. */
export const INK_ON: Paint[] = ["kelp", "signal", "mustard", "sky", "reefer"];
/** One paint per route group, used wherever a species' group is shown. */
export const GROUP_PAINT: Record<string, Paint> = { plants: "kelp", insects: "mustard", other: "sky" };
