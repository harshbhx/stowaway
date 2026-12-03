import type { SeenRow, WatchRow } from "../engine/types";
import { Stamp } from "./ui";

const GROUP: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };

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
  const cls = ["card", row.possiblyNative || there ? "native" : "", revealed && arrived == null ? "miss" : ""].join(" ");
  return (
    <li>
      <button type="button" className={cls} aria-pressed={selected} onClick={onSelect}>
        <span className="rank num" aria-label={rank ? `Rank ${rank}` : there ? "Already recorded here" : "Possibly native"}>{rank ?? "·"}</span>
        <span>
          <span className="name sci">{row.name}</span>
          {row.common && <span className="muted" style={{ marginLeft: 8, fontSize: 15 }}>{row.common}</span>}
          <span className="meta">
            <span className="chip">{GROUP[row.group]}</span>
            <span className="chip">in {row.spread} {row.spread === 1 ? "place" : "places"}</span>
            {row.possiblyNative && <span className="chip" title="Widespread for 50+ years yet never recorded in this world region: probably native here">possibly native here</span>}
            {there && <span className="chip" title="GBIF occurrence records for this country. The species is native here, or present but never published as a first record.">GBIF: {seen!.records.toLocaleString()} records in {country}</span>}
            {seen && !there && seen.checked && seen.scope && <span className="chip" title="GBIF holds fewer than 10 occurrence records of this species for this country">GBIF: none in {country}</span>}
          </span>
          <span className="via">
            Strongest routes from {top.map((v, i) => (
              <span key={v.placeId}>{i > 0 && (i === top.length - 1 ? " and " : ", ")}<b>{v.place}</b> <span className="num">({v.since})</span></span>
            ))}
            {row.via.length > 3 && <> and {row.via.length - 3} more</>}
          </span>
        </span>
        <span className="stack gap-8" style={{ alignItems: "flex-end" }}>
          {revealed ? <Stamp year={arrived} by={windowEnd} delay={stampDelay} /> : (
            <>
              <span className="num muted" style={{ fontSize: 13 }}>score {row.score.toFixed(3)}</span>
              <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (row.score / max) * 100)}%` }} /></span>
            </>
          )}
        </span>
      </button>
    </li>
  );
}
