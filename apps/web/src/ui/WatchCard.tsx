import { Badge } from "@astryxdesign/core/Badge";
import { Text } from "@astryxdesign/core/Text";
import type { SeenRow, WatchRow } from "../engine/types";
import { Stamp } from "./kit";

export const GROUP_NAME: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };

/** One species on a watch list: its rank, why it is there, and (after Reveal) what happened. */
export function WatchCard({
  row, rank, max, selected, onSelect, revealed, arrived, stampDelay, windowEnd, seen, country,
}: {
  row: WatchRow; rank: number | null; max: number; selected: boolean; onSelect: () => void;
  revealed: boolean; arrived: number | null; stampDelay: number; windowEnd?: number;
  /** GBIF evidence (Today's list only) and the country name to show with it */
  seen?: SeenRow; country?: string;
}) {
  const top = [...row.via].sort((a, b) => b.q - a.q).slice(0, 3);
  const there = !!seen && seen.records > 0;
  const aside = row.possiblyNative || there;
  const cls = ["wcard", aside ? "aside-row" : "", revealed && arrived == null ? "miss" : ""].filter(Boolean).join(" ");
  return (
    <li>
      <button type="button" className={cls} aria-pressed={selected} onClick={onSelect}>
        <span className="wrank">{rank ?? "·"}<span className="visually-hidden">{rank ? "" : there ? " already recorded here" : " possibly native"}</span></span>
        <span>
          <span className="wname">{row.name}</span>
          {row.common && <Text color="secondary"> · {row.common}</Text>}
          <span className="wmeta">
            <Badge label={row.fine || GROUP_NAME[row.group]} />
            <Badge label={`in ${row.spread} ${row.spread === 1 ? "place" : "places"}`} />
            {row.possiblyNative && <Badge variant="warning" label="possibly native here" />}
            {there && <Badge variant="warning" label={`GBIF: ${seen!.records.toLocaleString()} records in ${country}`} />}
            {seen && !there && seen.checked && seen.scope && <Badge variant="success" label={`GBIF: none in ${country}`} />}
          </span>
          <span className="wvia">
            Strongest routes from {top.map((v, i) => (
              <span key={v.placeId}>{i > 0 && (i === top.length - 1 ? " and " : ", ")}<b>{v.place}</b> <span className="num">({v.since})</span></span>
            ))}
            {row.via.length > 3 && <> and {row.via.length - 3} more</>}
          </span>
        </span>
        <span className="wside">
          {revealed ? <Stamp year={arrived} by={windowEnd} delay={stampDelay} /> : (
            <>
              <span className="num" style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>score {row.score.toFixed(3)}</span>
              <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (row.score / max) * 100)}%` }} /></span>
            </>
          )}
        </span>
      </button>
    </li>
  );
}
