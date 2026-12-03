// Add a species to the visitor's shortlist for a place, or take it off. The shortlist lives in this browser.
import { useSyncExternalStore } from "react";
import { Button } from "@astryxdesign/core/Button";
import { localShortlist } from "../agent/shortlist";
import { Icon } from "@astryxdesign/core/Icon";
import type { WatchRow } from "../engine/types";
import { Bookmark, Check } from "./icons";

export function ShortlistButton({ row, place, placeName, year, compact = false }: { row: Pick<WatchRow, "id" | "name" | "common">; place: number; placeName: string; year: number; compact?: boolean }) {
  const items = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  const on = items.some((i) => i.species_id === row.id && i.place_id === place);
  return (
    <Button
      size="sm"
      variant={on ? "primary" : compact ? "ghost" : "secondary"}
      label={compact ? (on ? `Remove ${row.common ?? row.name} from your shortlist` : `Save ${row.common ?? row.name} to your shortlist`) : on ? "On your shortlist" : "Add to shortlist"}
      icon={compact ? <Icon icon={on ? Check : Bookmark} size="sm" /> : undefined}
      isIconOnly={compact}
      tooltip={compact ? (on ? "On your shortlist" : "Save to shortlist") : undefined}
      onClick={() =>
        on
          ? localShortlist.remove(row.id, place)
          : localShortlist.add({ species_id: row.id, name: row.name, common: row.common, place_id: place, place: placeName, as_of: year, note: null, added: new Date().toISOString() })
      }
    />
  );
}
