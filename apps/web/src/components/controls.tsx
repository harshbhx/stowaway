import { useId, useMemo, useRef, useState } from "react";
import { YEARS, yearLabel, type PlaceRow } from "../lib/data";

/* ------------------------------------------------------------------ country picker (ARIA combobox) */
export function CountryPicker({ places, value, onChange, label = "Country or territory" }: { places: PlaceRow[]; value: number; onChange: (id: number) => void; label?: string }) {
  const id = useId();
  const current = places.find((p) => p.id === value);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const q = (text ?? "").trim().toLowerCase();
  const list = useMemo(
    () => (q ? places.filter((p) => p.name.toLowerCase().includes(q) || p.subregion.toLowerCase().includes(q)) : places).slice(0, 60),
    [places, q],
  );
  const choose = (p: PlaceRow) => {
    onChange(p.id);
    setText(null);
    setOpen(false);
    input.current?.blur();
  };
  return (
    <div className="field combo">
      <label className="label" htmlFor={`${id}-in`}>{label}</label>
      <input
        ref={input}
        id={`${id}-in`}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && list[active] ? `${id}-o${list[active].id}` : undefined}
        value={text ?? current?.name ?? ""}
        placeholder="Search 267 places"
        onFocus={(e) => {
          setOpen(true);
          e.currentTarget.select();
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, list.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && open && list[active]) { e.preventDefault(); choose(list[active]); }
          else if (e.key === "Escape") { setText(null); setOpen(false); }
        }}
      />
      {open && list.length > 0 && (
        <ul className="combo-list" id={`${id}-list`} role="listbox" aria-label={label}>
          {list.map((p, i) => (
            <li
              key={p.id}
              id={`${id}-o${p.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); choose(p); }}
              onMouseEnter={() => setActive(i)}
            >
              <span>{p.name}</span>
              <small>{p.records.toLocaleString()} records</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ year rail */
export function YearRail({ value, onChange }: { value: number; onChange: (y: number) => void }) {
  return (
    <div className="field">
      <span className="label" id="year-label">As of the end of</span>
      <div className="rail" role="radiogroup" aria-labelledby="year-label">
        {YEARS.map((y) => (
          <button
            key={y}
            type="button"
            role="radio"
            aria-checked={value === y}
            className={y >= 2010 ? "partial" : undefined}
            onClick={() => onChange(y)}
            onKeyDown={(e) => {
              const i = YEARS.indexOf(y);
              if (e.key === "ArrowRight" && i < YEARS.length - 1) onChange(YEARS[i + 1]);
              if (e.key === "ArrowLeft" && i > 0) onChange(YEARS[i - 1]);
            }}
            tabIndex={value === y ? 0 : -1}
          >
            <span className="knob" />
            {yearLabel(y)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ group tabs */
export function GroupTabs({ value, onChange }: { value: string | null; onChange: (g: string | null) => void }) {
  const opts: [string | null, string][] = [[null, "All"], ["insects", "Insects"], ["plants", "Plants"], ["other", "Other"]];
  return (
    <div className="field">
      <span className="label" id="group-label">Species</span>
      <div className="tabs" role="group" aria-labelledby="group-label">
        {opts.map(([g, l]) => (
          <button key={l} type="button" aria-pressed={value === g} onClick={() => onChange(g)}>{l}</button>
        ))}
      </div>
    </div>
  );
}
