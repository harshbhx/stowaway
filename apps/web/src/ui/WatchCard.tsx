import type { SeenRow, WatchRow } from "../engine/types";
import { Chip, Stamp } from "./kit";

export const GROUP_NAME: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };

/** One line on an arrivals board: its rank, the species, the places it would ride in from, how it compares
    with number 1 and (after Reveal) what happened. */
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
          <SpeciesName name={row.name} common={row.common} />
          <span className="bmeta">
            <Chip group={row.group}>{row.fine || GROUP_NAME[row.group]}</Chip>
            <span>already in {row.spread} {row.spread === 1 ? "place" : "places"}</span>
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
          <span className="visually-hidden">{Math.round((row.score / max) * 100)}% as likely as number 1</span>
        </span>
        <span className="bout">{revealed ? <Stamp year={arrived} by={windowEnd} delay={stampDelay} /> : null}</span>
      </button>
    </li>
  );
}

/** A species as a newcomer reads it: the everyday name first when there is one, the scientific name under it. */
export function SpeciesName({ name, common }: { name: string; common: string | null }) {
  return common ? (
    <>
      <span className="bname">{common}</span>
      <span className="bcommon sci">{name}</span>
    </>
  ) : (
    <span className="bname sci">{name}</span>
  );
}

/** The column names over a board's rows. Hidden from assistive tech: every row already reads in full. */
export function BoardCols({ outcome = "What happened", odds = "Compared with No. 1" }: { outcome?: string; odds?: string }) {
  return (
    <div className="board-cols" aria-hidden="true">
      <span>Rank</span><span>Species</span><span>Would come from</span><span>{odds}</span><span>{outcome}</span>
    </div>
  );
}
