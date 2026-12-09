// "Follow this list": a link to the place's early-signals feed (worker/feeds.ts). A click copies the feed's address for a
// feed reader (it would otherwise open raw XML); the link itself still works from the context menu or a middle click.
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { useToast } from "@astryxdesign/core/Toast";
import { feedPath } from "../lib/feedLink";
import { FeedGlyph } from "./feedIcon";

export function FollowFeed({ place, name, size }: { place: number | null | undefined; name?: string | null; size?: "sm" }) {
  const toast = useToast();
  if (!place) return null;
  const url = `${location.origin}${feedPath(place)}`;
  return (
    <Button
      label="Follow this list"
      size={size}
      tooltip={`Early signals for ${name ?? "this place"} as an Atom feed. Click to copy its address: ${url}`}
      icon={<Icon icon={FeedGlyph} size={size} />}
      href={feedPath(place)}
      onClick={(e) => {
        e.preventDefault();
        navigator.clipboard.writeText(url).then(
          () => toast({ body: `Feed address copied: ${url}` }),
          () => toast({ body: url, type: "error" }),
        );
      }}
    />
  );
}
