import type { WatchRow } from "../engine/types";
import { Stamp } from "./ui";
import { common } from "../lib/common";

const GROUP: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };

export function WatchCard({
  row, rank, max, selected, onSelect, revealed, arrived, stampDelay, windowEnd,
}: {
  row: WatchRow; rank: number | null; max: number; selected: boolean; onSelect: () => void;
  revealed: boolean; arrived: number | null; stampDelay: number; windowEnd?: number;
}) {
  const top = [...row.via].sort((a, b) => b.q - a.q).slice(0, 3);
  const cls = ["card", row.possiblyNative ? "native" : "", revealed && arrived == null ? "miss" : ""].join(" ");
  return (
    <li>
      <button type="button" className={cls} aria-pressed={selected} onClick={onSelect}>
        <span className="rank num" aria-label={rank ? `Rank ${rank}` : "Possibly native"}>{rank ?? "·"}</span>
        <span>
          <span className="name sci">{row.name}</span>
          {common(row.name) && <span className="muted" style={{ marginLeft: 8, fontSize: 15 }}>{common(row.name)}</span>}
          <span className="meta">
            <span className="chip">{GROUP[row.group]}</span>
            <span className="chip">in {row.spread} {row.spread === 1 ? "place" : "places"}</span>
            {row.possiblyNative && <span className="chip" title="Widespread for 50+ years yet never recorded in this world region: probably native here">possibly native here</span>}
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
