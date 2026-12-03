import type { SeenRow, WatchRow } from "../engine/types";
import { Chip, Stamp } from "./kit";

export const GROUP_NAME: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };

/** One line on an arrivals board: its rank, the species, the places it would ride in from, its odds and
    (after Reveal) what happened. */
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
  const cls = ["brow", aside ? "aside-row" : "", revealed && arrived == null ? "miss" : ""].filter(Boolean).join(" ");
  return (
    <li>
      <button type="button" className={cls} aria-pressed={selected} onClick={onSelect}>
        <span className="brank">{rank ?? "–"}<span className="visually-hidden">{rank ? "" : there ? " already recorded here" : " possibly native"}</span></span>
        <span>
          <span className="bname sci">{row.name}</span>
          {row.common && <span className="bcommon">{row.common}</span>}
          <span className="bmeta">
            <Chip group={row.group}>{row.fine || GROUP_NAME[row.group]}</Chip>
            <span>in {row.spread} {row.spread === 1 ? "place" : "places"}</span>
            {row.possiblyNative && <Chip tone="warn">possibly native here</Chip>}
            {there && <Chip tone="warn">GBIF: {seen!.records.toLocaleString()} records in {country}</Chip>}
            {seen && !there && seen.checked && seen.scope && <Chip tone="clear">GBIF: none in {country}</Chip>}
          </span>
        </span>
        <span className="bfrom">
          {top.map((v, i) => (
            <span key={v.placeId}>{i > 0 && (i === top.length - 1 ? " and " : ", ")}<b>{v.place}</b> <span className="num">({v.since})</span></span>
          ))}
          {row.via.length > 3 && <> and {row.via.length - 3} more</>}
        </span>
        <span className="bodds">
          <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (row.score / max) * 100)}%` }} /></span>
          <span className="num">score {row.score.toFixed(3)}</span>
        </span>
        <span className="bout">{revealed ? <Stamp year={arrived} by={windowEnd} delay={stampDelay} /> : null}</span>
      </button>
    </li>
  );
}

/** The column names over a board's rows. Hidden from assistive tech: every row already reads in full. */
export function BoardCols({ outcome = "What happened" }: { outcome?: string }) {
  return (
    <div className="board-cols" aria-hidden="true">
      <span>Rank</span><span>Species</span><span>Riding in from</span><span>Odds</span><span>{outcome}</span>
    </div>
  );
}
